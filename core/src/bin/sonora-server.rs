//! Sonora web server: the Home Assistant add-on's backend.
//!
//! Wraps the public `SonosController` API in a small JSON REST API, pushes live state with
//! Server-Sent Events, proxies speaker-hosted album art (so it loads over HTTPS ingress), and
//! serves the single-file web UI. Every URL the UI uses is relative, so it works unchanged at `/`
//! and behind Home Assistant ingress (`/api/hassio_ingress/<token>/`).
//!
//! Environment:
//!   SONORA_PORT          listen port (default 8099, the add-on's ingress port)
//!   SONORA_BIND          listen address (default 0.0.0.0)
//!   SONORA_DATA_DIR      speaker cache + music-service sign-ins (default /data, else a temp dir)
//!   SONORA_WEB_DIR       directory holding index.html (default: /app/web, ./web, homeassistant/web/dist)
//!   SONORA_INGRESS_ONLY  "1": only accept connections from the Supervisor's ingress proxy
//!   SONORA_READ_ONLY     "1": refuse every command (state, library, queue and art stay readable);
//!                        for demos and UI testing against a real household
//!   RUST_LOG             log filter (default "info")
//!
//! Build: `cargo build --release --features server --bin sonora-server`

use std::collections::HashMap;
use std::convert::Infallible;
use std::net::{IpAddr, SocketAddr};
use std::path::{Path, PathBuf};
use std::sync::Arc;
use std::time::Duration;

use bytes::Bytes;
use futures::StreamExt;
use http_body_util::combinators::UnsyncBoxBody;
use http_body_util::{BodyExt, Full, StreamBody};
use hyper::body::{Frame, Incoming};
use hyper::header::{self, HeaderValue};
use hyper::server::conn::http1;
use hyper::service::service_fn;
use hyper::{Method, Request, Response, StatusCode};
use hyper_util::rt::TokioIo;
use parking_lot::Mutex;
use serde::Deserialize;
use serde::de::DeserializeOwned;
use serde_json::{Value, json};
use sonora_core::*;
use tokio::net::TcpListener;
use tokio::sync::broadcast;

type Body = UnsyncBoxBody<Bytes, Infallible>;
type Resp = Response<Body>;

/// The Supervisor's ingress proxy address inside the hassio network.
const INGRESS_PROXY: [u8; 4] = [172, 30, 32, 2];

// ---------------------------------------------------------------------------- state

struct App {
    ctl: Arc<SonosController>,
    events: broadcast::Sender<Arc<str>>,
    data_dir: PathBuf,
    web_dir: Option<PathBuf>,
    creds: Mutex<HashMap<u32, ServiceCredentials>>,
    http: reqwest::Client,
    read_only: bool,
}

impl App {
    fn creds_path(&self) -> PathBuf {
        self.data_dir.join("credentials.json")
    }

    fn save_creds(&self) {
        let list: Vec<ServiceCredentials> = self.creds.lock().values().cloned().collect();
        let _ = std::fs::create_dir_all(&self.data_dir);
        let path = self.creds_path();
        match serde_json::to_vec_pretty(&list) {
            Ok(bytes) => {
                if let Err(e) = std::fs::write(&path, bytes) {
                    tracing::warn!("could not save sign-ins to {}: {e}", path.display());
                }
                #[cfg(unix)]
                {
                    use std::os::unix::fs::PermissionsExt;
                    let _ = std::fs::set_permissions(&path, std::fs::Permissions::from_mode(0o600));
                }
            }
            Err(e) => tracing::warn!("could not encode sign-ins: {e}"),
        }
    }

    fn load_creds(&self) -> Vec<ServiceCredentials> {
        let list: Vec<ServiceCredentials> = std::fs::read(self.creds_path())
            .ok()
            .and_then(|b| serde_json::from_slice(&b).ok())
            .unwrap_or_default();
        let mut map = self.creds.lock();
        for c in &list {
            map.insert(c.service_id, c.clone());
        }
        list
    }

    fn emit(&self, event: &str, data: &Value) {
        let _ = self.events.send(sse_frame(event, &data.to_string()));
    }

    /// Tells every client to reload favorites and playlists. The engine also reports library
    /// changes from ContentDirectory events, but not when it has fallen back to polling.
    fn library_changed(&self) {
        self.emit("library", &json!({}));
    }
}

fn sse_frame(event: &str, data: &str) -> Arc<str> {
    format!("event: {event}\ndata: {data}\n\n").into()
}

/// Receives core callbacks (on a core thread) and fans them out to every SSE client.
struct Listener {
    app: std::sync::Weak<App>,
}

