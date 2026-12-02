//! Value types shared with Swift. Snapshots are immutable and cheap to rebuild.

#[derive(Debug, Clone, Copy, PartialEq, Eq, uniffi::Enum)]
#[cfg_attr(feature = "serde", derive(serde::Serialize, serde::Deserialize), serde(rename_all = "camelCase"))]
pub enum PlaybackState {
    Playing,
    Paused,
    Stopped,
    Transitioning,
}

impl PlaybackState {
    pub fn from_upnp(s: &str) -> Self {
        match s {
            "PLAYING" => PlaybackState::Playing,
            "PAUSED_PLAYBACK" => PlaybackState::Paused,
            "TRANSITIONING" => PlaybackState::Transitioning,
            _ => PlaybackState::Stopped,
        }
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, uniffi::Enum)]
#[cfg_attr(feature = "serde", derive(serde::Serialize, serde::Deserialize), serde(rename_all = "camelCase"))]
pub enum RepeatMode {
    Off,
    All,
    One,
}

/// Decodes a Sonos play mode into (shuffle, repeat).
pub fn decode_play_mode(mode: &str) -> (bool, RepeatMode) {
    match mode {
        "REPEAT_ALL" => (false, RepeatMode::All),
        "REPEAT_ONE" => (false, RepeatMode::One),
        "SHUFFLE_NOREPEAT" => (true, RepeatMode::Off),
        "SHUFFLE" => (true, RepeatMode::All),
        "SHUFFLE_REPEAT_ONE" => (true, RepeatMode::One),
        _ => (false, RepeatMode::Off),
    }
}

pub fn encode_play_mode(shuffle: bool, repeat: RepeatMode) -> &'static str {
    match (shuffle, repeat) {
        (false, RepeatMode::Off) => "NORMAL",
        (false, RepeatMode::All) => "REPEAT_ALL",
        (false, RepeatMode::One) => "REPEAT_ONE",
        (true, RepeatMode::Off) => "SHUFFLE_NOREPEAT",
        (true, RepeatMode::All) => "SHUFFLE",
        (true, RepeatMode::One) => "SHUFFLE_REPEAT_ONE",
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, uniffi::Enum)]
#[cfg_attr(feature = "serde", derive(serde::Serialize, serde::Deserialize), serde(rename_all = "camelCase"))]
pub enum SourceKind {
    Nothing,
    Queue,
    Radio,
    LineIn,
    Tv,
    /// AirPlay, Spotify Connect and other "virtual line-in" streams.
    Stream,
}

impl SourceKind {
    pub fn from_uri(uri: &str) -> Self {
        if uri.is_empty() {
            SourceKind::Nothing
        } else if uri.starts_with("x-rincon-queue:") {
            SourceKind::Queue
        } else if uri.starts_with("x-sonos-htastream:") {
            SourceKind::Tv
        } else if uri.starts_with("x-rincon-stream:") {
            SourceKind::LineIn
        } else if uri.starts_with("x-sonos-vli:") || uri.starts_with("x-sonos-vanished:") || uri.starts_with("airplay:") {
            SourceKind::Stream
        } else if is_radio_uri(uri) {
            SourceKind::Radio
        } else {
            SourceKind::Stream
        }
    }
}

/// Items that start playing directly instead of being added to the queue.
pub fn plays_directly(uri: &str) -> bool {
    is_radio_uri(uri) || uri.starts_with("x-rincon-stream:") || uri.starts_with("x-sonos-htastream:")
}

pub fn is_radio_uri(uri: &str) -> bool {
    [
        "x-sonosapi-stream:",
        "x-sonosapi-radio:",
        "x-rincon-mp3radio:",
        "x-sonosapi-hls:",
        "x-sonosapi-hls-static:",
        "hls-radio:",
        "aac:",
    ]
    .iter()
    .any(|p| uri.starts_with(p))
}

#[derive(Debug, Clone, PartialEq, uniffi::Record)]
#[cfg_attr(feature = "serde", derive(serde::Serialize, serde::Deserialize), serde(rename_all = "camelCase"))]
pub struct Track {
    pub title: String,
    pub artist: Option<String>,
    pub album: Option<String>,
    pub art_url: Option<String>,
    pub duration_secs: u32,
    pub uri: String,
    /// Radio station or stream name when known.
    pub station: Option<String>,
}

#[derive(Debug, Clone, PartialEq, uniffi::Record)]
#[cfg_attr(feature = "serde", derive(serde::Serialize, serde::Deserialize), serde(rename_all = "camelCase"))]
pub struct RoomGroup {
    pub id: String,
    pub coordinator_id: String,
    pub name: String,
    pub member_ids: Vec<String>,
    pub playback: PlaybackState,
    pub track: Option<Track>,
    pub next_track: Option<Track>,
    /// Elapsed seconds measured at `position_timestamp_ms` (Unix ms). Interpolate while playing.
    pub position_secs: f64,
    pub position_timestamp_ms: i64,
    /// 1-based index into the queue, 0 when not playing from the queue.
    pub queue_position: u32,
    pub queue_length: u32,
    pub source: SourceKind,
    pub shuffle: bool,
    pub repeat: RepeatMode,
    pub crossfade: bool,
    pub volume: u16,
    pub muted: bool,
    pub can_seek: bool,
    pub can_skip: bool,
    pub sleep_timer_remaining_secs: Option<u32>,
    /// The playlist / album the current queue track was started from, when known.
    pub playing_from: Option<PlayingFrom>,
}

/// What the queue is playing from ("Playlist · Friday Night Mix").
#[derive(Debug, Clone, PartialEq, uniffi::Record)]
#[cfg_attr(feature = "serde", derive(serde::Serialize, serde::Deserialize), serde(rename_all = "camelCase"))]
pub struct PlayingFrom {
    pub title: String,
    /// "Playlist", "Album", "Artist" or "Sonos Playlist".
    pub kind: String,
}

