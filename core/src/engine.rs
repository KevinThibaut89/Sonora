//! The household engine: owns state, keeps it fresh through GENA events (or polling
//! when the network blocks callbacks), and executes commands.

use std::collections::{HashMap, HashSet};
use std::convert::Infallible;
use std::path::PathBuf;
use std::sync::atomic::{AtomicBool, AtomicU64, Ordering};
use std::sync::{Arc, LazyLock};
use std::time::{Duration, Instant, SystemTime, UNIX_EPOCH};

use bytes::Bytes;
use http_body_util::{BodyExt, Full};
use hyper::{Request, Response, body::Incoming, server::conn::http1, service::service_fn};
use hyper_util::rt::TokioIo;
use parking_lot::Mutex;
use tokio::net::TcpListener;
use tokio::sync::{Notify, mpsc, watch};

use crate::HouseholdListener;
use crate::didl::{self, DidlItem, absolute_art, format_hms, parse_first, parse_hms};
use crate::discovery;
use crate::error::{Result, SonosError, not_found};
use crate::events_parse::{parse_last_change, parse_propertyset};
use crate::models::*;
use crate::soap::{Args, Service, Soap};
use crate::smapi::{self, AccountRef, AuthKind, CategoryMapping, LinkRequest, MediaItem, SearchCategory, ServiceCredentials, ServiceDescriptor, Smapi, SmapiFault, SmapiFaultOrError};
use crate::topology::{Vanished, ZoneGroup, parse_vanished, parse_zone_group_state};

pub(crate) static RT: LazyLock<tokio::runtime::Runtime> = LazyLock::new(|| {
    tokio::runtime::Builder::new_multi_thread()
        .worker_threads(2)
        .thread_name("sonora-core")
        .enable_all()
        .build()
        .expect("tokio runtime")
});

mod editing;

const SUB_TIMEOUT_SECS: u64 = 1800;

fn now_ms() -> i64 {
    SystemTime::now().duration_since(UNIX_EPOCH).map(|d| d.as_millis() as i64).unwrap_or(0)
}

#[derive(Debug, Clone, Default)]
struct PlayerState {
    name: String,
    ip: String,
    icon: String,
    model: String,
    has_tv: bool,
    has_line_in: bool,
    volume: u16,
    muted: bool,
    bass: i16,
    treble: i16,
    loudness: bool,
    night_mode: Option<bool>,
    speech: Option<bool>,
}

#[derive(Debug, Clone)]
struct TransportState {
    playback: PlaybackState,
    play_mode: String,
    crossfade: bool,
    track: Option<Track>,
    next_track: Option<Track>,
    track_number: u32,
    nr_tracks: u32,
    av_uri: String,
    position_secs: u32,
    position_at_ms: i64,
    actions: String,
    sleep_remaining: Option<u32>,
    /// Queue ranges Sonora filled from a playlist / album, to show "Playing from".
    origins: Vec<QueueOrigin>,
    /// Queue length the ranges are valid for, and when they were last changed.
    origin_queue_len: u32,
    origins_at: Option<Instant>,
    /// What another controller enqueued, from AVTransport events (whole queue).
    event_origin: Option<PlayingFrom>,
    /// A track Sonora just started, shown until the speaker reports it (or moves on):
    /// (track, URI the speaker reported before, when).
    optimistic: Option<(Track, String, Instant)>,
}

#[derive(Debug, Clone, PartialEq)]
struct QueueOrigin {
    info: PlayingFrom,
    first: u32,
    count: u32,
}

impl TransportState {
    fn playing_from(&self) -> Option<PlayingFrom> {
        if self.nr_tracks == self.origin_queue_len {
            let n = self.track_number;
            if let Some(o) = self.origins.iter().find(|o| n >= o.first && n < o.first + o.count) {
                return Some(o.info.clone());
            }
        }
        self.event_origin.clone()
    }

    /// `n` tracks were inserted at 1-based `pos`: later ranges move down, split ones are dropped.
    fn shift_origins(&mut self, pos: u32, n: u32) {
        self.origins.retain_mut(|o| {
            if pos <= o.first {
                o.first += n;
                true
            } else {
                pos >= o.first + o.count
            }
        });
    }

    /// The track at 1-based `pos` was removed.
    fn remove_origin_track(&mut self, pos: u32) {
        self.origins.retain_mut(|o| {
            if pos < o.first {
                o.first -= 1;
            } else if pos < o.first + o.count {
                o.count -= 1;
            }
            o.count > 1
        });
        self.origin_queue_len = self.origin_queue_len.saturating_sub(1);
        self.origins_at = Some(Instant::now());
    }
}

/// "Playlist", "Album"… for an enqueued container (`None` for single tracks).
fn origin_kind(class: &str, id: &str) -> Option<&'static str> {
    if id.starts_with("SQ:") {
        Some("Sonos Playlist")
    } else if class.contains("playlistContainer") {
        Some("Playlist")
    } else if class.contains("album") {
        Some("Album")
    } else if class.contains("person") || class.contains("Artist") {
        Some("Artist")
    } else if class.contains("container") {
        Some("Playlist")
    } else {
        None
    }
}

impl Default for TransportState {
    fn default() -> Self {
        TransportState {
            playback: PlaybackState::Stopped,
            play_mode: "NORMAL".into(),
            crossfade: false,
            track: None,
            next_track: None,
            track_number: 0,
            nr_tracks: 0,
            av_uri: String::new(),
            position_secs: 0,
            position_at_ms: now_ms(),
            actions: String::new(),
            sleep_remaining: None,
            origins: Vec::new(),
            origin_queue_len: 0,
            origins_at: None,
            event_origin: None,
            optimistic: None,
        }
    }
}

struct State {
    status: ConnectionStatus,
    live_events: bool,
    groups: Vec<ZoneGroup>,
    players: HashMap<String, PlayerState>,
    transports: HashMap<String, TransportState>,
    group_volume_override: HashMap<String, (u16, Instant)>,
    library: HashMap<String, DidlItem>,
    favorites_update_id: String,
    playlists_update_id: String,
    vanished: Vec<Vanished>,
    services: Vec<ServiceDescriptor>,
    accounts: HashMap<u32, AccountRef>,
    creds: HashMap<u32, ServiceCredentials>,
    search_maps: HashMap<u32, Vec<CategoryMapping>>,
    /// Per service: the container holding the user's own (editable) playlists, once found.
    user_playlists: HashMap<u32, Option<String>>,
    identity: Option<(String, String)>,
}

struct Subscription {
    uuid: String,
    ip: String,
    svc: Service,
    sid: String,
    renew_at: Instant,
}

pub struct Engine {
    pub(crate) soap: Soap,
    state: Mutex<State>,
    listener: Mutex<Option<Arc<dyn HouseholdListener>>>,
    dirty: Notify,
    cache_dir: Option<PathBuf>,
    volume_writers: Mutex<HashMap<String, watch::Sender<u16>>>,
    callback_base: Mutex<Option<(String, u16)>>,
    subs: Mutex<Vec<Subscription>>,
    refreshing: Mutex<(HashSet<String>, HashSet<String>)>,
    started: AtomicBool,
    events_received: AtomicU64,
}

impl Engine {
    pub fn new(cache_dir: Option<String>) -> Arc<Self> {
        let engine = Arc::new(Engine {
            soap: Soap::new(),
            state: Mutex::new(State {
                status: ConnectionStatus::Searching,
                live_events: false,
                groups: Vec::new(),
                players: HashMap::new(),
                transports: HashMap::new(),
                group_volume_override: HashMap::new(),
                library: HashMap::new(),
                favorites_update_id: String::new(),
                playlists_update_id: String::new(),
                vanished: Vec::new(),
                services: Vec::new(),
                accounts: HashMap::new(),
                creds: HashMap::new(),
                search_maps: HashMap::new(),
                user_playlists: HashMap::new(),
                identity: None,
            }),
            listener: Mutex::new(None),
            dirty: Notify::new(),
            cache_dir: cache_dir.map(PathBuf::from),
            volume_writers: Mutex::new(HashMap::new()),
            callback_base: Mutex::new(None),
            subs: Mutex::new(Vec::new()),
            refreshing: Mutex::new((HashSet::new(), HashSet::new())),
            started: AtomicBool::new(false),
            events_received: AtomicU64::new(0),
        });
        engine.load_accounts();
        engine
    }

    // ------------------------------------------------------------------ lifecycle

    pub fn start(self: &Arc<Self>, listener: Arc<dyn HouseholdListener>) {
        *self.listener.lock() = Some(listener);
        if self.started.swap(true, Ordering::SeqCst) {
            self.mark_dirty();
            return;
        }
        let me = self.clone();
        RT.spawn(async move { me.emitter().await });
        let me = self.clone();
        RT.spawn(async move { me.run().await });
    }

    async fn run(self: Arc<Self>) {
        let mut attempt = 0u32;
        while !self.connect().await {
            attempt += 1;
            if attempt == 2 {
                self.state.lock().status = ConnectionStatus::Unreachable;
                self.mark_dirty();
            }
            tokio::time::sleep(Duration::from_secs(if attempt < 5 { 2 } else { 8 })).await;
        }
        if let Err(e) = self.start_event_server().await {
            tracing::warn!("event server failed, polling instead: {e}");
        }
        self.subscribe_all().await;
        // GENA sends an initial NOTIFY right after subscribing. If none arrived, callbacks are blocked.
        let me = self.clone();
        RT.spawn(async move {
            tokio::time::sleep(Duration::from_secs(4)).await;
            let live = me.events_received.load(Ordering::Relaxed) > 0;
            me.state.lock().live_events = live;
            if !live {
                tracing::warn!("no events received; falling back to polling");
            }
            me.mark_dirty();
        });
        let me = self.clone();
        RT.spawn(async move { me.renew_loop().await });
        self.tick_loop().await;
    }

    /// Finds a reachable speaker and loads the household. Returns false when none answered.
    async fn connect(self: &Arc<Self>) -> bool {
        let mut seeds: Vec<String> = self.state.lock().players.values().map(|p| p.ip.clone()).collect();
        seeds.extend(self.load_cached_ips());
        // Optional fixed addresses (e.g. the Home Assistant app's "speakers" option).
        if let Ok(list) = std::env::var("SONORA_SEED_IPS") {
            seeds.extend(list.split([',', ' ', '\n']).map(str::trim).filter(|s| !s.is_empty()).map(String::from));
        }
        seeds.dedup();
        for round in 0..2 {
            if round == 1 {
                let found = discovery::discover().await;
                seeds = found;
            }
            for ip in &seeds {
                if let Ok(groups) = self.fetch_topology(ip).await {
                    if !groups.is_empty() {
                        self.apply_topology(groups).await;
                        self.state.lock().status = ConnectionStatus::Connected;
                        self.mark_dirty();
                        return true;
                    }
                }
            }
        }
        false
    }

    /// Re-establishes everything after sleep/wake or a network change.
    pub async fn reconnect(self: &Arc<Self>) {
        let old: Vec<Subscription> = std::mem::take(&mut *self.subs.lock());
        for s in old {
            let _ = self.gena_unsubscribe(&s.ip, s.svc, &s.sid).await;
        }
        if self.connect().await {
            if let Some((_, port)) = self.callback_base.lock().clone() {
                let ip = self.any_player_ip().and_then(|ip| discovery::local_ip_towards(&ip));
                if let Some(ip) = ip {
                    *self.callback_base.lock() = Some((ip, port));
                }
            }
            self.subscribe_all().await;
            self.refresh_everything().await;
        }
    }

    pub async fn shutdown(&self) {
        let old: Vec<Subscription> = std::mem::take(&mut *self.subs.lock());
        let futs = old.iter().map(|s| self.gena_unsubscribe(&s.ip, s.svc, &s.sid));
        let _ = tokio::time::timeout(Duration::from_millis(800), futures::future::join_all(futs)).await;
    }