impl HouseholdListener for Listener {
    fn household_changed(&self, household: Household) {
        if let Some(app) = self.app.upgrade() {
            match serde_json::to_string(&household) {
                Ok(s) => {
                    let _ = app.events.send(sse_frame("household", &s));
                }
                Err(e) => tracing::warn!("encode household: {e}"),
            }
        }
    }
    fn queue_changed(&self, group_id: String) {
        if let Some(app) = self.app.upgrade() {
            app.emit("queue", &json!({ "groupId": group_id }));
        }
    }
    fn library_changed(&self) {
        if let Some(app) = self.app.upgrade() {
            app.emit("library", &json!({}));
        }
    }
    fn credentials_changed(&self, credentials: ServiceCredentials) {
        if let Some(app) = self.app.upgrade() {
            app.creds.lock().insert(credentials.service_id, credentials);
            app.save_creds();
        }
    }
    fn credentials_revoked(&self, service_id: u32) {
        if let Some(app) = self.app.upgrade() {
            app.creds.lock().remove(&service_id);
            app.save_creds();
            app.emit("services", &json!({ "revoked": service_id }));
        }
    }
}

// ---------------------------------------------------------------------------- responses

fn full(bytes: impl Into<Bytes>) -> Body {
    Full::new(bytes.into()).boxed_unsync()
}

fn json_resp(status: StatusCode, v: &impl serde::Serialize) -> Resp {
    let body = serde_json::to_vec(v).unwrap_or_else(|_| b"null".to_vec());
    let mut r = Response::new(full(body));
    *r.status_mut() = status;
    r.headers_mut().insert(header::CONTENT_TYPE, HeaderValue::from_static("application/json"));
    r.headers_mut().insert(header::CACHE_CONTROL, HeaderValue::from_static("no-store"));
    r
}

fn ok_json(v: &impl serde::Serialize) -> Resp {
    json_resp(StatusCode::OK, v)
}

fn ok_empty() -> Resp {
    json_resp(StatusCode::OK, &json!({ "ok": true }))
}

fn error(status: StatusCode, msg: impl std::fmt::Display) -> Resp {
    json_resp(status, &json!({ "error": msg.to_string() }))
}

struct ApiError(StatusCode, String);

impl From<SonosError> for ApiError {
    fn from(e: SonosError) -> Self {
        let status = match e {
            SonosError::NotFound(_) => StatusCode::NOT_FOUND,
            SonosError::Unsupported(_) => StatusCode::UNPROCESSABLE_ENTITY,
            _ => StatusCode::BAD_GATEWAY,
        };
        ApiError(status, e.to_string())
    }
}

fn bad_request(msg: impl std::fmt::Display) -> ApiError {
    ApiError(StatusCode::BAD_REQUEST, msg.to_string())
}

type ApiResult = Result<Resp, ApiError>;

async fn body_json<T: DeserializeOwned>(req: Request<Incoming>) -> Result<T, ApiError> {
    let bytes = req
        .into_body()
        .collect()
        .await
        .map_err(|e| bad_request(format!("could not read body: {e}")))?
        .to_bytes();
    let bytes = if bytes.is_empty() { Bytes::from_static(b"{}") } else { bytes };
    serde_json::from_slice(&bytes).map_err(|e| bad_request(format!("invalid JSON: {e}")))
}

fn query_map(req: &Request<Incoming>) -> HashMap<String, String> {
    req.uri()
        .query()
        .map(|q| {
            q.split('&')
                .filter_map(|kv| {
                    let (k, v) = kv.split_once('=').unwrap_or((kv, ""));
                    Some((percent_decode(k)?, percent_decode(v)?))
                })
                .collect()
        })
        .unwrap_or_default()
}

fn percent_decode(s: &str) -> Option<String> {
    let bytes = s.as_bytes();
    let mut out = Vec::with_capacity(bytes.len());
    let mut i = 0;
    while i < bytes.len() {
        match bytes[i] {
            b'%' if i + 2 < bytes.len() => {
                let hex = std::str::from_utf8(&bytes[i + 1..i + 3]).ok()?;
                out.push(u8::from_str_radix(hex, 16).ok()?);
                i += 3;
            }
            b'+' => {
                out.push(b' ');
                i += 1;
            }
            b => {
                out.push(b);
                i += 1;
            }
        }
    }
    String::from_utf8(out).ok()
}

// ---------------------------------------------------------------------------- request bodies

