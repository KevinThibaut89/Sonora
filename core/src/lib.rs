//! Sonora core: local-network Sonos control, exposed to Swift through UniFFI.

uniffi::setup_scaffolding!();

pub mod alarms;
pub mod didl;
pub mod discovery;
mod engine;
pub mod error;
pub mod events_parse;
pub mod models;
pub mod smapi;
pub mod soap;
pub mod topology;
pub mod xml;

use std::future::Future;
use std::sync::Arc;

pub use engine::EqSetting;
use engine::{Engine, RT};
pub use error::SonosError;
pub use models::*;
pub use smapi::{AuthKind, LinkRequest, MediaItem, MediaKind, SearchCategory, ServiceCredentials};

/// Implemented in Swift. Called from a background thread; hop to the main actor there.
#[uniffi::export(with_foreign)]
pub trait HouseholdListener: Send + Sync {
    fn household_changed(&self, household: Household);
    fn queue_changed(&self, group_id: String);
    fn library_changed(&self);
    /// A music service refreshed its token; persist the new credentials.
    fn credentials_changed(&self, credentials: ServiceCredentials);
    /// A music service rejected the sign-in; forget it and offer to reconnect.
    fn credentials_revoked(&self, service_id: u32);
}

/// Runs a future on the core's runtime and awaits it from any executor (Swift's included).
async fn on_core<T, F>(f: F) -> Result<T, SonosError>
where
    T: Send + 'static,
    F: Future<Output = Result<T, SonosError>> + Send + 'static,
{
    RT.spawn(f).await.map_err(|e| SonosError::Unsupported(format!("internal error: {e}")))?
}

#[derive(uniffi::Object)]
pub struct SonosController {
    engine: Arc<Engine>,
}