    fn load_cached_ips(&self) -> Vec<String> {
        let Some(dir) = &self.cache_dir else { return Vec::new() };
        std::fs::read_to_string(dir.join("speakers.txt"))
            .map(|s| s.lines().map(str::trim).filter(|l| !l.is_empty()).map(String::from).collect())
            .unwrap_or_default()
    }

    fn save_cached_ips(&self) {
        let Some(dir) = &self.cache_dir else { return };
        let ips: Vec<String> = self.state.lock().players.values().map(|p| p.ip.clone()).collect();
        let _ = std::fs::create_dir_all(dir);
        let _ = std::fs::write(dir.join("speakers.txt"), ips.join("\n"));
    }

    // ------------------------------------------------------------------ snapshots

    pub(crate) fn mark_dirty(&self) {
        self.dirty.notify_one();
    }

    async fn emitter(self: Arc<Self>) {
        loop {
            self.dirty.notified().await;
            // Coalesce bursts (a track change produces several events) into one frame.
            tokio::time::sleep(Duration::from_millis(16)).await;
            let snap = self.household();
            let l = self.listener.lock().clone();
            if let Some(l) = l {
                l.household_changed(snap);
            }
        }
    }

    pub fn household(&self) -> Household {
        let s = self.state.lock();
        let mut groups = Vec::with_capacity(s.groups.len());
        let mut players = Vec::new();
        for g in &s.groups {
            let t = s.transports.get(&g.coordinator).cloned().unwrap_or_default();
            let members: Vec<&PlayerState> = g.members.iter().filter_map(|m| s.players.get(&m.uuid)).collect();
            let avg = if members.is_empty() {
                0
            } else {
                (members.iter().map(|p| p.volume as u32).sum::<u32>() / members.len() as u32) as u16
            };
            let volume = match s.group_volume_override.get(&g.coordinator) {
                Some((v, at)) if at.elapsed() < Duration::from_millis(2500) => *v,
                _ => avg,
            };
            let name = match g.members.len() {
                1 => g.members[0].name.clone(),
                2 => format!("{} + {}", g.members[0].name, g.members[1].name),
                n => format!("{} + {}", g.members[0].name, n - 1),
            };
            let (shuffle, repeat) = decode_play_mode(&t.play_mode);
            let source = SourceKind::from_uri(&t.av_uri);
            groups.push(RoomGroup {
                id: g.id.clone(),
                coordinator_id: g.coordinator.clone(),
                name,
                member_ids: g.members.iter().map(|m| m.uuid.clone()).collect(),
                playback: t.playback,
                track: t.track.clone(),
                next_track: t.next_track.clone(),
                position_secs: t.position_secs as f64,
                position_timestamp_ms: t.position_at_ms,
                queue_position: if source == SourceKind::Queue { t.track_number } else { 0 },
                queue_length: t.nr_tracks,
                source,
                shuffle,
                repeat,
                crossfade: t.crossfade,
                volume,
                muted: !members.is_empty() && members.iter().all(|p| p.muted),
                can_seek: t.actions.contains("Seek") && matches!(source, SourceKind::Queue | SourceKind::Stream),
                can_skip: t.actions.contains("Next") || source == SourceKind::Queue,
                sleep_timer_remaining_secs: t.sleep_remaining,
                playing_from: if source == SourceKind::Queue { t.playing_from() } else { None },
            });
            for m in &g.members {
                let p = s.players.get(&m.uuid).cloned().unwrap_or_default();
                players.push(Player {
                    id: m.uuid.clone(),
                    name: m.name.clone(),
                    ip: m.ip.clone(),
                    model: p.model,
                    icon: m.icon.clone(),
                    group_id: g.id.clone(),
                    is_coordinator: m.uuid == g.coordinator,
                    has_tv_input: p.has_tv,
                    has_line_in: p.has_line_in,
                    volume: p.volume,
                    muted: p.muted,
                    bass: p.bass,
                    treble: p.treble,
                    loudness: p.loudness,
                    night_mode: p.night_mode,
                    speech_enhancement: p.speech,
                });
            }
        }
        players.sort_by_key(|p| p.name.to_lowercase());
        let offline = s
            .vanished
            .iter()
            .filter(|v| !s.players.contains_key(&v.uuid))
            .map(|v| OfflinePlayer { id: v.uuid.clone(), name: v.name.clone(), model: v.model.clone() })
            .collect();
        Household { status: s.status, offline, live_events: s.live_events, groups, players }
    }

    // ------------------------------------------------------------------ lookups

    fn any_player_ip(&self) -> Option<String> {
        let s = self.state.lock();
        s.groups.first().and_then(|g| g.members.first()).map(|m| m.ip.clone())
    }

    /// Resolves a group id, coordinator id or member id to the group's coordinator (uuid, ip).
    fn coordinator(&self, id: &str) -> Result<(String, String)> {
        let s = self.state.lock();
        let g = s
            .groups
            .iter()
            .find(|g| g.id == id || g.coordinator == id || g.members.iter().any(|m| m.uuid == id))
            .ok_or_else(|| not_found(format!("group {id}")))?;
        let ip = g
            .members
            .iter()
            .find(|m| m.uuid == g.coordinator)
            .map(|m| m.ip.clone())
            .ok_or_else(|| not_found("group coordinator"))?;
        Ok((g.coordinator.clone(), ip))
    }

    fn player_ip(&self, uuid: &str) -> Result<String> {
        self.state.lock().players.get(uuid).map(|p| p.ip.clone()).ok_or_else(|| not_found(format!("player {uuid}")))
    }

    fn update_transport(&self, coord: &str, f: impl FnOnce(&mut TransportState)) {
        f(self.state.lock().transports.entry(coord.to_string()).or_default());
        self.mark_dirty();
    }

    fn update_player(&self, uuid: &str, f: impl FnOnce(&mut PlayerState)) {
        if let Some(p) = self.state.lock().players.get_mut(uuid) {
            f(p);
        }
        self.mark_dirty();
    }

    // ------------------------------------------------------------------ refreshers

    async fn fetch_topology(&self, ip: &str) -> Result<Vec<ZoneGroup>> {
        let a = self.soap.call(ip, Service::ZoneGroupTopology, "GetZoneGroupState", &[]).await?;
        self.note_vanished(a.get("ZoneGroupState"));
        Ok(parse_zone_group_state(a.get("ZoneGroupState")))
    }

    fn note_vanished(&self, raw: &str) {
        let v = parse_vanished(raw);
        let mut s = self.state.lock();
        if s.vanished != v {
            s.vanished = v;
            drop(s);
            self.mark_dirty();
        }
    }

    async fn apply_topology(self: &Arc<Self>, groups: Vec<ZoneGroup>) {
        let (new_players, new_coords) = {
            let mut s = self.state.lock();
            let mut seen = HashSet::new();
            let mut new_players = Vec::new();
            for m in groups.iter().flat_map(|g| &g.members) {
                seen.insert(m.uuid.clone());
                let p = s.players.entry(m.uuid.clone()).or_insert_with(|| {
                    new_players.push((m.uuid.clone(), m.ip.clone()));
                    PlayerState::default()
                });
                p.name = m.name.clone();
                p.ip = m.ip.clone();
                p.icon = m.icon.clone();
            }
            s.players.retain(|k, _| seen.contains(k));
            let new_coords: Vec<String> = groups
                .iter()
                .map(|g| g.coordinator.clone())
                .filter(|c| !s.transports.contains_key(c))
                .collect();
            let coords: HashSet<String> = groups.iter().map(|g| g.coordinator.clone()).collect();
            s.transports.retain(|k, _| coords.contains(k));
            s.groups = groups;
            (new_players, new_coords)
        };
        self.mark_dirty();
        self.save_cached_ips();

        let mut futs = Vec::new();
        for (uuid, ip) in new_players {
            let me = self.clone();
            futs.push(RT.spawn(async move {
                let info = discovery::device_info(&me.soap.http, &ip).await;
                me.update_player(&uuid, |p| {
                    p.model = info.model;
                    p.has_tv = info.has_tv;
                    p.has_line_in = info.has_line_in;
                });
                me.refresh_player(&uuid).await;
                if me.callback_base.lock().is_some() {
                    me.subscribe_player(&uuid, &ip).await;
                }
            }));
        }
        for c in new_coords {
            let me = self.clone();
            futs.push(RT.spawn(async move { me.refresh_transport(&c).await }));
        }
        futures::future::join_all(futs).await;
    }

    async fn refresh_everything(self: &Arc<Self>) {
        let (players, coords): (Vec<String>, Vec<String>) = {
            let s = self.state.lock();
            (s.players.keys().cloned().collect(), s.groups.iter().map(|g| g.coordinator.clone()).collect())
        };
        let a = futures::future::join_all(players.iter().map(|p| self.refresh_player(p)));
        let b = futures::future::join_all(coords.iter().map(|c| self.refresh_transport(c)));
        futures::join!(a, b);
    }

    async fn refresh_player(&self, uuid: &str) {
        let Ok(ip) = self.player_ip(uuid) else { return };
        let has_tv = self.state.lock().players.get(uuid).map(|p| p.has_tv).unwrap_or(false);
        let rc = Service::RenderingControl;
        let inst = ("InstanceID", "0");
        let master = ("Channel", "Master");
        let (im, i) = ([inst, master], [inst]);
        let (vol, mute, bass, treble, loud) = futures::join!(
            self.soap.call(&ip, rc, "GetVolume", &im),
            self.soap.call(&ip, rc, "GetMute", &im),
            self.soap.call(&ip, rc, "GetBass", &i),
            self.soap.call(&ip, rc, "GetTreble", &i),
            self.soap.call(&ip, rc, "GetLoudness", &im),
        );
        let (night, speech) = if has_tv {
            let (na, da) = ([inst, ("EQType", "NightMode")], [inst, ("EQType", "DialogLevel")]);
            let (n, d) = futures::join!(self.soap.call(&ip, rc, "GetEQ", &na), self.soap.call(&ip, rc, "GetEQ", &da));
            (n.ok().map(|a| a.get("CurrentValue") == "1"), d.ok().map(|a| a.get("CurrentValue") == "1"))
        } else {
            (None, None)
        };
        self.update_player(uuid, |p| {
            if let Ok(a) = vol { p.volume = a.get("CurrentVolume").parse().unwrap_or(p.volume) }
            if let Ok(a) = mute { p.muted = a.get("CurrentMute") == "1" }
            if let Ok(a) = bass { p.bass = a.get("CurrentBass").parse().unwrap_or(0) }
            if let Ok(a) = treble { p.treble = a.get("CurrentTreble").parse().unwrap_or(0) }
            if let Ok(a) = loud { p.loudness = a.get("CurrentLoudness") == "1" }
            if night.is_some() { p.night_mode = night }
            if speech.is_some() { p.speech = speech }
        });
    }

    async fn refresh_player_volume(&self, uuid: &str) {
        let Ok(ip) = self.player_ip(uuid) else { return };
        let rc = Service::RenderingControl;
        let args = [("InstanceID", "0"), ("Channel", "Master")];
        let (vol, mute) = futures::join!(self.soap.call(&ip, rc, "GetVolume", &args), self.soap.call(&ip, rc, "GetMute", &args));
        self.update_player(uuid, |p| {
            if let Ok(a) = vol { p.volume = a.get("CurrentVolume").parse().unwrap_or(p.volume) }
            if let Ok(a) = mute { p.muted = a.get("CurrentMute") == "1" }
        });
    }

    /// Full transport refresh for a coordinator, coalescing concurrent requests.
    async fn refresh_transport(&self, coord: &str) {
        {
            let mut r = self.refreshing.lock();
            if r.0.contains(coord) {
                r.1.insert(coord.to_string());
                return;
            }
            r.0.insert(coord.to_string());
        }
        loop {
            self.refresh_transport_once(coord).await;
            let mut r = self.refreshing.lock();
            if !r.1.remove(coord) {
                r.0.remove(coord);
                break;
            }
        }
    }