#[derive(Deserialize)]
struct Seek {
    seconds: u32,
}
#[derive(Deserialize)]
struct PlayMode {
    shuffle: bool,
    repeat: RepeatMode,
}
#[derive(Deserialize)]
struct Enabled {
    enabled: bool,
}
#[derive(Deserialize)]
struct Volume {
    volume: u16,
}
#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct AdjustVolume {
    delta: i16,
}
#[derive(Deserialize)]
struct Mute {
    muted: bool,
}
#[derive(Deserialize)]
struct Minutes {
    minutes: u32,
}
#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct Members {
    member_ids: Vec<String>,
}
#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct PlayItem {
    item_id: String,
    #[serde(default = "default_action")]
    action: QueueAction,
}
#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct PlayMedia {
    item: MediaItem,
    #[serde(default = "default_action")]
    action: QueueAction,
}
fn default_action() -> QueueAction {
    QueueAction::ReplaceQueue
}
#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct LineIn {
    source_player_id: String,
}
#[derive(Deserialize)]
struct Position {
    position: u32,
}
#[derive(Deserialize)]
struct Move {
    from: u32,
    to: u32,
}
#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct Join {
    group_id: String,
}
#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct SaveAlarm {
    alarm: Alarm,
    favorite_id: Option<String>,
}
#[derive(Deserialize)]
struct PollLink {
    request: LinkRequest,
}
#[derive(Deserialize)]
struct AddFavorite {
    item: MediaItem,
}
#[derive(Deserialize)]
struct Title {
    title: String,
}
/// What to append to a Sonos playlist: a service item, or a favorite / Sonos playlist by id.
#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct AddToPlaylist {
    item: Option<MediaItem>,
    item_id: Option<String>,
}
#[derive(Deserialize)]
struct Positions {
    positions: Vec<u32>,
}
#[derive(Deserialize)]
struct ServicePlaylist {
    playlist: MediaItem,
}
#[derive(Deserialize)]
struct AddToServicePlaylist {
    playlist: MediaItem,
    item: MediaItem,
}
#[derive(Deserialize)]
struct RenameServicePlaylist {
    playlist: MediaItem,
    title: String,
}

fn title_of(t: Title) -> Result<String, ApiError> {
    let t = t.title.trim().to_string();
    if t.is_empty() { Err(bad_request("missing title")) } else { Ok(t) }
}

// ---------------------------------------------------------------------------- routing

async fn handle(app: Arc<App>, req: Request<Incoming>) -> Result<Resp, Infallible> {
    let path = req.uri().path().to_string();
    let method = req.method().clone();
    let resp = if let Some(api) = path.strip_prefix("/api/") {
        if app.read_only && method != Method::GET && method != Method::HEAD {
            return Ok(error(StatusCode::FORBIDDEN, "Sonora is in read-only mode"));
        }
        let segs: Vec<String> = api.split('/').filter(|s| !s.is_empty()).filter_map(percent_decode).collect();
        match route(&app, method.clone(), segs, req).await {
            Ok(r) => r,
            Err(ApiError(status, msg)) => {
                if status.is_server_error() || status == StatusCode::UNPROCESSABLE_ENTITY {
                    tracing::warn!("{method} {path}: {msg}");
                }
                error(status, msg)
            }
        }
    } else if method == Method::GET || method == Method::HEAD {
        serve_static(&app, &path).await
    } else {
        error(StatusCode::METHOD_NOT_ALLOWED, "method not allowed")
    };
    Ok(resp)
}

