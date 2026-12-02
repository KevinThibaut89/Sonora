//! Developer CLI for exercising the core against a real household.
//!
//!   sonora-cli list | watch | favs | playlists
//!   sonora-cli play|pause|next|prev <room>
//!   sonora-cli vol <room> <0-100>
//!   sonora-cli queue <room>
//!   sonora-cli fav <room> <favorite name>
//!   sonora-cli group <room> <room>... | ungroup <room>

use std::sync::Arc;
use std::sync::mpsc;
use std::time::Duration;

use sonora_core::*;

struct Printer {
    tx: mpsc::Sender<Household>,
}

impl HouseholdListener for Printer {
    fn household_changed(&self, h: Household) {
        let _ = self.tx.send(h);
    }
    fn queue_changed(&self, group_id: String) {
        println!("· queue changed in {group_id}");
    }
    fn library_changed(&self) {
        println!("· library changed");
    }
    fn credentials_changed(&self, c: ServiceCredentials) {
        println!("· credentials refreshed for service {}", c.service_id);
    }
    fn credentials_revoked(&self, id: u32) {
        println!("· credentials revoked for service {id}");
    }
}

fn print_household(h: &Household) {
    println!("status: {:?}, live events: {}", h.status, h.live_events);
    for g in &h.groups {
        let track = g
            .track
            .as_ref()
            .map(|t| format!("{} — {}", t.title, t.artist.clone().or(t.station.clone()).unwrap_or_default()))
            .unwrap_or_else(|| "—".into());
        println!("▸ {:<28} {:?}  vol {:>3}{}  {:?}  {}", g.name, g.playback, g.volume, if g.muted { " (muted)" } else { "" }, g.source, track);
        for id in &g.member_ids {
            if let Some(p) = h.players.iter().find(|p| &p.id == id) {
                println!("    {:<20} {:<22} {:<15} vol {:>3} bass {:>3} treble {:>3}{}", p.name, p.model, p.ip, p.volume, p.bass, p.treble, if p.has_tv_input { "  [TV]" } else { "" });
            }
        }
    }
}

fn block<T>(f: impl std::future::Future<Output = T>) -> T {
    futures::executor::block_on(f)
}