    async fn refresh_transport_once(&self, coord: &str) {
        let Ok(ip) = self.player_ip(coord) else { return };
        let avt = Service::AVTransport;
        let inst = [("InstanceID", "0")];
        let (ti, pi, mi, ts, cf, ta, st) = futures::join!(
            self.soap.call(&ip, avt, "GetTransportInfo", &inst),
            self.soap.call(&ip, avt, "GetPositionInfo", &inst),
            self.soap.call(&ip, avt, "GetMediaInfo", &inst),
            self.soap.call(&ip, avt, "GetTransportSettings", &inst),
            self.soap.call(&ip, avt, "GetCrossfadeMode", &inst),
            self.soap.call(&ip, avt, "GetCurrentTransportActions", &inst),
            self.soap.call(&ip, avt, "GetRemainingSleepTimerDuration", &inst),
        );
        let stamp = now_ms();
        self.update_transport(coord, |t| {
            if let Ok(a) = &ti { t.playback = PlaybackState::from_upnp(a.get("CurrentTransportState")) }
            if let Ok(a) = &mi {
                t.av_uri = a.get("CurrentURI").to_string();
                t.nr_tracks = a.get("NrTracks").parse().unwrap_or(0);
                // Someone else changed the queue: the ranges no longer mean anything.
                let settled = t.origins_at.is_none_or(|at| at.elapsed() > Duration::from_secs(3));
                if settled && !t.origins.is_empty() && t.nr_tracks != t.origin_queue_len {
                    t.origins.clear();
                }
            }
            if let (Ok(p), Ok(m)) = (&pi, &mi) {
                let track = build_track(&ip, p, m);
                let reported = track.as_ref().map(|t| t.uri.clone()).unwrap_or_default();
                match &t.optimistic {
                    // The speaker still reports the previous song: keep showing the new one.
                    Some((_, before, at)) if *before == reported && at.elapsed() < Duration::from_secs(6) => {}
                    _ => {
                        t.optimistic = None;
                        t.track = track;
                        t.track_number = p.get("Track").parse().unwrap_or(0);
                        t.position_secs = parse_hms(p.get("RelTime")).unwrap_or(0);
                        t.position_at_ms = stamp;
                    }
                }
            }
            if let Ok(a) = &ts { t.play_mode = a.get("PlayMode").to_string() }
            if let Ok(a) = &cf { t.crossfade = a.get("CrossfadeMode") == "1" }
            if let Ok(a) = &ta { t.actions = a.get("Actions").to_string() }
            if let Ok(a) = &st { t.sleep_remaining = parse_hms(a.get("RemainingSleepTimerDuration")) }
        });
    }

    async fn refresh_position(&self, coord: &str) {
        let Ok(ip) = self.player_ip(coord) else { return };
        if let Ok(p) = self.soap.call(&ip, Service::AVTransport, "GetPositionInfo", &[("InstanceID", "0")]).await {
            let stamp = now_ms();
            let mut track_changed = false;
            self.update_transport(coord, |t| {
                if let Some((_, before, at)) = &t.optimistic {
                    if before == p.get("TrackURI") && at.elapsed() < Duration::from_secs(6) {
                        return; // still the previous song: keep the optimistic one at 0:00
                    }
                }
                let n = p.get("Track").parse().unwrap_or(0);
                track_changed = n != t.track_number
                    || t.track.as_ref().map(|tr| tr.uri.as_str()) != Some(p.get("TrackURI"));
                t.position_secs = parse_hms(p.get("RelTime")).unwrap_or(0);
                t.position_at_ms = stamp;
            });
            if track_changed {
                self.refresh_transport(coord).await;
            }
        }
    }

    // ------------------------------------------------------------------ background loops

    async fn tick_loop(self: Arc<Self>) {
        let mut tick: u64 = 0;
        let mut interval = tokio::time::interval(Duration::from_secs(1));
        interval.set_missed_tick_behavior(tokio::time::MissedTickBehavior::Skip);
        loop {
            interval.tick().await;
            tick += 1;
            let (live, coords, playing, players) = {
                let s = self.state.lock();
                let coords: Vec<String> = s.groups.iter().map(|g| g.coordinator.clone()).collect();
                let playing: Vec<String> = coords
                    .iter()
                    .filter(|c| s.transports.get(*c).map(|t| t.playback == PlaybackState::Playing).unwrap_or(false))
                    .cloned()
                    .collect();
                (s.live_events, coords, playing, s.players.keys().cloned().collect::<Vec<_>>())
            };
            if live {
                // Events carry no position; correct drift for playing groups.
                if tick % 3 == 0 {
                    futures::future::join_all(playing.iter().map(|c| self.refresh_position(c))).await;
                }
            } else {
                // Song changes show within a second: a cheap position check on the odd ticks.
                if tick % 2 == 1 {
                    futures::future::join_all(playing.iter().map(|c| self.refresh_position(c))).await;
                }
                if tick % 2 == 0 {
                    let a = futures::future::join_all(coords.iter().map(|c| self.refresh_transport(c)));
                    let b = futures::future::join_all(players.iter().map(|p| self.refresh_player_volume(p)));
                    futures::join!(a, b);
                }
                if tick % 10 == 0 {
                    if let Some(ip) = self.any_player_ip() {
                        if let Ok(groups) = self.fetch_topology(&ip).await {
                            if !groups.is_empty() && groups != self.state.lock().groups {
                                self.apply_topology(groups).await;
                            }
                        }
                    }
                }
                if tick % 30 == 0 {
                    futures::future::join_all(players.iter().map(|p| self.refresh_player(p))).await;
                }
            }
        }
    }

    // ------------------------------------------------------------------ GENA events

    async fn start_event_server(self: &Arc<Self>) -> std::io::Result<()> {
        // 3400 is the port Sonos controllers conventionally use, which makes a firewall rule easy.
        let listener = match TcpListener::bind("0.0.0.0:3400").await {
            Ok(l) => l,
            Err(_) => TcpListener::bind("0.0.0.0:0").await?,
        };
        let port = listener.local_addr()?.port();
        let ip = self
            .any_player_ip()
            .and_then(|ip| discovery::local_ip_towards(&ip))
            .ok_or_else(|| std::io::Error::other("no route to speakers"))?;
        *self.callback_base.lock() = Some((ip, port));
        let (tx, mut rx) = mpsc::unbounded_channel::<(String, String)>();
        RT.spawn(async move {
            loop {
                let Ok((stream, _)) = listener.accept().await else { continue };
                let tx = tx.clone();
                tokio::spawn(async move {
                    let svc = service_fn(move |req: Request<Incoming>| {
                        let tx = tx.clone();
                        async move {
                            let path = req.uri().path().to_string();
                            let notify = req.method().as_str() == "NOTIFY";
                            let body = req.into_body().collect().await.map(|b| b.to_bytes()).unwrap_or_default();
                            if notify {
                                let _ = tx.send((path, String::from_utf8_lossy(&body).into_owned()));
                            }
                            Ok::<_, Infallible>(Response::new(Full::new(Bytes::new())))
                        }
                    });
                    let _ = http1::Builder::new().keep_alive(false).serve_connection(TokioIo::new(stream), svc).await;
                });
            }
        });
        let me = self.clone();
        RT.spawn(async move {
            while let Some((path, body)) = rx.recv().await {
                let me2 = me.clone();
                tokio::spawn(async move { me2.handle_notify(&path, &body).await });
            }
        });
        Ok(())
    }

    async fn handle_notify(self: &Arc<Self>, path: &str, body: &str) {
        // Path: /ev/{service}/{uuid}
        let mut parts = path.trim_start_matches('/').split('/');
        let (Some("ev"), Some(key), Some(uuid)) = (parts.next(), parts.next(), parts.next()) else { return };
        let Some(svc) = Service::from_key(key) else { return };
        if self.events_received.fetch_add(1, Ordering::Relaxed) == 0 || !self.state.lock().live_events {
            self.state.lock().live_events = true;
            self.mark_dirty();
        }
        let props = parse_propertyset(body);
        match svc {
            Service::RenderingControl => {
                let Some(lc) = props.get("LastChange") else { return };
                let v = parse_last_change(lc);
                self.update_player(uuid, |p| {
                    if let Some(x) = v.get("Volume").and_then(|x| x.parse().ok()) { p.volume = x }
                    if let Some(x) = v.get("Mute") { p.muted = x == "1" }
                    if let Some(x) = v.get("Bass").and_then(|x| x.parse().ok()) { p.bass = x }
                    if let Some(x) = v.get("Treble").and_then(|x| x.parse().ok()) { p.treble = x }
                    if let Some(x) = v.get("Loudness") { p.loudness = x == "1" }
                    if let Some(x) = v.get("NightMode") { p.night_mode = Some(x == "1") }
                    if let Some(x) = v.get("DialogLevel").or(v.get("SpeechEnhanceEnabled")) { p.speech = Some(x == "1") }
                });
            }
            Service::AVTransport => {
                let is_coord = self.state.lock().groups.iter().any(|g| g.coordinator == uuid);
                if !is_coord {
                    return;
                }
                if let Some(lc) = props.get("LastChange") {
                    let v = parse_last_change(lc);
                    self.update_transport(uuid, |t| {
                        if let Some(x) = v.get("TransportState") { t.playback = PlaybackState::from_upnp(x) }
                        if let Some(x) = v.get("CurrentPlayMode") { t.play_mode = x.clone() }
                        if let Some(x) = v.get("CurrentCrossfadeMode") { t.crossfade = x == "1" }
                        if let Some(x) = v.get("EnqueuedTransportURIMetaData") {
                            t.event_origin = parse_first(x).and_then(|d| {
                                let kind = origin_kind(&d.class, &d.id)?;
                                (!d.title.is_empty()).then(|| PlayingFrom { title: d.title, kind: kind.into() })
                            });
                        }
                    });
                }
                self.refresh_transport(uuid).await;
            }
            Service::ZoneGroupTopology => {
                if let Some(raw) = props.get("ZoneGroupState") {
                    self.note_vanished(raw);
                }
                let groups = match props.get("ZoneGroupState").map(|s| parse_zone_group_state(s)) {
                    Some(g) if !g.is_empty() => Ok(g),
                    _ => match self.player_ip(uuid) {
                        Ok(ip) => self.fetch_topology(&ip).await,
                        Err(e) => Err(e),
                    },
                };
                if let Ok(groups) = groups {
                    if !groups.is_empty() && groups != self.state.lock().groups {
                        self.apply_topology(groups).await;
                    }
                }
            }
            Service::Queue => {
                let group = self.state.lock().groups.iter().find(|g| g.coordinator == uuid).map(|g| g.id.clone());
                if let (Some(gid), Some(l)) = (group, self.listener.lock().clone()) {
                    l.queue_changed(gid);
                }
            }
            Service::ContentDirectory => {
                let changed = {
                    let mut s = self.state.lock();
                    let mut changed = false;
                    if let Some(f) = props.get("FavoritesUpdateID") {
                        changed |= !s.favorites_update_id.is_empty() && *f != s.favorites_update_id;
                        s.favorites_update_id = f.clone();
                    }
                    if let Some(f) = props.get("SavedQueuesUpdateID") {
                        changed |= !s.playlists_update_id.is_empty() && *f != s.playlists_update_id;
                        s.playlists_update_id = f.clone();
                    }
                    changed
                };
                if changed {
                    if let Some(l) = self.listener.lock().clone() {
                        l.library_changed();
                    }
                }
            }
            Service::GroupRenderingControl | Service::MusicServices | Service::DeviceProperties | Service::SystemProperties | Service::AlarmClock => {}
        }
    }

    async fn subscribe_all(self: &Arc<Self>) {
        let players: Vec<(String, String)> = {
            let s = self.state.lock();
            s.groups.iter().flat_map(|g| &g.members).map(|m| (m.uuid.clone(), m.ip.clone())).collect()
        };
        futures::future::join_all(players.iter().map(|(u, ip)| self.subscribe_player(u, ip))).await;
        if let Some((u, ip)) = players.first() {
            for svc in [Service::ZoneGroupTopology, Service::ContentDirectory] {
                self.subscribe(u, ip, svc).await;
            }
        }
    }