async fn route(app: &Arc<App>, method: Method, segs: Vec<String>, req: Request<Incoming>) -> ApiResult {
    let ctl = app.ctl.clone();
    let s: Vec<&str> = segs.iter().map(String::as_str).collect();
    use Method as M;
    match (&method, s.as_slice()) {
        (&M::GET, ["health"]) => Ok(ok_json(&json!({ "ok": true, "version": env!("CARGO_PKG_VERSION") }))),
        (&M::GET, ["household"]) => Ok(ok_json(&ctl.household())),
        (&M::GET, ["events"]) => Ok(sse(app)),
        (&M::POST, ["reconnect"]) => {
            ctl.reconnect();
            Ok(ok_empty())
        }
        (&M::GET, ["art"]) => art(app, &req).await,

        // ---- groups (addressed by coordinator id)
        (&M::POST, ["groups", g, action]) => {
            let g = g.to_string();
            match *action {
                "play" => ctl.play(g).await?,
                "pause" => ctl.pause(g).await?,
                "toggle" => ctl.toggle_play_pause(g).await?,
                "next" => ctl.next(g).await?,
                "previous" => ctl.previous(g).await?,
                "seek" => {
                    let b: Seek = body_json(req).await?;
                    ctl.seek(g, b.seconds).await?
                }
                "play-mode" => {
                    let b: PlayMode = body_json(req).await?;
                    ctl.set_play_mode(g, b.shuffle, b.repeat).await?
                }
                "crossfade" => {
                    let b: Enabled = body_json(req).await?;
                    ctl.set_crossfade(g, b.enabled).await?
                }
                "volume" => {
                    let b: Volume = body_json(req).await?;
                    ctl.set_group_volume(g, b.volume.min(100))?
                }
                "adjust-volume" => {
                    let b: AdjustVolume = body_json(req).await?;
                    let v = ctl.adjust_group_volume(g, b.delta)?;
                    return Ok(ok_json(&json!({ "volume": v })));
                }
                "mute" => {
                    let b: Mute = body_json(req).await?;
                    ctl.set_group_mute(g, b.muted).await?
                }
                "sleep-timer" => {
                    let b: Minutes = body_json(req).await?;
                    ctl.set_sleep_timer(g, b.minutes).await?
                }
                "members" => {
                    let b: Members = body_json(req).await?;
                    ctl.set_group_members(g, b.member_ids).await?
                }
                "play-item" => {
                    let b: PlayItem = body_json(req).await?;
                    ctl.play_item(g, b.item_id, b.action).await?
                }
                "play-media" => {
                    let b: PlayMedia = body_json(req).await?;
                    ctl.play_media(g, b.item, b.action).await?
                }
                "line-in" => {
                    let b: LineIn = body_json(req).await?;
                    ctl.play_line_in(g, b.source_player_id).await?
                }
                _ => return Err(ApiError(StatusCode::NOT_FOUND, format!("unknown group action '{action}'"))),
            }
            Ok(ok_empty())
        }
        (&M::GET, ["groups", g, "queue"]) => Ok(ok_json(&ctl.queue(g.to_string()).await?)),
        (&M::POST, ["groups", g, "queue", "save"]) => {
            let title = title_of(body_json(req).await?)?;
            let playlist = ctl.save_queue(g.to_string(), title).await?;
            app.library_changed();
            Ok(ok_json(&playlist))
        }
        (&M::POST, ["groups", g, "queue", action]) => {
            let g = g.to_string();
            match *action {
                "play" => {
                    let b: Position = body_json(req).await?;
                    ctl.play_queue_position(g, b.position).await?
                }
                "remove" => {
                    let b: Position = body_json(req).await?;
                    ctl.remove_queue_position(g, b.position).await?
                }
                "move" => {
                    let b: Move = body_json(req).await?;
                    ctl.move_queue_item(g, b.from, b.to).await?
                }
                "clear" => ctl.clear_queue(g).await?,
                _ => return Err(ApiError(StatusCode::NOT_FOUND, format!("unknown queue action '{action}'"))),
            }
            Ok(ok_empty())
        }

        // ---- players
        (&M::POST, ["players", p, action]) => {
            let p = p.to_string();
            match *action {
                "volume" => {
                    let b: Volume = body_json(req).await?;
                    ctl.set_player_volume(p, b.volume.min(100))?
                }
                "mute" => {
                    let b: Mute = body_json(req).await?;
                    ctl.set_player_mute(p, b.muted).await?
                }
                "eq" => {
                    let b: EqSetting = body_json(req).await?;
                    ctl.set_eq(p, b).await?
                }
                "join" => {
                    let b: Join = body_json(req).await?;
                    ctl.join(p, b.group_id).await?
                }
                "leave" => ctl.leave(p).await?,
                "tv" => ctl.play_tv(p).await?,
                _ => return Err(ApiError(StatusCode::NOT_FOUND, format!("unknown player action '{action}'"))),
            }
            Ok(ok_empty())
        }

        // ---- library
        (&M::GET, ["favorites"]) => Ok(ok_json(&ctl.favorites().await?)),
        (&M::GET, ["playlists"]) => Ok(ok_json(&ctl.playlists().await?)),

        // ---- editing the library (every edit pushes `library` so all clients reload)
        (&M::POST, ["favorites"]) => {
            let b: AddFavorite = body_json(req).await?;
            ctl.add_favorite(b.item).await?;
            app.library_changed();
            Ok(ok_empty())
        }
        (&M::DELETE, ["favorites", id]) => {
            ctl.remove_favorite(id.to_string()).await?;
            app.library_changed();
            Ok(ok_empty())
        }
        (&M::POST, ["playlists"]) => {
            let title = title_of(body_json(req).await?)?;
            let playlist = ctl.create_playlist(title).await?;
            app.library_changed();
            Ok(ok_json(&playlist))
        }
        (&M::DELETE, ["playlists", id]) => {
            ctl.delete_playlist(id.to_string()).await?;
            app.library_changed();
            Ok(ok_empty())
        }
        (&M::GET, ["playlists", id, "tracks"]) => Ok(ok_json(&ctl.playlist_tracks(id.to_string()).await?)),
        (&M::POST, ["playlists", id, action]) => {
            let id = id.to_string();
            match *action {
                "add" => match body_json::<AddToPlaylist>(req).await? {
                    AddToPlaylist { item: Some(item), .. } => ctl.add_media_to_playlist(id.clone(), item).await?,
                    AddToPlaylist { item_id: Some(item_id), .. } => ctl.add_library_item_to_playlist(id.clone(), item_id).await?,
                    _ => return Err(bad_request("missing item or itemId")),
                },
                "remove" => {
                    let b: Positions = body_json(req).await?;
                    ctl.remove_from_playlist(id.clone(), b.positions).await?
                }
                "move" => {
                    let b: Move = body_json(req).await?;
                    ctl.move_in_playlist(id.clone(), b.from, b.to).await?
                }
                "rename" => {
                    let title = title_of(body_json(req).await?)?;
                    ctl.rename_playlist(id.clone(), title).await?
                }
                _ => return Err(ApiError(StatusCode::NOT_FOUND, format!("unknown playlist action '{action}'"))),
            }
            app.emit("library", &json!({ "playlistId": id }));
            Ok(ok_empty())
        }

        // ---- alarms
        (&M::GET, ["alarms"]) => Ok(ok_json(&ctl.alarms().await?)),
        (&M::POST, ["alarms"]) => {
            let b: SaveAlarm = body_json(req).await?;
            Ok(ok_json(&ctl.save_alarm(b.alarm, b.favorite_id).await?))
        }
        (&M::DELETE, ["alarms", id]) => Ok(ok_json(&ctl.delete_alarm(id.to_string()).await?)),

        // ---- music services & search
        (&M::GET, ["services"]) => Ok(ok_json(&ctl.music_services().await?)),
        (&M::POST, ["services", "link", "poll"]) => {
            let b: PollLink = body_json(req).await?;
            let creds = ctl.poll_link(b.request).await?;
            if let Some(c) = &creds {
                app.creds.lock().insert(c.service_id, c.clone());
                app.save_creds();
                ctl.set_service_credentials(app.creds.lock().values().cloned().collect());
                app.emit("services", &json!({ "linked": c.service_id }));
            }
            Ok(ok_json(&json!({ "linked": creds.is_some() })))
        }
        (&M::POST, ["services", sid, "link"]) => Ok(ok_json(&ctl.begin_link(parse_sid(sid)?).await?)),
        (&M::DELETE, ["services", sid]) => {
            let sid = parse_sid(sid)?;
            app.creds.lock().remove(&sid);
            app.save_creds();
            ctl.forget_service(sid);
            app.emit("services", &json!({ "forgot": sid }));
            Ok(ok_empty())
        }
        (&M::GET, ["services", sid, "categories"]) => Ok(ok_json(&ctl.search_categories(parse_sid(sid)?).await?)),
        (&M::GET, ["services", sid, "search"]) => {
            let q = query_map(&req);
            let category = q.get("category").cloned().ok_or_else(|| bad_request("missing category"))?;
            let term = q.get("term").cloned().unwrap_or_default();
            let count = q.get("count").and_then(|c| c.parse().ok()).unwrap_or(20u32).min(100);
            Ok(ok_json(&ctl.search(parse_sid(sid)?, category, term, count).await?))
        }
        (&M::GET, ["services", sid, "browse"]) => {
            let q = query_map(&req);
            let id = q.get("id").cloned().ok_or_else(|| bad_request("missing id"))?;
            Ok(ok_json(&ctl.browse_media(parse_sid(sid)?, id).await?))
        }
        // The user's own playlists on a service (TIDAL, …). Edits name the playlist in the body
        // because SMAPI needs the whole item, not just its id.
        (&M::GET, ["services", sid, "playlists"]) => Ok(ok_json(&ctl.service_playlists(parse_sid(sid)?).await?)),
        (&M::POST, ["services", sid, "playlists"]) => {
            let title = title_of(body_json(req).await?)?;
            Ok(ok_json(&ctl.create_service_playlist(parse_sid(sid)?, title).await?))
        }
        (&M::POST, ["services", sid, "playlists", action]) => {
            let sid = parse_sid(sid)?;
            let check = |p: &MediaItem| if p.service_id == sid { Ok(()) } else { Err(bad_request("playlist belongs to another service")) };
            match *action {
                "add" => {
                    let b: AddToServicePlaylist = body_json(req).await?;
                    check(&b.playlist)?;
                    ctl.add_to_service_playlist(b.playlist, b.item).await?
                }
                "rename" => {
                    let b: RenameServicePlaylist = body_json(req).await?;
                    check(&b.playlist)?;
                    let title = title_of(Title { title: b.title })?;
                    ctl.rename_service_playlist(b.playlist, title).await?
                }
                "delete" => {
                    let b: ServicePlaylist = body_json(req).await?;
                    check(&b.playlist)?;
                    ctl.delete_service_playlist(b.playlist).await?
                }
                _ => return Err(ApiError(StatusCode::NOT_FOUND, format!("unknown playlist action '{action}'"))),
            }
            Ok(ok_empty())
        }

        _ => Err(ApiError(StatusCode::NOT_FOUND, "not found".into())),
    }
}