fn main() {
    tracing_subscriber::fmt().with_env_filter(std::env::var("RUST_LOG").unwrap_or_else(|_| "warn".into())).init();
    let args: Vec<String> = std::env::args().skip(1).collect();
    let cmd = args.first().map(String::as_str).unwrap_or("list");

    if cmd == "mdns" {
        // Tests the portable mDNS discovery used where Apple's Bonjour isn't available.
        let t = std::time::Instant::now();
        let ips = sonora_core::discovery::mdns_ips(Duration::from_secs(4));
        println!("mdns found {:?} in {:?}", ips, t.elapsed());
        return;
    }
    let cache = std::env::temp_dir().join("sonora-cli");
    let ctl = SonosController::new(Some(cache.to_string_lossy().into_owned()));
    let (tx, rx) = mpsc::channel();
    ctl.start(Arc::new(Printer { tx }));

    // Wait until the household is loaded and every coordinator has transport info.
    let deadline = std::time::Instant::now() + Duration::from_secs(15);
    let mut h = ctl.household();
    while std::time::Instant::now() < deadline {
        if let Ok(next) = rx.recv_timeout(Duration::from_millis(300)) {
            h = next;
        }
        if h.status == ConnectionStatus::Connected && !h.groups.is_empty() && h.players.iter().all(|p| !p.model.is_empty()) {
            std::thread::sleep(Duration::from_millis(300));
            h = ctl.household();
            break;
        }
    }
    if h.status != ConnectionStatus::Connected {
        eprintln!("No Sonos speakers found.");
        std::process::exit(1);
    }

    let group_for = |room: &str| -> String {
        let room = room.to_lowercase();
        let p = h.players.iter().find(|p| p.name.to_lowercase() == room).unwrap_or_else(|| {
            eprintln!("Unknown room '{room}'");
            std::process::exit(2)
        });
        p.id.clone()
    };
    let room_arg = || args.get(1).map(String::as_str).unwrap_or_else(|| {
        eprintln!("Missing room name");
        std::process::exit(2)
    });

    let result: Result<(), SonosError> = match cmd {
        "list" => {
            print_household(&h);
            Ok(())
        }
        "watch" => {
            print_household(&h);
            println!("— watching for changes (Ctrl-C to quit) —");
            while let Ok(h) = rx.recv() {
                println!();
                print_household(&h);
            }
            Ok(())
        }
        "play" => block(ctl.play(group_for(room_arg()))),
        "pause" => block(ctl.pause(group_for(room_arg()))),
        "next" => block(ctl.next(group_for(room_arg()))),
        "prev" => block(ctl.previous(group_for(room_arg()))),
        "vol" => {
            let v: u16 = args.get(2).and_then(|v| v.parse().ok()).expect("volume 0-100");
            let r = ctl.set_group_volume(group_for(room_arg()), v);
            std::thread::sleep(Duration::from_millis(400));
            r
        }
        "favs" | "playlists" => {
            let items = if cmd == "favs" { block(ctl.favorites()) } else { block(ctl.playlists()) };
            items.map(|items| {
                for i in items {
                    println!("{:<14} {:<40} {:<14} {}", i.id, i.title, i.subtitle.unwrap_or_default(), if i.is_stream { "stream" } else { "" });
                }
            })
        }
        "fav" => {
            let name = args[2..].join(" ").to_lowercase();
            let favs = block(ctl.favorites()).expect("favorites");
            let f = favs.iter().find(|f| f.title.to_lowercase().contains(&name)).expect("no such favorite");
            println!("Playing {}", f.title);
            block(ctl.play_item(group_for(room_arg()), f.id.clone(), QueueAction::ReplaceQueue))
        }
        "queue" => block(ctl.queue(group_for(room_arg()))).map(|q| {
            for i in q {
                println!("{:>3}. {} — {}", i.position, i.title, i.artist.unwrap_or_default());
            }
        }),
        "group" => {
            let coord = group_for(room_arg());
            let mut members: Vec<String> = args[1..].iter().map(|r| group_for(r)).collect();
            members.dedup();
            block(ctl.set_group_members(coord, members))
        }
        "ungroup" => block(ctl.leave(group_for(room_arg()))),
        "services" => block(ctl.music_services()).map(|list| {
            for m in list {
                println!("{:>4}  {:<16} {}", m.id, m.name, if m.linked { "linked" } else { "not linked" });
            }
        }),
        "search" => {
            let sid: u32 = args.get(1).and_then(|s| s.parse().ok()).expect("service id");
            // Loads shared sign-ins from the speakers first, like the apps do.
            let _ = block(ctl.music_services());
            let term = args[2..].join(" ");
            let cats = block(ctl.search_categories(sid)).expect("categories");
            for c in cats {
                println!("## {} ({})", c.title, c.id);
                match block(ctl.search(sid, c.id.clone(), term.clone(), 4)) {
                    Ok(r) => for i in r { println!("  {:?}  {} — {}  [{}]", i.kind, i.title, i.subtitle.unwrap_or_default(), i.id) },
                    Err(e) => println!("  error: {e}"),
                }
            }
            Ok(())
        }
        "browse" => {
            let sid: u32 = args.get(1).and_then(|s| s.parse().ok()).expect("service id");
            let id = args.get(2).cloned().unwrap_or_else(|| "root".into());
            let _ = block(ctl.music_services());
            block(ctl.browse_media(sid, id)).map(|r| {
                for i in r {
                    println!("  {:?}  {} — {}  [{}]", i.kind, i.title, i.subtitle.unwrap_or_default(), i.id)
                }
            })
        }
        // Library editing (used to verify the protocol against real speakers).
        "pl-new" => block(ctl.create_playlist(args[1..].join(" "))).map(|p| println!("{} {}", p.id, p.title)),
        "pl-tracks" => block(ctl.playlist_tracks(args[1].clone())).map(|t| {
            for i in t {
                println!("{:>3}  {} — {}", i.position, i.title, i.artist.unwrap_or_default())
            }
        }),
        "pl-add-fav" => block(ctl.add_library_item_to_playlist(args[1].clone(), args[2].clone())),
        "pl-add-search" => {
            // pl-add-search <SQ:n> <sid> <term…>: adds the first track found.
            let sid: u32 = args[2].parse().expect("service id");
            let _ = block(ctl.music_services());
            let cats = block(ctl.search_categories(sid)).expect("categories");
            let cat = cats.iter().find(|c| c.id.contains("track") || c.title.to_lowercase().contains("track")).unwrap_or(&cats[0]);
            let item = block(ctl.search(sid, cat.id.clone(), args[3..].join(" "), 1)).expect("search").remove(0);
            println!("adding {} — {}", item.title, item.subtitle.clone().unwrap_or_default());
            block(ctl.add_media_to_playlist(args[1].clone(), item))
        }
        "pl-rm" => block(ctl.remove_from_playlist(args[1].clone(), args[2..].iter().filter_map(|a| a.parse().ok()).collect())),
        "pl-move" => block(ctl.move_in_playlist(args[1].clone(), args[2].parse().unwrap(), args[3].parse().unwrap())),
        "pl-rename" => block(ctl.rename_playlist(args[1].clone(), args[2..].join(" "))),
        "pl-delete" => block(ctl.delete_playlist(args[1].clone())),
        "fav-add-search" => {
            // fav-add-search <sid> <term…>: adds the first album found to Sonos Favorites.
            let sid: u32 = args[1].parse().expect("service id");
            let _ = block(ctl.music_services());
            let cats = block(ctl.search_categories(sid)).expect("categories");
            let cat = cats.iter().find(|c| c.id.contains("album") || c.title.to_lowercase().contains("album")).unwrap_or(&cats[0]);
            let item = block(ctl.search(sid, cat.id.clone(), args[2..].join(" "), 1)).expect("search").remove(0);
            println!("adding {} — {}", item.title, item.subtitle.clone().unwrap_or_default());
            block(ctl.add_favorite(item))
        }
        "fav-rm" => block(ctl.remove_favorite(args[1].clone())),
        "svc-lists" => {
            let sid: u32 = args[1].parse().expect("service id");
            let _ = block(ctl.music_services());
            block(ctl.service_playlists(sid)).map(|l| {
                for p in l {
                    println!("  {}  [{}]", p.title, p.id)
                }
            })
        }
        "svc-test" => {
            // svc-test <sid> <term…>: create a playlist, add the first track found, list it, delete it.
            let sid: u32 = args[1].parse().expect("service id");
            let _ = block(ctl.music_services());
            let p = block(ctl.create_service_playlist(sid, "Sonora Test".into())).expect("create");
            println!("created {}", p.id);
            let cats = block(ctl.search_categories(sid)).expect("categories");
            let cat = cats.iter().find(|c| c.id.contains("track") || c.title.to_lowercase().contains("track")).unwrap_or(&cats[0]);
            let item = block(ctl.search(sid, cat.id.clone(), args[2..].join(" "), 1)).expect("search").remove(0);
            let added = block(ctl.add_to_service_playlist(p.clone(), item.clone()));
            println!("add {}: {:?}", item.title, added);
            println!("contents: {:?}", block(ctl.browse_media(sid, p.id.clone())).map(|v| v.into_iter().map(|i| i.title).collect::<Vec<_>>()));
            println!("rename: {:?}", block(ctl.rename_service_playlist(p.clone(), "Sonora Test 2".into())));
            block(ctl.delete_service_playlist(p))
        }
        "alarms" => block(ctl.alarms()).map(|a| println!("{a:#?}")),
        "offline" => {
            for p in &h.offline {
                println!("{} ({}) — offline", p.name, p.model);
            }
            Ok(())
        }
        other => {
            eprintln!("Unknown command {other}");
            std::process::exit(2)
        }
    };
    if let Err(e) = result {
        eprintln!("Error: {e}");
        std::process::exit(1);
    }
    if !["list", "favs", "playlists", "queue", "services", "offline", "search", "browse", "alarms", "pl-new", "pl-tracks", "pl-add-fav", "pl-add-search", "pl-rm", "pl-move", "pl-rename", "pl-delete", "fav-add-search", "fav-rm", "svc-lists", "svc-test"].contains(&cmd) {
        std::thread::sleep(Duration::from_millis(800));
        println!();
        print_household(&ctl.household());
    }
    ctl.shutdown();
}