    async fn subscribe_player(&self, uuid: &str, ip: &str) {
        let (a, b, c) = futures::join!(
            self.subscribe(uuid, ip, Service::AVTransport),
            self.subscribe(uuid, ip, Service::RenderingControl),
            self.subscribe(uuid, ip, Service::Queue),
        );
        let _ = (a, b, c);
    }

    async fn subscribe(&self, uuid: &str, ip: &str, svc: Service) {
        let Some((cb_ip, port)) = self.callback_base.lock().clone() else { return };
        if self.subs.lock().iter().any(|s| s.uuid == uuid && s.svc == svc) {
            return;
        }
        let callback = format!("http://{cb_ip}:{port}/ev/{}/{uuid}", svc.key());
        match self.gena_subscribe(ip, svc, &callback).await {
            Ok((sid, secs)) => self.subs.lock().push(Subscription {
                uuid: uuid.to_string(),
                ip: ip.to_string(),
                svc,
                sid,
                renew_at: Instant::now() + Duration::from_secs(secs.saturating_sub(120).max(60)),
            }),
            Err(e) => tracing::warn!("subscribe {:?} on {ip} failed: {e}", svc),
        }
    }

    async fn renew_loop(self: Arc<Self>) {
        loop {
            tokio::time::sleep(Duration::from_secs(30)).await;
            let due: Vec<(String, String, Service, String)> = {
                let subs = self.subs.lock();
                subs.iter()
                    .filter(|s| s.renew_at <= Instant::now())
                    .map(|s| (s.uuid.clone(), s.ip.clone(), s.svc, s.sid.clone()))
                    .collect()
            };
            for (uuid, ip, svc, sid) in due {
                match self.gena_renew(&ip, svc, &sid).await {
                    Ok(secs) => {
                        if let Some(s) = self.subs.lock().iter_mut().find(|s| s.sid == sid) {
                            s.renew_at = Instant::now() + Duration::from_secs(secs.saturating_sub(120).max(60));
                        }
                    }
                    Err(_) => {
                        self.subs.lock().retain(|s| s.sid != sid);
                        self.subscribe(&uuid, &ip, svc).await;
                    }
                }
            }
        }
    }

    async fn gena_subscribe(&self, ip: &str, svc: Service, callback: &str) -> Result<(String, u64)> {
        let resp = self
            .soap
            .http
            .request(reqwest::Method::from_bytes(b"SUBSCRIBE").unwrap(), format!("http://{ip}:1400{}", svc.event_path()))
            .header("CALLBACK", format!("<{callback}>"))
            .header("NT", "upnp:event")
            .header("TIMEOUT", format!("Second-{SUB_TIMEOUT_SECS}"))
            .send()
            .await?;
        if !resp.status().is_success() {
            return Err(SonosError::Network(format!("SUBSCRIBE returned {}", resp.status())));
        }
        let h = |k: &str| resp.headers().get(k).and_then(|v| v.to_str().ok()).map(str::to_string);
        let sid = h("SID").ok_or_else(|| SonosError::Parse("missing SID".into()))?;
        Ok((sid, parse_timeout(h("TIMEOUT").as_deref())))
    }

    async fn gena_renew(&self, ip: &str, svc: Service, sid: &str) -> Result<u64> {
        let resp = self
            .soap
            .http
            .request(reqwest::Method::from_bytes(b"SUBSCRIBE").unwrap(), format!("http://{ip}:1400{}", svc.event_path()))
            .header("SID", sid)
            .header("TIMEOUT", format!("Second-{SUB_TIMEOUT_SECS}"))
            .send()
            .await?;
        if !resp.status().is_success() {
            return Err(SonosError::Network(format!("renew returned {}", resp.status())));
        }
        Ok(parse_timeout(resp.headers().get("TIMEOUT").and_then(|v| v.to_str().ok())))
    }

    async fn gena_unsubscribe(&self, ip: &str, svc: Service, sid: &str) -> Result<()> {
        self.soap
            .http
            .request(reqwest::Method::from_bytes(b"UNSUBSCRIBE").unwrap(), format!("http://{ip}:1400{}", svc.event_path()))
            .header("SID", sid)
            .send()
            .await?;
        Ok(())
    }

    // ------------------------------------------------------------------ transport commands

    /// Without live events, re-read state right after a command so the UI settles quickly.
    fn kick(self: &Arc<Self>, coord: &str) {
        if self.state.lock().live_events {
            return;
        }
        let me = self.clone();
        let c = coord.to_string();
        RT.spawn(async move {
            // Services can take a couple of seconds to start a new song; keep looking until then.
            for delay in [150u64, 350, 500, 700, 900] {
                tokio::time::sleep(Duration::from_millis(delay)).await;
                me.refresh_transport(&c).await;
            }
        });
    }

    fn kick_topology(self: &Arc<Self>) {
        if self.state.lock().live_events {
            return;
        }
        let me = self.clone();
        RT.spawn(async move {
            tokio::time::sleep(Duration::from_millis(400)).await;
            if let Some(ip) = me.any_player_ip() {
                if let Ok(groups) = me.fetch_topology(&ip).await {
                    if !groups.is_empty() && groups != me.state.lock().groups {
                        me.apply_topology(groups).await;
                    }
                }
            }
        });
    }

    async fn avt(&self, ip: &str, action: &str, args: &[(&str, &str)]) -> Result<Args> {
        let mut full = vec![("InstanceID", "0")];
        full.extend_from_slice(args);
        self.soap.call(ip, Service::AVTransport, action, &full).await
    }

    pub async fn play(self: &Arc<Self>, group: &str) -> Result<()> {
        let (c, ip) = self.coordinator(group)?;
        self.update_transport(&c, |t| t.playback = PlaybackState::Playing);
        self.avt(&ip, "Play", &[("Speed", "1")]).await?;
        self.kick(&c);
        Ok(())
    }

    pub async fn pause(self: &Arc<Self>, group: &str) -> Result<()> {
        let (c, ip) = self.coordinator(group)?;
        let prev = self.state.lock().transports.get(&c).map(|t| t.playback);
        self.update_transport(&c, |t| t.playback = PlaybackState::Paused);
        // Live streams (radio, TV) cannot pause; stop them instead.
        if self.avt(&ip, "Pause", &[]).await.is_err() {
            if let Err(e) = self.avt(&ip, "Stop", &[]).await {
                if let Some(p) = prev {
                    self.update_transport(&c, |t| t.playback = p);
                }
                return Err(e);
            }
        }
        self.kick(&c);
        Ok(())
    }

    pub async fn toggle(self: &Arc<Self>, group: &str) -> Result<()> {
        let (c, _) = self.coordinator(group)?;
        let playing = self.state.lock().transports.get(&c).map(|t| t.playback == PlaybackState::Playing).unwrap_or(false);
        if playing { self.pause(group).await } else { self.play(group).await }
    }

    pub async fn next(self: &Arc<Self>, group: &str) -> Result<()> {
        let (c, ip) = self.coordinator(group)?;
        self.avt(&ip, "Next", &[]).await?;
        self.kick(&c);
        Ok(())
    }

    pub async fn previous(self: &Arc<Self>, group: &str) -> Result<()> {
        let (c, ip) = self.coordinator(group)?;
        self.avt(&ip, "Previous", &[]).await?;
        self.kick(&c);
        Ok(())
    }

    pub async fn seek(self: &Arc<Self>, group: &str, secs: u32) -> Result<()> {
        let (c, ip) = self.coordinator(group)?;
        self.update_transport(&c, |t| {
            t.position_secs = secs;
            t.position_at_ms = now_ms();
        });
        self.avt(&ip, "Seek", &[("Unit", "REL_TIME"), ("Target", &format_hms(secs))]).await?;
        self.kick(&c);
        Ok(())
    }

    pub async fn set_play_mode(self: &Arc<Self>, group: &str, shuffle: bool, repeat: RepeatMode) -> Result<()> {
        let (c, ip) = self.coordinator(group)?;
        let mode = encode_play_mode(shuffle, repeat);
        self.update_transport(&c, |t| t.play_mode = mode.to_string());
        self.avt(&ip, "SetPlayMode", &[("NewPlayMode", mode)]).await.map(|_| ())
    }

    pub async fn set_crossfade(self: &Arc<Self>, group: &str, on: bool) -> Result<()> {
        let (c, ip) = self.coordinator(group)?;
        self.update_transport(&c, |t| t.crossfade = on);
        self.avt(&ip, "SetCrossfadeMode", &[("CrossfadeMode", if on { "1" } else { "0" })]).await.map(|_| ())
    }

    pub async fn set_sleep_timer(self: &Arc<Self>, group: &str, minutes: u32) -> Result<()> {
        let (c, ip) = self.coordinator(group)?;
        let d = if minutes == 0 { String::new() } else { format_hms(minutes * 60) };
        self.avt(&ip, "ConfigureSleepTimer", &[("NewSleepTimerDuration", &d)]).await?;
        self.update_transport(&c, |t| t.sleep_remaining = if minutes == 0 { None } else { Some(minutes * 60) });
        Ok(())
    }

    // ------------------------------------------------------------------ volume

    /// Latest-wins volume writer: slider drags produce many values, only the newest is sent.
    fn coalesced_volume(self: &Arc<Self>, key: String, ip: String, group: bool, value: u16) {
        let mut writers = self.volume_writers.lock();
        if let Some(tx) = writers.get(&key) {
            if tx.send(value).is_ok() {
                return;
            }
        }
        let (tx, mut rx) = watch::channel(value);
        rx.mark_changed();
        writers.insert(key, tx);
        let me = self.clone();
        RT.spawn(async move {
            while rx.changed().await.is_ok() {
                let v = (*rx.borrow_and_update()).to_string();
                let r = if group {
                    me.soap.call(&ip, Service::GroupRenderingControl, "SetGroupVolume", &[("InstanceID", "0"), ("DesiredVolume", &v)]).await
                } else {
                    me.soap.call(&ip, Service::RenderingControl, "SetVolume", &[("InstanceID", "0"), ("Channel", "Master"), ("DesiredVolume", &v)]).await
                };
                if let Err(e) = r {
                    tracing::warn!("volume write failed: {e}");
                }
                tokio::time::sleep(Duration::from_millis(30)).await;
            }
        });
    }

    pub fn set_group_volume(self: &Arc<Self>, group: &str, volume: u16) -> Result<()> {
        let (c, ip) = self.coordinator(group)?;
        let v = volume.min(100);
        let single = {
            let mut s = self.state.lock();
            s.group_volume_override.insert(c.clone(), (v, Instant::now()));
            s.groups.iter().find(|g| g.coordinator == c).map(|g| g.members.len() == 1).unwrap_or(false)
        };
        if single {
            // Exact for one speaker, and avoids GroupRenderingControl's snapshot semantics.
            self.update_player(&c, |p| p.volume = v);
            self.coalesced_volume(format!("p:{c}"), ip, false, v);
        } else {
            self.mark_dirty();
            self.coalesced_volume(format!("g:{c}"), ip, true, v);
        }
        Ok(())
    }

    pub fn adjust_group_volume(self: &Arc<Self>, group: &str, delta: i16) -> Result<u16> {
        let (c, _) = self.coordinator(group)?;
        let current = self.household().groups.into_iter().find(|g| g.coordinator_id == c).map(|g| g.volume).unwrap_or(0);
        let v = (current as i32 + delta as i32).clamp(0, 100) as u16;
        self.set_group_volume(group, v)?;
        Ok(v)
    }

    pub fn set_player_volume(self: &Arc<Self>, player: &str, volume: u16) -> Result<()> {
        let ip = self.player_ip(player)?;
        let v = volume.min(100);
        self.update_player(player, |p| p.volume = v);
        // Drop any group override so the group average follows the member change.
        if let Ok((c, _)) = self.coordinator(player) {
            self.state.lock().group_volume_override.remove(&c);
        }
        self.coalesced_volume(format!("p:{player}"), ip, false, v);
        Ok(())
    }