fn parse_sid(s: &str) -> Result<u32, ApiError> {
    s.parse().map_err(|_| bad_request("invalid service id"))
}

// ---------------------------------------------------------------------------- live events

fn sse(app: &Arc<App>) -> Resp {
    let rx = app.events.subscribe();
    let first = serde_json::to_string(&app.ctl.household()).map(|s| sse_frame("household", &s)).ok();
    let ctl = app.ctl.clone();
    let mut ping = tokio::time::interval(Duration::from_secs(15));
    ping.set_missed_tick_behavior(tokio::time::MissedTickBehavior::Delay);
    // Tell the browser to retry quickly if the connection drops; then the current snapshot.
    let hello: Arc<str> = format!("retry: 2000\n\n{}", first.as_deref().unwrap_or("")).into();
    let stream = futures::stream::unfold((rx, ping, Some(hello), ctl), |(mut rx, mut ping, hello, ctl)| async move {
        if let Some(h) = hello {
            return Some((h, (rx, ping, None, ctl)));
        }
        let frame: Arc<str> = tokio::select! {
            msg = rx.recv() => match msg {
                Ok(f) => f,
                // A slow client missed frames: send a fresh snapshot instead.
                Err(broadcast::error::RecvError::Lagged(_)) => {
                    serde_json::to_string(&ctl.household()).map(|s| sse_frame("household", &s)).unwrap_or_else(|_| ": lag\n\n".into())
                }
                Err(broadcast::error::RecvError::Closed) => return None,
            },
            _ = ping.tick() => ": ping\n\n".into(),
        };
        Some((frame, (rx, ping, None, ctl)))
    })
    .map(|f: Arc<str>| Ok::<_, Infallible>(Frame::data(Bytes::copy_from_slice(f.as_bytes()))));
    let mut r = Response::new(StreamBody::new(stream).boxed_unsync());
    let h = r.headers_mut();
    h.insert(header::CONTENT_TYPE, HeaderValue::from_static("text/event-stream"));
    h.insert(header::CACHE_CONTROL, HeaderValue::from_static("no-cache, no-transform"));
    h.insert("x-accel-buffering", HeaderValue::from_static("no"));
    r
}