#[derive(Debug, Clone, PartialEq, uniffi::Record)]
#[cfg_attr(feature = "serde", derive(serde::Serialize, serde::Deserialize), serde(rename_all = "camelCase"))]
pub struct Player {
    pub id: String,
    pub name: String,
    pub ip: String,
    pub model: String,
    pub icon: String,
    pub group_id: String,
    pub is_coordinator: bool,
    pub has_tv_input: bool,
    pub has_line_in: bool,
    pub volume: u16,
    pub muted: bool,
    pub bass: i16,
    pub treble: i16,
    pub loudness: bool,
    pub night_mode: Option<bool>,
    pub speech_enhancement: Option<bool>,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, uniffi::Enum)]
#[cfg_attr(feature = "serde", derive(serde::Serialize, serde::Deserialize), serde(rename_all = "camelCase"))]
pub enum ConnectionStatus {
    Searching,
    Connected,
    Unreachable,
}

#[derive(Debug, Clone, PartialEq, uniffi::Record)]
#[cfg_attr(feature = "serde", derive(serde::Serialize, serde::Deserialize), serde(rename_all = "camelCase"))]
pub struct OfflinePlayer {
    pub id: String,
    pub name: String,
    pub model: String,
}

#[derive(Debug, Clone, PartialEq, uniffi::Record)]
#[cfg_attr(feature = "serde", derive(serde::Serialize, serde::Deserialize), serde(rename_all = "camelCase"))]
pub struct MusicService {
    pub id: u32,
    pub name: String,
    /// Ready to search: signed in, or a service that needs no sign-in (radio directories).
    pub linked: bool,
    pub needs_sign_in: bool,
}

/// A Sonos alarm. Days use 0 = Sunday … 6 = Saturday.
#[derive(Debug, Clone, PartialEq, uniffi::Record)]
#[cfg_attr(feature = "serde", derive(serde::Serialize, serde::Deserialize), serde(rename_all = "camelCase"))]
pub struct Alarm {
    /// Empty for a new alarm.
    pub id: String,
    pub hour: u8,
    pub minute: u8,
    pub days: Vec<u8>,
    /// Rings once, then disables itself (`days` is ignored).
    pub once: bool,
    pub enabled: bool,
    pub room_id: String,
    pub volume: u16,
    pub include_grouped_rooms: bool,
    pub shuffle: bool,
    pub duration_mins: u32,
    /// What plays: "Sonos Chime" or a favorite's name.
    pub source_title: String,
    pub program_uri: String,
    pub program_metadata: String,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, uniffi::Enum)]
#[cfg_attr(feature = "serde", derive(serde::Serialize, serde::Deserialize), serde(rename_all = "camelCase"))]
pub enum QueueAction {
    /// Insert after the current song and start playing it; the rest of the queue stays.
    PlayNow,
    PlayNext,
    AddToEnd,
    /// Clear the queue, then play.
    ReplaceQueue,
}

#[derive(Debug, Clone, PartialEq, uniffi::Record)]
#[cfg_attr(feature = "serde", derive(serde::Serialize, serde::Deserialize), serde(rename_all = "camelCase"))]
pub struct Household {
    pub status: ConnectionStatus,
    /// Rooms the system knows but that don't respond (unplugged, off the network).
    pub offline: Vec<OfflinePlayer>,
    /// True when speakers push live events to us; false means we fell back to polling.
    pub live_events: bool,
    pub groups: Vec<RoomGroup>,
    pub players: Vec<Player>,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, uniffi::Enum)]
#[cfg_attr(feature = "serde", derive(serde::Serialize, serde::Deserialize), serde(rename_all = "camelCase"))]
pub enum ItemKind {
    Favorite,
    Playlist,
}

#[derive(Debug, Clone, PartialEq, uniffi::Record)]
#[cfg_attr(feature = "serde", derive(serde::Serialize, serde::Deserialize), serde(rename_all = "camelCase"))]
pub struct LibraryItem {
    pub id: String,
    pub kind: ItemKind,
    pub title: String,
    pub subtitle: Option<String>,
    pub art_url: Option<String>,
    /// True for radio-style favorites that start immediately instead of filling the queue.
    pub is_stream: bool,
    /// The music service it comes from (Spotify, TIDAL…); `None` for inputs and Sonos playlists.
    pub service_id: Option<u32>,
}

#[derive(Debug, Clone, PartialEq, uniffi::Record)]
#[cfg_attr(feature = "serde", derive(serde::Serialize, serde::Deserialize), serde(rename_all = "camelCase"))]
pub struct QueueItem {
    /// 1-based position in the queue.
    pub position: u32,
    pub title: String,
    pub artist: Option<String>,
    pub album: Option<String>,
    pub art_url: Option<String>,
    pub duration_secs: u32,
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn play_mode_roundtrip() {
        for s in [false, true] {
            for r in [RepeatMode::Off, RepeatMode::All, RepeatMode::One] {
                assert_eq!(decode_play_mode(encode_play_mode(s, r)), (s, r));
            }
        }
    }

    #[test]
    fn sources() {
        assert_eq!(SourceKind::from_uri("x-rincon-queue:RINCON_1#0"), SourceKind::Queue);
        assert_eq!(SourceKind::from_uri("x-sonosapi-stream:s1234?sid=254"), SourceKind::Radio);
        assert_eq!(SourceKind::from_uri("x-sonos-htastream:RINCON_1:spdif"), SourceKind::Tv);
        assert_eq!(SourceKind::from_uri("x-sonos-vli:RINCON_1:2,spotify:x"), SourceKind::Stream);
    }
}