    pub async fn set_player_mute(&self, player: &str, muted: bool) -> Result<()> {
        let ip = self.player_ip(player)?;
        self.update_player(player, |p| p.muted = muted);
        self.soap
            .call(&ip, Service::RenderingControl, "SetMute", &[("InstanceID", "0"), ("Channel", "Master"), ("DesiredMute", if muted { "1" } else { "0" })])
            .await
            .map(|_| ())
    }

    pub async fn set_group_mute(&self, group: &str, muted: bool) -> Result<()> {
        let (c, ip) = self.coordinator(group)?;
        let members: Vec<String> = {
            let s = self.state.lock();
            s.groups.iter().find(|g| g.coordinator == c).map(|g| g.members.iter().map(|m| m.uuid.clone()).collect()).unwrap_or_default()
        };
        for m in &members {
            self.update_player(m, |p| p.muted = muted);
        }
        self.soap
            .call(&ip, Service::GroupRenderingControl, "SetGroupMute", &[("InstanceID", "0"), ("DesiredMute", if muted { "1" } else { "0" })])
            .await
            .map(|_| ())
    }

    pub async fn set_eq(&self, player: &str, eq: EqSetting) -> Result<()> {
        let ip = self.player_ip(player)?;
        let rc = Service::RenderingControl;
        let b = |v: bool| if v { "1" } else { "0" };
        match eq {
            EqSetting::Bass(v) => {
                let v = v.clamp(-10, 10);
                self.update_player(player, |p| p.bass = v);
                self.soap.call(&ip, rc, "SetBass", &[("InstanceID", "0"), ("DesiredBass", &v.to_string())]).await?;
            }
            EqSetting::Treble(v) => {
                let v = v.clamp(-10, 10);
                self.update_player(player, |p| p.treble = v);
                self.soap.call(&ip, rc, "SetTreble", &[("InstanceID", "0"), ("DesiredTreble", &v.to_string())]).await?;
            }
            EqSetting::Loudness(on) => {
                self.update_player(player, |p| p.loudness = on);
                self.soap.call(&ip, rc, "SetLoudness", &[("InstanceID", "0"), ("Channel", "Master"), ("DesiredLoudness", b(on))]).await?;
            }
            EqSetting::NightMode(on) => {
                self.update_player(player, |p| p.night_mode = Some(on));
                self.soap.call(&ip, rc, "SetEQ", &[("InstanceID", "0"), ("EQType", "NightMode"), ("DesiredValue", b(on))]).await?;
            }
            EqSetting::SpeechEnhancement(on) => {
                self.update_player(player, |p| p.speech = Some(on));
                self.soap.call(&ip, rc, "SetEQ", &[("InstanceID", "0"), ("EQType", "DialogLevel"), ("DesiredValue", b(on))]).await?;
            }
        }
        Ok(())
    }

    // ------------------------------------------------------------------ grouping

    pub async fn join(self: &Arc<Self>, player: &str, group: &str) -> Result<()> {
        let (c, _) = self.coordinator(group)?;
        if c == player {
            return Ok(());
        }
        let ip = self.player_ip(player)?;
        self.avt(&ip, "SetAVTransportURI", &[("CurrentURI", &format!("x-rincon:{c}")), ("CurrentURIMetaData", "")]).await?;
        self.kick_topology();
        Ok(())
    }

    pub async fn leave(self: &Arc<Self>, player: &str) -> Result<()> {
        let ip = self.player_ip(player)?;
        self.avt(&ip, "BecomeCoordinatorOfStandaloneGroup", &[]).await?;
        self.kick_topology();
        Ok(())
    }

    /// Makes the group led by `group`'s coordinator contain exactly `members`.
    pub async fn set_group_members(self: &Arc<Self>, group: &str, members: Vec<String>) -> Result<()> {
        let (c, _) = self.coordinator(group)?;
        let current: Vec<String> = {
            let s = self.state.lock();
            s.groups.iter().find(|g| g.coordinator == c).map(|g| g.members.iter().map(|m| m.uuid.clone()).collect()).unwrap_or_default()
        };
        let joins = members.iter().filter(|m| **m != c && !current.contains(m)).map(|m| self.join(m, &c));
        let leaves = current.iter().filter(|m| **m != c && !members.contains(m)).map(|m| self.leave(m));
        let (a, b) = futures::join!(futures::future::join_all(joins), futures::future::join_all(leaves));
        a.into_iter().chain(b).collect::<Result<Vec<_>>>().map(|_| ())
    }

    // ------------------------------------------------------------------ library & queue

    async fn browse(&self, ip: &str, object_id: &str) -> Result<Vec<DidlItem>> {
        let mut out = Vec::new();
        let mut start = 0u32;
        loop {
            let s = start.to_string();
            let a = self
                .soap
                .call(
                    ip,
                    Service::ContentDirectory,
                    "Browse",
                    &[
                        ("ObjectID", object_id),
                        ("BrowseFlag", "BrowseDirectChildren"),
                        ("Filter", "*"),
                        ("StartingIndex", &s),
                        ("RequestedCount", "100"),
                        ("SortCriteria", ""),
                    ],
                )
                .await?;
            let items = didl::parse_didl(a.get("Result"));
            let returned: u32 = a.get("NumberReturned").parse().unwrap_or(items.len() as u32);
            let total: u32 = a.get("TotalMatches").parse().unwrap_or(0);
            out.extend(items);
            start += returned;
            if returned == 0 || start >= total || start >= 2000 {
                break;
            }
        }
        Ok(out)
    }

    pub async fn favorites(&self) -> Result<Vec<LibraryItem>> {
        let ip = self.any_player_ip().ok_or_else(|| not_found("speakers"))?;
        let items = self.browse(&ip, "FV:2").await?;
        let mut lib = Vec::with_capacity(items.len());
        let mut s = self.state.lock();
        for i in items {
            let is_stream = i.uri.as_deref().map(plays_directly).unwrap_or(false);
            let subtitle = i.description.clone().or_else(|| i.res_md.as_deref().and_then(parse_first).and_then(|m| m.artist));
            lib.push(LibraryItem {
                id: i.id.clone(),
                kind: ItemKind::Favorite,
                title: i.title.clone(),
                subtitle,
                art_url: absolute_art(i.album_art.as_deref(), &ip),
                is_stream,
                service_id: smapi::service_id_of(i.uri.as_deref(), i.res_md.as_deref()),
            });
            if let Some((sid, acct)) = i.uri.as_deref().and_then(|u| smapi::harvest_account(u, i.res_md.as_deref())) {
                s.accounts.insert(sid, acct);
            }
            s.library.insert(i.id.clone(), i);
        }
        drop(s);
        self.save_accounts();
        Ok(lib)
    }

    pub async fn playlists(&self) -> Result<Vec<LibraryItem>> {
        let ip = self.any_player_ip().ok_or_else(|| not_found("speakers"))?;
        let items = self.browse(&ip, "SQ:").await?;
        let mut s = self.state.lock();
        Ok(items
            .into_iter()
            .map(|i| {
                let li = LibraryItem {
                    id: i.id.clone(),
                    kind: ItemKind::Playlist,
                    title: i.title.clone(),
                    subtitle: None,
                    art_url: absolute_art(i.album_art.as_deref(), &ip),
                    is_stream: false,
                    service_id: None,
                };
                s.library.insert(i.id.clone(), i);
                li
            })
            .collect())
    }

    pub async fn play_item(self: &Arc<Self>, group: &str, item_id: &str, action: QueueAction) -> Result<()> {
        let item = self.state.lock().library.get(item_id).cloned();
        let item = match item {
            Some(i) => i,
            None => {
                // Not browsed yet in this session (e.g. a Shortcut): load the library first.
                let _ = self.favorites().await;
                let _ = self.playlists().await;
                self.state.lock().library.get(item_id).cloned().ok_or_else(|| not_found(format!("item {item_id}")))?
            }
        };
        let (c, ip) = self.coordinator(group)?;
        let uri = item.uri.clone().ok_or_else(|| SonosError::Unsupported("This item cannot be played".into()))?;
        let meta = if item.id.starts_with("SQ:") { didl::playlist_metadata(&item) } else { item.res_md.clone().unwrap_or_default() };
        if plays_directly(&uri) {
            // Radio and inputs aren't queueable: they always start right away.
            self.update_transport(&c, |t| t.playback = PlaybackState::Transitioning);
            self.avt(&ip, "SetAVTransportURI", &[("CurrentURI", &uri), ("CurrentURIMetaData", &meta)]).await?;
            self.avt(&ip, "Play", &[("Speed", "1")]).await?;
            self.kick(&c);
            return Ok(());
        }
        let origin = if item.id.starts_with("SQ:") {
            Some(PlayingFrom { title: item.title.clone(), kind: "Sonos Playlist".into() })
        } else {
            let d = didl::parse_first(&meta);
            d.as_ref()
                .and_then(|d| origin_kind(&d.class, &d.id))
                .map(|kind| PlayingFrom { title: item.title.clone(), kind: kind.into() })
        };
        self.enqueue(&c, &ip, &uri, &meta, action, origin).await
    }

    /// Adds a URI to the coordinator's queue according to `action`, starting playback when asked.
    async fn enqueue(self: &Arc<Self>, c: &str, ip: &str, uri: &str, meta: &str, action: QueueAction, origin: Option<PlayingFrom>) -> Result<()> {
        let (on_queue, current) = {
            let s = self.state.lock();
            let t = s.transports.get(c);
            (t.map(|t| t.av_uri.starts_with("x-rincon-queue:")).unwrap_or(false), t.map(|t| t.track_number).unwrap_or(0))
        };
        if action == QueueAction::ReplaceQueue {
            self.avt(ip, "RemoveAllTracksFromQueue", &[]).await?;
        }
        let insert_after_current = matches!(action, QueueAction::PlayNow | QueueAction::PlayNext) && on_queue && current > 0;
        let first = if insert_after_current { (current + 1).to_string() } else { "0".to_string() };
        let r = self
            .avt(
                ip,
                "AddURIToQueue",
                &[("EnqueuedURI", uri), ("EnqueuedURIMetaData", meta), ("DesiredFirstTrackNumberEnqueued", &first), ("EnqueueAsNext", if insert_after_current { "1" } else { "0" })],
            )
            .await?;
        let num = |k: &str| r.get(k).parse::<u32>().unwrap_or(0);
        let (first_added, added, new_len) = (num("FirstTrackNumberEnqueued"), num("NumTracksAdded"), num("NewQueueLength"));
        self.update_transport(c, |t| {
            if action == QueueAction::ReplaceQueue {
                t.origins.clear();
                t.event_origin = None;
            }
            if first_added > 0 && added > 0 {
                t.shift_origins(first_added, added);
                if let Some(info) = origin {
                    if added > 1 {
                        t.origins.push(QueueOrigin { info, first: first_added, count: added });
                    }
                }
                t.origin_queue_len = new_len;
                t.origins_at = Some(Instant::now());
            }
        });
        if matches!(action, QueueAction::PlayNow | QueueAction::ReplaceQueue) {
            self.update_transport(c, |t| t.playback = PlaybackState::Transitioning);
            if !on_queue || action == QueueAction::ReplaceQueue {
                self.avt(ip, "SetAVTransportURI", &[("CurrentURI", &format!("x-rincon-queue:{c}#0")), ("CurrentURIMetaData", "")]).await?;
            }
            let pos = r.get("FirstTrackNumberEnqueued").to_string();
            let pos = if pos.is_empty() || pos == "0" { "1".to_string() } else { pos };
            let _ = self.avt(ip, "Seek", &[("Unit", "TRACK_NR"), ("Target", &pos)]).await;
            self.avt(ip, "Play", &[("Speed", "1")]).await?;
        }
        self.kick(c);
        Ok(())
    }