// ---------------------------------------------------------------------------- album art

/// Fetches plain-HTTP artwork so pages served over HTTPS (ingress) can show it and tint the
/// backdrop from it. Allowed: speakers of this household (`http://<ip>:1400/getaa?…`) and public
/// host names (radio logos are often plain HTTP). IP literals other than speakers, single-label
/// and `.local`-style names are refused, and only images are passed through.
async fn art(app: &Arc<App>, req: &Request<Incoming>) -> ApiResult {
    let q = query_map(req);
    let url = q.get("u").ok_or_else(|| bad_request("missing u"))?;
    let parsed = reqwest::Url::parse(url).map_err(|_| bad_request("invalid url"))?;
    let is_speaker = parsed.port_or_known_default() == Some(1400)
        && parsed.host_str().is_some_and(|h| app.ctl.household().players.iter().any(|p| p.ip == h));
    let public_name = parsed.domain().is_some_and(is_public_name);
    if parsed.scheme() != "http" || !(is_speaker || public_name) {
        return Err(ApiError(StatusCode::FORBIDDEN, "this artwork URL can't be proxied".into()));
    }
    let resp = app.http.get(parsed).send().await.map_err(|e| ApiError(StatusCode::BAD_GATEWAY, e.to_string()))?;
    if !resp.status().is_success() {
        return Err(ApiError(StatusCode::NOT_FOUND, format!("artwork host answered {}", resp.status())));
    }
    let ctype = resp
        .headers()
        .get(reqwest::header::CONTENT_TYPE)
        .and_then(|v| v.to_str().ok())
        .map(str::to_string)
        .unwrap_or_else(|| "image/jpeg".into());
    if !ctype.starts_with("image/") && !is_speaker {
        return Err(ApiError(StatusCode::UNSUPPORTED_MEDIA_TYPE, "not an image".into()));
    }
    if resp.content_length().is_some_and(|n| n > MAX_ART_BYTES) {
        return Err(ApiError(StatusCode::PAYLOAD_TOO_LARGE, "image too large".into()));
    }
    let bytes = resp.bytes().await.map_err(|e| ApiError(StatusCode::BAD_GATEWAY, e.to_string()))?;
    if bytes.len() as u64 > MAX_ART_BYTES {
        return Err(ApiError(StatusCode::PAYLOAD_TOO_LARGE, "image too large".into()));
    }
    let ctype = if ctype.starts_with("image/") { ctype } else { "image/jpeg".into() };
    let mut r = Response::new(full(bytes));
    r.headers_mut().insert(header::CONTENT_TYPE, HeaderValue::from_str(&ctype).unwrap_or(HeaderValue::from_static("image/jpeg")));
    r.headers_mut().insert(header::CACHE_CONTROL, HeaderValue::from_static("private, max-age=86400"));
    Ok(r)
}

const MAX_ART_BYTES: u64 = 8 << 20;

fn is_public_name(host: &str) -> bool {
    let h = host.trim_end_matches('.').to_ascii_lowercase();
    h.contains('.')
        && !["localhost", ".local", ".lan", ".home", ".internal", ".home.arpa", ".localdomain"]
            .iter()
            .any(|s| h == s.trim_start_matches('.') || h.ends_with(s))
}

// ---------------------------------------------------------------------------- static files