macro_rules! forward {
    ($( $(#[$m:meta])* fn $name:ident ( $($arg:ident : $ty:ty),* ) -> $ret:ty => |$e:ident| $body:expr; )*) => {
        #[uniffi::export]
        impl SonosController {
            $(
                $(#[$m])*
                pub async fn $name(&self, $($arg: $ty),*) -> Result<$ret, SonosError> {
                    let $e = self.engine.clone();
                    on_core(async move { $body.await }).await
                }
            )*
        }
    };
}

#[uniffi::export]
impl SonosController {
    /// `cache_dir` stores known speaker addresses for instant startup.
    #[uniffi::constructor]
    pub fn new(cache_dir: Option<String>) -> Arc<Self> {
        Arc::new(SonosController { engine: Engine::new(cache_dir) })
    }

    /// Starts discovery and live updates. Safe to call again to replace the listener.
    pub fn start(&self, listener: Arc<dyn HouseholdListener>) {
        self.engine.start(listener);
    }

    /// The current state, without waiting for the network.
    pub fn household(&self) -> Household {
        self.engine.household()
    }

    /// Re-discovers speakers and renews subscriptions (call after wake or a network change).
    pub fn reconnect(&self) {
        let e = self.engine.clone();
        RT.spawn(async move { e.reconnect().await });
    }

    /// Cancels event subscriptions; call when the app quits. Blocks for at most ~1 s.
    pub fn shutdown(&self) {
        let e = self.engine.clone();
        let _ = std::thread::spawn(move || RT.block_on(async move { e.shutdown().await })).join();
    }

    /// Sets a group's volume (0–100). Rapid calls are coalesced; only the latest is sent.
    pub fn set_group_volume(&self, group_id: String, volume: u16) -> Result<(), SonosError> {
        self.engine.set_group_volume(&group_id, volume)
    }

    /// Changes a group's volume by `delta` and returns the new volume.
    pub fn adjust_group_volume(&self, group_id: String, delta: i16) -> Result<u16, SonosError> {
        self.engine.adjust_group_volume(&group_id, delta)
    }

    /// Hands stored music-service sign-ins (from the Keychain) to the core.
    pub fn set_service_credentials(&self, credentials: Vec<ServiceCredentials>) {
        self.engine.set_credentials(credentials);
    }

    /// Disconnects a service on every device: removes the sign-in shared through the speakers.
    pub fn forget_service(&self, service_id: u32) {
        let e = self.engine.clone();
        RT.spawn(async move { e.forget_service(service_id).await });
    }

    /// Sets one speaker's volume (0–100), coalesced like `set_group_volume`.
    pub fn set_player_volume(&self, player_id: String, volume: u16) -> Result<(), SonosError> {
        self.engine.set_player_volume(&player_id, volume)
    }
}

forward! {
    fn play(group_id: String) -> () => |e| e.play(&group_id);
    fn pause(group_id: String) -> () => |e| e.pause(&group_id);
    fn toggle_play_pause(group_id: String) -> () => |e| e.toggle(&group_id);
    fn next(group_id: String) -> () => |e| e.next(&group_id);
    fn previous(group_id: String) -> () => |e| e.previous(&group_id);
    fn seek(group_id: String, seconds: u32) -> () => |e| e.seek(&group_id, seconds);
    fn set_play_mode(group_id: String, shuffle: bool, repeat: RepeatMode) -> () => |e| e.set_play_mode(&group_id, shuffle, repeat);
    fn set_crossfade(group_id: String, enabled: bool) -> () => |e| e.set_crossfade(&group_id, enabled);
    /// 0 cancels the timer.
    fn set_sleep_timer(group_id: String, minutes: u32) -> () => |e| e.set_sleep_timer(&group_id, minutes);
    fn set_group_mute(group_id: String, muted: bool) -> () => |e| e.set_group_mute(&group_id, muted);
    fn set_player_mute(player_id: String, muted: bool) -> () => |e| e.set_player_mute(&player_id, muted);
    fn set_eq(player_id: String, setting: EqSetting) -> () => |e| e.set_eq(&player_id, setting);
    fn join(player_id: String, group_id: String) -> () => |e| e.join(&player_id, &group_id);
    fn leave(player_id: String) -> () => |e| e.leave(&player_id);
    /// Makes the group contain exactly `member_ids` (its coordinator always stays).
    fn set_group_members(group_id: String, member_ids: Vec<String>) -> () => |e| e.set_group_members(&group_id, member_ids);
    fn favorites() -> Vec<LibraryItem> => |e| e.favorites();
    fn playlists() -> Vec<LibraryItem> => |e| e.playlists();
    /// Plays a Sonos Favorite or playlist; radio and inputs ignore `action` and start immediately.
    fn play_item(group_id: String, item_id: String, action: QueueAction) -> () => |e| e.play_item(&group_id, &item_id, action);
    fn queue(group_id: String) -> Vec<QueueItem> => |e| e.queue(&group_id);
    fn play_queue_position(group_id: String, position: u32) -> () => |e| e.play_queue_position(&group_id, position);
    fn remove_queue_position(group_id: String, position: u32) -> () => |e| e.remove_queue_position(&group_id, position);
    fn move_queue_item(group_id: String, from: u32, to: u32) -> () => |e| e.move_queue_item(&group_id, from, to);
    fn clear_queue(group_id: String) -> () => |e| e.clear_queue(&group_id);
    fn play_line_in(group_id: String, source_player_id: String) -> () => |e| e.play_line_in(&group_id, &source_player_id);
    fn play_tv(player_id: String) -> () => |e| e.play_tv(&player_id);
    /// Music services with an account in this household (Spotify, TIDAL, …).
    fn music_services() -> Vec<MusicService> => |e| e.music_services();
    /// Starts signing in to a service; open `url` in the browser, then call `poll_link`.
    fn begin_link(service_id: u32) -> LinkRequest => |e| e.begin_link(service_id);
    /// `None` until the user has finished signing in.
    fn poll_link(request: LinkRequest) -> Option<ServiceCredentials> => |e| e.poll_link(request);
    /// The search scopes a service offers, in display order.
    fn search_categories(service_id: u32) -> Vec<SearchCategory> => |e| e.search_categories(service_id);
    fn search(service_id: u32, category_id: String, term: String, count: u32) -> Vec<MediaItem> => |e| e.search(service_id, &category_id, &term, count);
    fn browse_media(service_id: u32, id: String) -> Vec<MediaItem> => |e| e.browse_media(service_id, &id);
    fn play_media(group_id: String, item: MediaItem, action: QueueAction) -> () => |e| e.play_media(&group_id, item, action);
    /// Adds a service item (from search or browsing) to Sonos Favorites.
    fn add_favorite(item: MediaItem) -> () => |e| e.add_favorite(item);
    fn remove_favorite(favorite_id: String) -> () => |e| e.remove_favorite(&favorite_id);
    /// Creates an empty Sonos playlist.
    fn create_playlist(title: String) -> LibraryItem => |e| e.create_playlist(&title);
    /// Saves a group's queue as a new Sonos playlist.
    fn save_queue(group_id: String, title: String) -> LibraryItem => |e| e.save_queue(&group_id, &title);
    fn add_media_to_playlist(playlist_id: String, item: MediaItem) -> () => |e| e.add_media_to_playlist(&playlist_id, item);
    /// Appends a Sonos Favorite or playlist to a Sonos playlist.
    fn add_library_item_to_playlist(playlist_id: String, item_id: String) -> () => |e| e.add_library_item_to_playlist(&playlist_id, &item_id);
    fn playlist_tracks(playlist_id: String) -> Vec<QueueItem> => |e| e.playlist_tracks(&playlist_id);
    /// 1-based positions.
    fn remove_from_playlist(playlist_id: String, positions: Vec<u32>) -> () => |e| e.remove_from_playlist(&playlist_id, positions);
    fn move_in_playlist(playlist_id: String, from: u32, to: u32) -> () => |e| e.move_in_playlist(&playlist_id, from, to);
    fn rename_playlist(playlist_id: String, title: String) -> () => |e| e.rename_playlist(&playlist_id, &title);
    fn delete_playlist(playlist_id: String) -> () => |e| e.delete_playlist(&playlist_id);
    /// The user's own playlists on a service that accept new tracks (TIDAL, …).
    fn service_playlists(service_id: u32) -> Vec<MediaItem> => |e| e.service_playlists(service_id);
    fn create_service_playlist(service_id: u32, title: String) -> MediaItem => |e| e.create_service_playlist(service_id, &title);
    fn add_to_service_playlist(playlist: MediaItem, item: MediaItem) -> () => |e| e.add_to_service_playlist(playlist, item);
    fn rename_service_playlist(playlist: MediaItem, title: String) -> () => |e| e.rename_service_playlist(playlist, &title);
    fn delete_service_playlist(playlist: MediaItem) -> () => |e| e.delete_service_playlist(playlist);
    fn alarms() -> Vec<Alarm> => |e| e.alarms();
    /// Creates (empty id) or updates an alarm. `favorite_id` sets what plays; `None` keeps the current sound.
    fn save_alarm(alarm: Alarm, favorite_id: Option<String>) -> Vec<Alarm> => |e| e.save_alarm(alarm, favorite_id);
    fn delete_alarm(alarm_id: String) -> Vec<Alarm> => |e| e.delete_alarm(&alarm_id);
}