    pub async fn queue(&self, group: &str) -> Result<Vec<QueueItem>> {
        let (_, ip) = self.coordinator(group)?;
        let items = self.browse(&ip, "Q:0").await?;
        Ok(editing::queue_items(items, &ip))
    }

    pub async fn play_queue_position(self: &Arc<Self>, group: &str, position: u32) -> Result<()> {
        let (c, ip) = self.coordinator(group)?;
        let on_queue = self.state.lock().transports.get(&c).map(|t| t.av_uri.starts_with("x-rincon-queue:")).unwrap_or(false);
        if !on_queue {
            self.avt(&ip, "SetAVTransportURI", &[("CurrentURI", &format!("x-rincon-queue:{c}#0")), ("CurrentURIMetaData", "")]).await?;
        }
        self.avt(&ip, "Seek", &[("Unit", "TRACK_NR"), ("Target", &position.to_string())]).await?;
        self.avt(&ip, "Play", &[("Speed", "1")]).await?;
        self.kick(&c);
        Ok(())
    }

    pub async fn remove_queue_position(self: &Arc<Self>, group: &str, position: u32) -> Result<()> {
        let (c, ip) = self.coordinator(group)?;
        self.avt(&ip, "RemoveTrackRangeFromQueue", &[("UpdateID", "0"), ("StartingIndex", &position.to_string()), ("NumberOfTracks", "1")]).await?;
        self.update_transport(&c, |t| t.remove_origin_track(position));
        Ok(())
    }

    /// Moves the track at `from` so that it ends up at position `to` (both 1-based).
    pub async fn move_queue_item(self: &Arc<Self>, group: &str, from: u32, to: u32) -> Result<()> {
        if from == to {
            return Ok(());
        }
        let (c, ip) = self.coordinator(group)?;
        let insert_before = if to > from { to + 1 } else { to };
        self.avt(
            &ip,
            "ReorderTracksInQueue",
            &[("StartingIndex", &from.to_string()), ("NumberOfTracks", "1"), ("InsertBefore", &insert_before.to_string()), ("UpdateID", "0")],
        )
        .await?;
        self.update_transport(&c, |t| {
            let same = t.origins.iter().any(|o| (o.first..o.first + o.count).contains(&from) && (o.first..o.first + o.count).contains(&to));
            if !same {
                let len = t.origin_queue_len;
                t.remove_origin_track(from);
                t.shift_origins(to, 1);
                t.origin_queue_len = len;
            }
        });
        Ok(())
    }

    pub async fn clear_queue(self: &Arc<Self>, group: &str) -> Result<()> {
        let (c, ip) = self.coordinator(group)?;
        self.avt(&ip, "RemoveAllTracksFromQueue", &[]).await?;
        self.update_transport(&c, |t| {
            t.origins.clear();
            t.event_origin = None;
            t.origin_queue_len = 0;
            t.origins_at = Some(Instant::now());
        });
        Ok(())
    }

    pub async fn play_line_in(self: &Arc<Self>, group: &str, source_player: &str) -> Result<()> {
        let (c, ip) = self.coordinator(group)?;
        self.avt(&ip, "SetAVTransportURI", &[("CurrentURI", &format!("x-rincon-stream:{source_player}")), ("CurrentURIMetaData", "")]).await?;
        self.avt(&ip, "Play", &[("Speed", "1")]).await?;
        self.kick(&c);
        Ok(())
    }

    pub async fn play_tv(self: &Arc<Self>, player: &str) -> Result<()> {
        let ip = self.player_ip(player)?;
        self.avt(&ip, "SetAVTransportURI", &[("CurrentURI", &format!("x-sonos-htastream:{player}:spdif")), ("CurrentURIMetaData", "")]).await?;
        self.avt(&ip, "Play", &[("Speed", "1")]).await?;
        self.kick(player);
        Ok(())
    }
}

#[derive(Debug, Clone, Copy, PartialEq, uniffi::Enum)]
#[cfg_attr(feature = "serde", derive(serde::Serialize, serde::Deserialize), serde(rename_all = "camelCase"))]
pub enum EqSetting {
    Bass(i16),
    Treble(i16),
    Loudness(bool),
    NightMode(bool),
    SpeechEnhancement(bool),
}

fn parse_timeout(h: Option<&str>) -> u64 {
    h.and_then(|t| t.strip_prefix("Second-")).and_then(|s| s.parse().ok()).unwrap_or(SUB_TIMEOUT_SECS)
}