async fn serve_static(app: &Arc<App>, path: &str) -> Resp {
    let Some(dir) = &app.web_dir else {
        return html_resp(StatusCode::SERVICE_UNAVAILABLE, NO_WEB_PAGE.into());
    };
    let rel = path.trim_start_matches('/');
    if rel.split('/').any(|s| s == ".." || s.starts_with('.')) {
        return error(StatusCode::BAD_REQUEST, "invalid path");
    }
    let mut file = if rel.is_empty() { dir.join("index.html") } else { dir.join(rel) };
    if file.is_dir() {
        file = file.join("index.html");
    }
    // Single-page app: unknown paths get the app itself.
    if !file.is_file() {
        file = dir.join("index.html");
    }
    match std::fs::read(&file) {
        Ok(bytes) => {
            let mut r = Response::new(full(bytes));
            r.headers_mut().insert(header::CONTENT_TYPE, HeaderValue::from_static(content_type(&file)));
            let cache = if file.extension().is_some_and(|e| e == "html") { "no-cache" } else { "public, max-age=3600" };
            r.headers_mut().insert(header::CACHE_CONTROL, HeaderValue::from_static(cache));
            r
        }
        Err(_) => error(StatusCode::NOT_FOUND, "not found"),
    }
}

fn html_resp(status: StatusCode, body: String) -> Resp {
    let mut r = Response::new(full(body));
    *r.status_mut() = status;
    r.headers_mut().insert(header::CONTENT_TYPE, HeaderValue::from_static("text/html; charset=utf-8"));
    r
}

const NO_WEB_PAGE: &str = "<!doctype html><meta charset=utf-8><title>Sonora</title><body style=\"font:16px system-ui;background:#111;color:#eee;padding:40px\">\
<h1>Sonora server is running</h1><p>The web UI bundle was not found. Build it with <code>npm run build</code> in \
<code>homeassistant/web</code> or set <code>SONORA_WEB_DIR</code>.</p><p>API: <a style=color:#8af href=api/household>api/household</a></p>";

fn content_type(p: &Path) -> &'static str {
    match p.extension().and_then(|e| e.to_str()).unwrap_or("") {
        "html" => "text/html; charset=utf-8",
        "js" | "mjs" => "text/javascript; charset=utf-8",
        "css" => "text/css; charset=utf-8",
        "json" | "map" => "application/json",
        "svg" => "image/svg+xml",
        "png" => "image/png",
        "jpg" | "jpeg" => "image/jpeg",
        "webp" => "image/webp",
        "ico" => "image/x-icon",
        "woff2" => "font/woff2",
        "webmanifest" => "application/manifest+json",
        _ => "application/octet-stream",
    }
}

// ---------------------------------------------------------------------------- startup

fn data_dir() -> PathBuf {
    if let Ok(d) = std::env::var("SONORA_DATA_DIR") {
        return PathBuf::from(d);
    }
    let addon = Path::new("/data");
    if addon.is_dir() && std::fs::metadata(addon).map(|m| !m.permissions().readonly()).unwrap_or(false) {
        return addon.join("sonora");
    }
    std::env::temp_dir().join("sonora-server")
}

fn web_dir() -> Option<PathBuf> {
    let mut candidates: Vec<PathBuf> = Vec::new();
    if let Ok(d) = std::env::var("SONORA_WEB_DIR") {
        candidates.push(d.into());
    }
    candidates.push("/app/web".into());
    if let Some(exe_dir) = std::env::current_exe().ok().and_then(|p| p.parent().map(Path::to_path_buf)) {
        candidates.push(exe_dir.join("web"));
    }
    candidates.push("web".into());
    candidates.push("homeassistant/web/dist".into());
    candidates.push("../homeassistant/web/dist".into());
    candidates.into_iter().find(|d| d.join("index.html").is_file())
}

fn allowed_peer(ingress_only: bool, peer: &SocketAddr) -> bool {
    if !ingress_only {
        return true;
    }
    match peer.ip() {
        IpAddr::V4(v4) => v4.octets() == INGRESS_PROXY || v4.is_loopback(),
        IpAddr::V6(v6) => v6.is_loopback() || v6.to_ipv4_mapped().is_some_and(|v4| v4.octets() == INGRESS_PROXY || v4.is_loopback()),
    }
}