/// Builds the user-facing track from GetPositionInfo + GetMediaInfo responses.
fn build_track(ip: &str, pos: &Args, media: &Args) -> Option<Track> {
    let av_uri = media.get("CurrentURI");
    let source = SourceKind::from_uri(av_uri);
    let station = parse_first(media.get("CurrentURIMetaData")).map(|m| m.title).filter(|t| !t.is_empty());
    match source {
        SourceKind::Nothing if pos.get("TrackURI").is_empty() => return None,
        SourceKind::LineIn => {
            return Some(Track { title: "Line-In".into(), artist: None, album: None, art_url: None, duration_secs: 0, uri: av_uri.into(), station: None })
        }
        SourceKind::Tv => {
            return Some(Track { title: "TV".into(), artist: None, album: None, art_url: None, duration_secs: 0, uri: av_uri.into(), station: None })
        }
        _ => {}
    }
    let item = parse_first(pos.get("TrackMetaData")).unwrap_or_default();
    let mut title = item.title.clone();
    let mut artist = item.artist.clone();
    let mut album = item.album.clone();
    // ZPSTR_* are transient status codes (buffering, connecting), not song titles.
    let stream_content = item.stream_content.as_deref().map(str::trim).filter(|s| !s.is_empty() && !s.starts_with("ZPSTR_"));
    if source == SourceKind::Radio && stream_content.is_none() {
        title = station.clone().unwrap_or_default();
        artist = None;
    }
    if let Some(sc) = stream_content {
        if sc.starts_with("TYPE=") {
            // Sonos Radio: TYPE=SNG|TITLE x|ARTIST y|ALBUM z
            for field in sc.split('|') {
                if let Some(v) = field.strip_prefix("TITLE ") { title = v.to_string() }
                if let Some(v) = field.strip_prefix("ARTIST ") { artist = Some(v.to_string()) }
                if let Some(v) = field.strip_prefix("ALBUM ") { album = Some(v.to_string()) }
            }
        } else if let Some((a, t)) = sc.split_once(" - ") {
            artist = Some(a.trim().to_string());
            title = t.trim().to_string();
        } else {
            title = sc.trim().to_string();
        }
    }
    let looks_like_uri = title.starts_with("x-") || title.starts_with("http") || title.contains("?sid=") || title.ends_with(".m3u8");
    if title.is_empty() || looks_like_uri {
        title = station.clone().unwrap_or_else(|| "Unknown".into());
    }
    if artist.as_deref() == Some(title.as_str()) {
        artist = None;
    }
    Some(Track {
        title,
        artist,
        album,
        art_url: absolute_art(item.album_art.as_deref(), ip),
        duration_secs: parse_hms(pos.get("TrackDuration")).or(item.duration_secs).unwrap_or(0),
        uri: pos.get("TrackURI").to_string(),
        station: if source == SourceKind::Radio { station } else { None },
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::collections::HashMap;

    fn args(pairs: &[(&str, &str)]) -> Args {
        Args(pairs.iter().map(|(k, v)| (k.to_string(), v.to_string())).collect::<HashMap<_, _>>())
    }

    #[test]
    fn radio_stream_content() {
        let meta = r#"<DIDL-Lite xmlns:dc="d" xmlns:r="r" xmlns:upnp="u"><item id="-1" parentID="-1"><res>x-sonosapi-stream:s1</res><r:streamContent>Daft Punk - One More Time</r:streamContent><dc:title>x-sonosapi-stream:s1?sid=254</dc:title></item></DIDL-Lite>"#;
        let station = r#"<DIDL-Lite xmlns:dc="d"><item id="-1" parentID="-1"><dc:title>Radio Nova</dc:title></item></DIDL-Lite>"#;
        let t = build_track(
            "1.2.3.4",
            &args(&[("TrackMetaData", meta), ("TrackURI", "x-sonosapi-stream:s1"), ("TrackDuration", "0:00:00")]),
            &args(&[("CurrentURI", "x-sonosapi-stream:s1?sid=254"), ("CurrentURIMetaData", station)]),
        )
        .unwrap();
        assert_eq!(t.title, "One More Time");
        assert_eq!(t.artist.as_deref(), Some("Daft Punk"));
        assert_eq!(t.station.as_deref(), Some("Radio Nova"));
    }

    #[test]
    fn tv_source() {
        let t = build_track("1.2.3.4", &args(&[]), &args(&[("CurrentURI", "x-sonos-htastream:RINCON_X:spdif")])).unwrap();
        assert_eq!(t.title, "TV");
    }
}

#[cfg(test)]
mod radio_tests {
    use super::*;

    #[test]
    fn radio_status_codes_and_bare_streams_show_station() {
        let station = r#"<DIDL-Lite xmlns:dc="d"><item id="-1" parentID="-1"><dc:title>Classic 21</dc:title></item></DIDL-Lite>"#;
        for meta in [
            r#"<DIDL-Lite xmlns:dc="d" xmlns:r="r"><item id="-1" parentID="-1"><r:streamContent>ZPSTR_BUFFERING</r:streamContent><dc:title>x</dc:title></item></DIDL-Lite>"#,
            r#"<DIDL-Lite xmlns:dc="d"><item id="-1" parentID="-1"><dc:title>redbm-classic21-aac-128?sABC=1</dc:title></item></DIDL-Lite>"#,
        ] {
            let pos = Args([("TrackMetaData".to_string(), meta.to_string()), ("TrackURI".to_string(), "aac://x".to_string())].into_iter().collect());
            let media = Args([("CurrentURI".to_string(), "x-sonosapi-stream:s1".to_string()), ("CurrentURIMetaData".to_string(), station.to_string())].into_iter().collect());
            let t = build_track("1.2.3.4", &pos, &media).unwrap();
            assert_eq!(t.title, "Classic 21");
            assert_eq!(t.artist, None);
        }
    }
}

// ====================================================================== music services

impl Engine {
    fn load_accounts(&self) {
        let Some(dir) = &self.cache_dir else { return };
        let Ok(text) = std::fs::read_to_string(dir.join("accounts.txt")) else { return };
        let mut s = self.state.lock();
        for line in text.lines() {
            let mut f = line.split('\t');
            if let (Some(sid), Some(sn), Some(desc)) = (f.next().and_then(|x| x.parse().ok()), f.next(), f.next()) {
                s.accounts.insert(sid, AccountRef { sn: sn.into(), desc: desc.into() });
            }
        }
    }

    fn save_accounts(&self) {
        let Some(dir) = &self.cache_dir else { return };
        let text: Vec<String> = self.state.lock().accounts.iter().map(|(k, a)| format!("{k}\t{}\t{}", a.sn, a.desc)).collect();
        let _ = std::fs::create_dir_all(dir);
        let _ = std::fs::write(dir.join("accounts.txt"), text.join("\n"));
    }

    async fn ensure_services(&self) -> Result<()> {
        if !self.state.lock().services.is_empty() {
            return Ok(());
        }
        let ip = self.any_player_ip().ok_or_else(|| not_found("speakers"))?;
        let a = self.soap.call(&ip, Service::MusicServices, "ListAvailableServices", &[]).await?;
        let list = smapi::parse_service_list(a.get("AvailableServiceDescriptorList"));
        self.state.lock().services = list;
        Ok(())
    }

    /// (device id, household id) presented to music services, as a Sonos speaker would.
    async fn identity(&self) -> Result<(String, String)> {
        if let Some(i) = self.state.lock().identity.clone() {
            return Ok(i);
        }
        let ip = self.any_player_ip().ok_or_else(|| not_found("speakers"))?;
        let (dev, hh) = futures::join!(
            self.soap.call(&ip, Service::SystemProperties, "GetString", &[("VariableName", "R_TrialZPSerial")]),
            self.soap.call(&ip, Service::DeviceProperties, "GetHouseholdID", &[]),
        );
        let id = (dev?.get("StringValue").to_string(), hh?.get("CurrentHouseholdID").to_string());
        self.state.lock().identity = Some(id.clone());
        Ok(id)
    }

    fn descriptor(&self, sid: u32) -> Result<ServiceDescriptor> {
        self.state.lock().services.iter().find(|d| d.id == sid).cloned().ok_or_else(|| not_found(format!("music service {sid}")))
    }

    /// Services the household has an account for (learned from favorites), with link status.
    pub async fn music_services(self: &Arc<Self>) -> Result<Vec<MusicService>> {
        self.ensure_services().await?;
        // Favorites carry each service's account details; re-read so new services show up.
        let _ = self.favorites().await;
        self.sync_shared_credentials().await;
        let s = self.state.lock();
        // TuneIn is part of every Sonos system and needs no sign-in, so it's always offered.
        const TUNEIN: u32 = 254;
        let mut out: Vec<MusicService> = s
            .services
            .iter()
            .filter(|d| match d.auth {
                AuthKind::AppLink | AuthKind::DeviceLink => s.accounts.contains_key(&d.id),
                AuthKind::Anonymous => s.accounts.contains_key(&d.id) || d.id == TUNEIN,
                _ => false,
            })
            .map(|d| {
                let anonymous = d.auth == AuthKind::Anonymous;
                MusicService { id: d.id, name: d.name.clone(), linked: anonymous || s.creds.contains_key(&d.id), needs_sign_in: !anonymous }
            })
            .collect();
        out.sort_by_key(|m| m.name.to_lowercase());
        Ok(out)
    }

    pub fn set_credentials(&self, creds: Vec<ServiceCredentials>) {
        let mut s = self.state.lock();
        for c in creds {
            s.creds.insert(c.service_id, c);
        }
    }

    /// Disconnects a service everywhere: removes the sign-in from this device and the speakers.
    pub async fn forget_service(&self, sid: u32) {
        self.state.lock().creds.remove(&sid);
        let var = shared_var(sid);
        let args = [("VariableName", var.as_str())];
        let ips = self.all_player_ips();
        futures::future::join_all(ips.iter().map(|ip| self.soap.call(ip, Service::SystemProperties, "Remove", &args))).await;
    }

    fn all_player_ips(&self) -> Vec<String> {
        self.state.lock().players.values().map(|p| p.ip.clone()).collect()
    }

    /// Keeps music-service sign-ins in the Sonos system itself, so every Sonora on the network
    /// (Mac, iPhone, iPad, Home Assistant) shares them. Each speaker stores its own copy, so we
    /// write to all of them and read from whichever has it. The speakers are the source of truth.
    pub async fn sync_shared_credentials(&self) {
        self.sync_shared_accounts().await;
        let (sids, ips) = {
            let s = self.state.lock();
            let sids: Vec<u32> = s
                .services
                .iter()
                .filter(|d| matches!(d.auth, AuthKind::AppLink | AuthKind::DeviceLink) && (s.accounts.contains_key(&d.id) || s.creds.contains_key(&d.id)))
                .map(|d| d.id)
                .collect();
            (sids, s.players.values().map(|p| p.ip.clone()).collect::<Vec<_>>())
        };
        if ips.is_empty() {
            return;
        }
        for sid in sids {
            let var = shared_var(sid);
            let get_args = [("VariableName", var.as_str())];
            let reads = futures::future::join_all(ips.iter().map(|ip| self.soap.call(ip, Service::SystemProperties, "GetString", &get_args))).await;
            let stored: Vec<Option<ServiceCredentials>> =
                reads.iter().map(|r| r.as_ref().ok().and_then(|a| decode_shared(sid, a.get("StringValue")))).collect();
            let remote = stored.iter().flatten().next().cloned();
            let local = self.state.lock().creds.get(&sid).cloned();
            let chosen = match (remote, local) {
                (Some(r), local) => {
                    if local.as_ref() != Some(&r) {
                        self.state.lock().creds.insert(sid, r.clone());
                        if let Some(l) = self.listener.lock().clone() {
                            l.credentials_changed(r.clone());
                        }
                    }
                    r
                }
                (None, Some(l)) => l,
                (None, None) => continue,
            };
            // Fill in speakers that are missing it (new speakers, or migrating a local sign-in).
            let value = encode_shared(&chosen);
            let set_args = [("VariableName", var.as_str()), ("StringValue", value.as_str())];
            let writes = ips
                .iter()
                .zip(stored.iter())
                .filter(|(_, s)| s.as_ref() != Some(&chosen))
                .map(|(ip, _)| self.soap.call(ip, Service::SystemProperties, "SetString", &set_args));
            futures::future::join_all(writes).await;
        }
    }

    /// Which services the household has accounts with, also kept on the speakers. Accounts are
    /// otherwise only learned from favorites, so a new device would miss any service that no
    /// current favorite comes from. Merges what the speakers know with what this device knows.
    async fn sync_shared_accounts(&self) {
        let ips = self.all_player_ips();
        if ips.is_empty() {
            return;
        }
        let get_args = [("VariableName", SHARED_ACCOUNTS_VAR)];
        let reads = futures::future::join_all(ips.iter().map(|ip| self.soap.call(ip, Service::SystemProperties, "GetString", &get_args))).await;
        let stored: Vec<Option<Vec<(u32, AccountRef)>>> =
            reads.iter().map(|r| r.as_ref().ok().and_then(|a| decode_accounts(a.get("StringValue")))).collect();
        let merged = {
            let mut s = self.state.lock();
            let mut added = false;
            for (sid, acct) in stored.iter().flatten().flatten() {
                if !s.accounts.contains_key(sid) {
                    s.accounts.insert(*sid, acct.clone());
                    added = true;
                }
            }
            let mut all: Vec<(u32, AccountRef)> = s.accounts.iter().map(|(k, v)| (*k, v.clone())).collect();
            all.sort_by_key(|(k, _)| *k);
            drop(s);
            if added {
                self.save_accounts();
            }
            all
        };
        if merged.is_empty() {
            return;
        }
        // Speakers that lack an account this device knows get the full list.
        let value = encode_accounts(&merged);
        let set_args = [("VariableName", SHARED_ACCOUNTS_VAR), ("StringValue", value.as_str())];
        let writes = ips
            .iter()
            .zip(stored.iter())
            .filter(|(_, st)| match st {
                Some(list) => merged.iter().any(|(sid, _)| !list.iter().any(|(k, _)| k == sid)),
                None => true,
            })
            .map(|(ip, _)| self.soap.call(ip, Service::SystemProperties, "SetString", &set_args));
        futures::future::join_all(writes).await;
    }

    /// The service rejected the sign-in itself: drop it on this device and the speakers, so other
    /// devices don't keep re-adopting a dead token.
    async fn revoke_everywhere(&self, sid: u32) {
        self.forget_service(sid).await;
        if let Some(l) = self.listener.lock().clone() {
            l.credentials_revoked(sid);
        }
    }

    async fn publish_credentials(&self, c: &ServiceCredentials) {
        let var = shared_var(c.service_id);
        let value = encode_shared(c);
        let args = [("VariableName", var.as_str()), ("StringValue", value.as_str())];
        let ips = self.all_player_ips();
        futures::future::join_all(ips.iter().map(|ip| self.soap.call(ip, Service::SystemProperties, "SetString", &args))).await;
    }

    pub async fn begin_link(&self, sid: u32) -> Result<LinkRequest> {
        self.ensure_services().await?;
        let d = self.descriptor(sid)?;
        let (device_id, hh) = self.identity().await?;
        let api = Smapi { http: &self.soap.http };
        let action = if d.auth == AuthKind::AppLink { "getAppLink" } else { "getDeviceLinkCode" };
        let r = api.call(&d.uri, action, &device_id, None, &[("householdId", &hh)]).await.map_err(SonosError::from)?;
        let link = r.find("deviceLink").unwrap_or(&r);
        let link = link.child("getDeviceLinkCodeResult").or(link.child("getAppLinkResult")).unwrap_or(link);
        let url = link.find("regUrl").map(|e| e.text.trim().to_string()).ok_or_else(|| SonosError::Parse("no sign-in URL".into()))?;
        let code = link.find("linkCode").map(|e| e.text.trim().to_string()).unwrap_or_default();
        Ok(LinkRequest {
            service_id: sid,
            url,
            code,
            show_code: link.find("showLinkCode").map(|e| e.text.trim() == "true").unwrap_or(false),
            link_device_id: link.find("linkDeviceId").map(|e| e.text.trim().to_string()).filter(|s| !s.is_empty()),
            device_id,
            household_id: hh,
        })
    }

    /// Returns credentials once the user finished signing in, `None` while still waiting.
    pub async fn poll_link(&self, req: LinkRequest) -> Result<Option<ServiceCredentials>> {
        let d = self.descriptor(req.service_id)?;
        let api = Smapi { http: &self.soap.http };
        let mut args = vec![("householdId", req.household_id.as_str()), ("linkCode", req.code.as_str())];
        if let Some(l) = req.link_device_id.as_deref() {
            args.push(("linkDeviceId", l));
        }
        match api.call(&d.uri, "getDeviceAuthToken", &req.device_id, None, &args).await {
            Ok(r) => {
                let token = r.find("authToken").map(|e| e.text.trim().to_string()).unwrap_or_default();
                let key = r.find("privateKey").map(|e| e.text.trim().to_string()).unwrap_or_default();
                if token.is_empty() {
                    return Ok(None);
                }
                let c = ServiceCredentials { service_id: req.service_id, token, key, device_id: req.device_id, household_id: req.household_id };
                self.state.lock().creds.insert(c.service_id, c.clone());
                self.publish_credentials(&c).await;
                Ok(Some(c))
            }
            Err(SmapiFaultOrError::Fault(SmapiFault::NotLinkedRetry)) => Ok(None),
            Err(e) => Err(e.into()),
        }
    }

    /// Authenticated SMAPI call with transparent token refresh.
    async fn smapi(&self, sid: u32, action: &str, args: &[(&str, &str)]) -> Result<crate::xml::Element> {
        let d = self.descriptor(sid)?;
        let api = Smapi { http: &self.soap.http };
        if d.auth == AuthKind::Anonymous {
            let (device_id, _) = self.identity().await?;
            return api.call(&d.uri, action, &device_id, None, args).await.map_err(SonosError::from);
        }
        for _ in 0..3 {
            let c = self
                .state
                .lock()
                .creds
                .get(&sid)
                .cloned()
                .ok_or_else(|| SonosError::Unsupported(format!("Connect {} in Sonora to search it.", d.name)))?;
            match api.call(&d.uri, action, &c.device_id, Some((&c.token, &c.key, &c.household_id)), args).await {
                Ok(r) => return Ok(r),
                Err(SmapiFaultOrError::Fault(SmapiFault::TokenRefreshed { token, key })) => {
                    let updated = ServiceCredentials { token, key, ..c };
                    self.state.lock().creds.insert(sid, updated.clone());
                    self.publish_credentials(&updated).await;
                    if let Some(l) = self.listener.lock().clone() {
                        l.credentials_changed(updated);
                    }
                }
                Err(SmapiFaultOrError::Fault(SmapiFault::TokenExpired)) => {
                    // Standard SMAPI renewal: trade the private key for a fresh token.
                    match api.call(&d.uri, "refreshAuthToken", &c.device_id, Some((&c.token, &c.key, &c.household_id)), &[]).await {
                        Ok(r) => {
                            let r = r.find("refreshAuthTokenResult").unwrap_or(&r);
                            let token = r.find("authToken").map(|e| e.text.trim().to_string()).unwrap_or_default();
                            let key = r.find("privateKey").map(|e| e.text.trim().to_string()).unwrap_or_default();
                            if token.is_empty() {
                                return Err(SonosError::Unsupported(format!("{} didn't renew the sign-in; try again later.", d.name)));
                            }
                            let updated = ServiceCredentials { token, key: if key.is_empty() { c.key.clone() } else { key }, ..c };
                            self.state.lock().creds.insert(sid, updated.clone());
                            self.publish_credentials(&updated).await;
                            if let Some(l) = self.listener.lock().clone() {
                                l.credentials_changed(updated);
                            }
                        }
                        Err(SmapiFaultOrError::Fault(SmapiFault::TokenRefreshed { token, key })) => {
                            let updated = ServiceCredentials { token, key, ..c };
                            self.state.lock().creds.insert(sid, updated.clone());
                            self.publish_credentials(&updated).await;
                            if let Some(l) = self.listener.lock().clone() {
                                l.credentials_changed(updated);
                            }
                        }
                        Err(SmapiFaultOrError::Fault(SmapiFault::LoginRequired)) => {
                            self.revoke_everywhere(sid).await;
                            return Err(SonosError::Unsupported(format!("{} needs you to sign in again.", d.name)));
                        }
                        Err(e) => return Err(e.into()),
                    }
                }
                Err(SmapiFaultOrError::Fault(SmapiFault::LoginRequired)) => {
                    self.revoke_everywhere(sid).await;
                    return Err(SonosError::Unsupported(format!("{} needs you to sign in again.", d.name)));
                }
                Err(e) => return Err(e.into()),
            }
        }
        Err(SonosError::Unsupported(format!("{} keeps refusing the sign-in.", d.name)))
    }

    async fn search_map(&self, sid: u32) -> Vec<CategoryMapping> {
        if let Some(m) = self.state.lock().search_maps.get(&sid).cloned() {
            return m;
        }
        let mut map = Vec::new();
        if let Ok(d) = self.descriptor(sid) {
            if let Some(manifest) = d.manifest_uri {
                if let Ok(text) = async { self.soap.http.get(&manifest).send().await?.text().await }.await {
                    // {"presentationMap":{"uri":"…"}} — tiny, so a string scan beats a JSON dependency.
                    let pm = text.find("\"presentationMap\"").and_then(|i| {
                        let rest = &text[i..];
                        let u = rest.find("\"uri\"")? + 5;
                        let start = rest[u..].find('"')? + u + 1;
                        let end = rest[start..].find('"')? + start;
                        Some(rest[start..end].replace("\\/", "/"))
                    });
                    if let Some(pm) = pm {
                        if let Ok(x) = async { self.soap.http.get(&pm).send().await?.text().await }.await {
                            map = smapi::parse_search_categories(&x);
                        }
                    }
                }
            }
        }
        if map.is_empty() {
            map = smapi::default_categories();
        }
        self.state.lock().search_maps.insert(sid, map.clone());
        map
    }

    pub async fn search_categories(&self, sid: u32) -> Result<Vec<SearchCategory>> {
        self.ensure_services().await?;
        Ok(self.search_map(sid).await.into_iter().map(|c| SearchCategory { id: c.id, title: c.title }).collect())
    }

    pub async fn search(&self, sid: u32, category_id: &str, term: &str, count: u32) -> Result<Vec<MediaItem>> {
        self.ensure_services().await?;
        let map = self.search_map(sid).await;
        let id = map.iter().find(|c| c.id == category_id).map(|c| c.mapped_id.clone()).unwrap_or_else(|| category_id.to_string());
        let count = count.to_string();
        let r = self.smapi(sid, "search", &[("id", &id), ("term", term), ("index", "0"), ("count", &count)]).await?;
        let result = r.child("searchResult").unwrap_or(&r);
        Ok(smapi::parse_media_list(sid, result).0)
    }

    /// A service container's contents, paging through up to 1000 items (big libraries).
    pub async fn browse_media(&self, sid: u32, id: &str) -> Result<Vec<MediaItem>> {
        self.ensure_services().await?;
        let mut out = Vec::new();
        loop {
            let index = out.len().to_string();
            let r = self.smapi(sid, "getMetadata", &[("id", id), ("index", &index), ("count", "100"), ("recursive", "false")]).await?;
            let result = r.child("getMetadataResult").unwrap_or(&r);
            let (items, total) = smapi::parse_media_list(sid, result);
            let got = items.len();
            out.extend(items);
            if got == 0 || out.len() >= total as usize || out.len() >= 1000 {
                return Ok(out);
            }
        }
    }

    pub async fn play_media(self: &Arc<Self>, group: &str, item: MediaItem, action: QueueAction) -> Result<()> {
        self.ensure_services().await?;
        let d = self.descriptor(item.service_id)?;
        let acct = self.account_for(&d)?;
        let (uri, meta, _) = smapi::playable(&item, &acct, &d.name);
        let (c, ip) = self.coordinator(group)?;
        if item.kind == smapi::MediaKind::Station {
            self.avt(&ip, "SetAVTransportURI", &[("CurrentURI", &uri), ("CurrentURIMetaData", &meta)]).await?;
            self.avt(&ip, "Play", &[("Speed", "1")]).await?;
            self.kick(&c);
            return Ok(());
        }
        let origin = match item.kind {
            smapi::MediaKind::Album => Some("Album"),
            smapi::MediaKind::Playlist => Some("Playlist"),
            smapi::MediaKind::Artist => Some("Artist"),
            _ => None,
        }
        .map(|kind| PlayingFrom { title: item.title.clone(), kind: kind.into() });
        if item.kind == smapi::MediaKind::Track && matches!(action, QueueAction::PlayNow | QueueAction::ReplaceQueue) {
            // Show the new song right away; polling confirms it once the speaker has switched.
            let track = Track {
                title: item.title.clone(),
                artist: item.subtitle.clone(),
                album: item.album.clone(),
                art_url: item.art_url.clone(),
                duration_secs: item.duration_secs,
                uri: uri.clone(),
                station: None,
            };
            self.update_transport(&c, |t| {
                let old = t.track.as_ref().map(|t| t.uri.clone()).unwrap_or_default();
                t.optimistic = Some((track.clone(), old, Instant::now()));
                t.track = Some(track);
                t.position_secs = 0;
                t.position_at_ms = now_ms();
            });
        }
        self.enqueue(&c, &ip, &uri, &meta, action, origin).await
    }
}

// ====================================================================== alarms

impl Engine {
    pub async fn alarms(&self) -> Result<Vec<Alarm>> {
        let ip = self.any_player_ip().ok_or_else(|| not_found("speakers"))?;
        let a = self.soap.call(&ip, Service::AlarmClock, "ListAlarms", &[]).await?;
        Ok(crate::alarms::parse_alarm_list(a.get("CurrentAlarmList")))
    }

    pub async fn save_alarm(self: &Arc<Self>, mut alarm: Alarm, favorite_id: Option<String>) -> Result<Vec<Alarm>> {
        if let Some(fid) = favorite_id {
            if fid.is_empty() {
                alarm.program_uri = crate::alarms::CHIME_URI.into();
                alarm.program_metadata = String::new();
            } else {
                if !self.state.lock().library.contains_key(&fid) {
                    let _ = self.favorites().await;
                }
                let item = self.state.lock().library.get(&fid).cloned().ok_or_else(|| not_found("favorite"))?;
                alarm.program_uri = item.uri.clone().ok_or_else(|| SonosError::Unsupported("That favorite can't be used for an alarm".into()))?;
                alarm.program_metadata = item.res_md.clone().unwrap_or_default();
            }
        }
        let ip = self.any_player_ip().ok_or_else(|| not_found("speakers"))?;
        let owned = crate::alarms::alarm_args(&alarm);
        let mut args: Vec<(&str, &str)> = owned.iter().map(|(k, v)| (*k, v.as_str())).collect();
        if alarm.id.is_empty() {
            self.soap.call(&ip, Service::AlarmClock, "CreateAlarm", &args).await?;
        } else {
            args.insert(0, ("ID", alarm.id.as_str()));
            self.soap.call(&ip, Service::AlarmClock, "UpdateAlarm", &args).await?;
        }
        self.alarms().await
    }

    pub async fn delete_alarm(&self, id: &str) -> Result<Vec<Alarm>> {
        let ip = self.any_player_ip().ok_or_else(|| not_found("speakers"))?;
        self.soap.call(&ip, Service::AlarmClock, "DestroyAlarm", &[("ID", id)]).await?;
        self.alarms().await
    }
}

// ====================================================================== shared sign-ins

fn shared_var(sid: u32) -> String {
    format!("R_SonoraSvc{sid}")
}

const SHARED_ACCOUNTS_VAR: &str = "R_SonoraAccounts";

/// `sonora1|sid,sn,desc|…`; account descriptors never contain `,`, `|` or whitespace.
fn encode_accounts(list: &[(u32, AccountRef)]) -> String {
    let mut out = String::from("sonora1");
    for (sid, a) in list {
        out.push_str(&format!("|{sid},{},{}", a.sn, a.desc));
    }
    out
}

fn decode_accounts(s: &str) -> Option<Vec<(u32, AccountRef)>> {
    let rest = s.trim().strip_prefix("sonora1")?;
    Some(
        rest.split('|')
            .filter_map(|e| {
                let mut f = e.splitn(3, ',');
                let sid = f.next()?.parse().ok()?;
                let (sn, desc) = (f.next()?, f.next()?);
                (!desc.is_empty()).then(|| (sid, AccountRef { sn: sn.into(), desc: desc.into() }))
            })
            .collect(),
    )
}

/// Versioned, `|`-separated format. Speakers normalise line breaks and runs of whitespace in
/// stored strings, so the separator must be a visible character; tokens never contain `|`.
fn encode_shared(c: &ServiceCredentials) -> String {
    format!("sonora2|{}|{}|{}|{}", c.token, c.key, c.device_id, c.household_id)
}

fn decode_shared(sid: u32, s: &str) -> Option<ServiceCredentials> {
    let s = s.trim();
    let fields: Vec<&str> = if let Some(rest) = s.strip_prefix("sonora2|") {
        rest.split('|').collect()
    } else if s.starts_with("sonora1") {
        // First format: newline-separated, which the speakers turned into spaces.
        s.split_whitespace().skip(1).collect()
    } else {
        return None;
    };
    let [token, key, device_id, household_id] = fields.as_slice() else { return None };
    if token.is_empty() {
        return None;
    }
    Some(ServiceCredentials {
        service_id: sid,
        token: (*token).into(),
        key: (*key).into(),
        device_id: (*device_id).into(),
        household_id: (*household_id).into(),
    })
}

#[cfg(test)]
mod shared_tests {
    use super::*;

    #[test]
    fn shared_accounts_roundtrip() {
        let list = vec![
            (9, AccountRef { sn: "1".into(), desc: "SA_RINCON2311_X_#Svc2311-0-Token".into() }),
            (174, AccountRef { sn: "18".into(), desc: "SA_RINCON44551_X_#Svc44551-0-Token".into() }),
        ];
        assert_eq!(decode_accounts(&encode_accounts(&list)), Some(list));
        assert_eq!(decode_accounts("sonora1"), Some(vec![]));
        assert_eq!(decode_accounts(""), None);
        assert_eq!(decode_accounts("sonora1|bad|174,18,"), Some(vec![]));
    }

    #[test]
    fn shared_credentials_roundtrip() {
        let c = ServiceCredentials { service_id: 174, token: "eyJ.t<&>k".into(), key: "pk".into(), device_id: "34-7E:9".into(), household_id: "Sonos_X".into() };
        assert_eq!(decode_shared(174, &encode_shared(&c)), Some(c.clone()));
        assert_eq!(decode_shared(174, "garbage"), None);
        assert_eq!(decode_shared(174, ""), None);
        // What the speakers hand back for the first format: line breaks became spaces.
        let legacy = format!("sonora1 {} {} {} {}", c.token, c.key, c.device_id, c.household_id);
        assert_eq!(decode_shared(174, &legacy), Some(c));
    }
}