#[tokio::main(flavor = "multi_thread", worker_threads = 2)]
async fn main() {
    tracing_subscriber::fmt()
        .with_env_filter(std::env::var("RUST_LOG").unwrap_or_else(|_| "info".into()))
        .init();

    let port: u16 = std::env::var("SONORA_PORT").ok().and_then(|p| p.parse().ok()).unwrap_or(8099);
    let bind: IpAddr = std::env::var("SONORA_BIND").ok().and_then(|b| b.parse().ok()).unwrap_or(IpAddr::from([0, 0, 0, 0]));
    let ingress_only = std::env::var("SONORA_INGRESS_ONLY").is_ok_and(|v| v == "1" || v.eq_ignore_ascii_case("true"));
    let data_dir = data_dir();
    let _ = std::fs::create_dir_all(&data_dir);
    let web_dir = web_dir();

    let ctl = SonosController::new(Some(data_dir.to_string_lossy().into_owned()));
    let (events, _) = broadcast::channel(256);
    let app = Arc::new(App {
        ctl: ctl.clone(),
        events,
        data_dir: data_dir.clone(),
        web_dir: web_dir.clone(),
        read_only: std::env::var("SONORA_READ_ONLY").is_ok_and(|v| v == "1" || v.eq_ignore_ascii_case("true")),
        creds: Mutex::new(HashMap::new()),
        http: reqwest::Client::builder().timeout(Duration::from_secs(8)).build().expect("http client"),
    });
    let creds = app.load_creds();
    if !creds.is_empty() {
        ctl.set_service_credentials(creds);
    }
    ctl.start(Arc::new(Listener { app: Arc::downgrade(&app) }));

    let addr = SocketAddr::new(bind, port);
    let listener = match TcpListener::bind(addr).await {
        Ok(l) => l,
        Err(e) => {
            tracing::error!("cannot listen on {addr}: {e}");
            std::process::exit(1);
        }
    };
    tracing::info!(
        "Sonora server on http://{addr} (data: {}, web: {}, ingress-only: {ingress_only}, read-only: {})",
        data_dir.display(),
        web_dir.as_ref().map(|d| d.display().to_string()).unwrap_or_else(|| "not found".into()),
        app.read_only
    );

    let shutdown = async {
        let ctrl_c = tokio::signal::ctrl_c();
        #[cfg(unix)]
        {
            let mut term = tokio::signal::unix::signal(tokio::signal::unix::SignalKind::terminate()).expect("signal handler");
            tokio::select! { _ = ctrl_c => {}, _ = term.recv() => {} }
        }
        #[cfg(not(unix))]
        let _ = ctrl_c.await;
    };
    tokio::pin!(shutdown);

    loop {
        tokio::select! {
            _ = &mut shutdown => break,
            accepted = listener.accept() => {
                let Ok((stream, peer)) = accepted else { continue };
                if !allowed_peer(ingress_only, &peer) {
                    tracing::debug!("rejected connection from {peer}");
                    continue;
                }
                let app = app.clone();
                tokio::spawn(async move {
                    let svc = service_fn(move |req| handle(app.clone(), req));
                    let _ = http1::Builder::new().serve_connection(TokioIo::new(stream), svc).await;
                });
            }
        }
    }
    tracing::info!("shutting down");
    // Cancels speaker event subscriptions; blocks for at most ~1 s.
    tokio::task::spawn_blocking(move || ctl.shutdown()).await.ok();
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn decodes_query_values() {
        assert_eq!(percent_decode("a%20b+c").as_deref(), Some("a b c"));
        assert_eq!(percent_decode("%3A%2F%2F").as_deref(), Some("://"));
        assert_eq!(percent_decode("bad%2"), Some("bad%2".into()));
    }

    #[test]
    fn public_art_hosts_only() {
        assert!(is_public_name("cdn.example.com"));
        assert!(!is_public_name("localhost"));
        assert!(!is_public_name("nas.local"));
        assert!(!is_public_name("router.lan"));
        assert!(!is_public_name("printer"));
    }

    #[test]
    fn json_shapes_match_the_web_ui() {
        // EqSetting is externally tagged with camelCase variants: {"nightMode": true}.
        let s: EqSetting = serde_json::from_str(r#"{"nightMode":true}"#).unwrap();
        assert_eq!(s, EqSetting::NightMode(true));
        assert_eq!(serde_json::to_string(&EqSetting::Bass(-3)).unwrap(), r#"{"bass":-3}"#);
        let a: QueueAction = serde_json::from_str(r#""playNext""#).unwrap();
        assert_eq!(a, QueueAction::PlayNext);
        let b: PlayItem = serde_json::from_str(r#"{"itemId":"FV:2/7"}"#).unwrap();
        assert_eq!(b.action, QueueAction::ReplaceQueue);
        let h = Household { status: ConnectionStatus::Connected, offline: vec![], live_events: true, groups: vec![], players: vec![] };
        assert_eq!(
            serde_json::to_string(&h).unwrap(),
            r#"{"status":"connected","offline":[],"liveEvents":true,"groups":[],"players":[]}"#
        );
    }

    #[test]
    fn ingress_only_accepts_the_proxy() {
        let peer = |s: &str| s.parse::<SocketAddr>().unwrap();
        assert!(allowed_peer(true, &peer("172.30.32.2:5000")));
        assert!(allowed_peer(true, &peer("127.0.0.1:5000")));
        assert!(!allowed_peer(true, &peer("192.168.1.20:5000")));
        assert!(allowed_peer(false, &peer("192.168.1.20:5000")));
    }
}
