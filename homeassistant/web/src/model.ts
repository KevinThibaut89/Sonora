// JSON shapes of the Rust core's public model (`core/src/models.rs`, serde camelCase).
// Every SonosSource speaks these types, so the UI is written once.

export type PlaybackState = 'playing' | 'paused' | 'stopped' | 'transitioning';
export type RepeatMode = 'off' | 'all' | 'one';
export type SourceKind = 'nothing' | 'queue' | 'radio' | 'lineIn' | 'tv' | 'stream';
export type ConnectionStatus = 'searching' | 'connected' | 'unreachable';
export type QueueAction = 'playNow' | 'playNext' | 'addToEnd' | 'replaceQueue';

export interface Track {
  title: string;
  artist?: string | null;
  album?: string | null;
  artUrl?: string | null;
  durationSecs: number;
  uri: string;
  /** Radio station or stream name when known. */
  station?: string | null;
}

export interface RoomGroup {
  id: string;
  coordinatorId: string;
  name: string;
  memberIds: string[];
  playback: PlaybackState;
  track?: Track | null;
  nextTrack?: Track | null;
  /** Elapsed seconds measured at `positionTimestampMs` (Unix ms). Interpolate while playing. */
  positionSecs: number;
  positionTimestampMs: number;
  /** 1-based index into the queue, 0 when not playing from the queue. */
  queuePosition: number;
  queueLength: number;
  source: SourceKind;
  shuffle: boolean;
  repeat: RepeatMode;
  crossfade: boolean;
  volume: number;
  muted: boolean;
  canSeek: boolean;
  canSkip: boolean;
  sleepTimerRemainingSecs?: number | null;
  /** The playlist / album the current queue track was added from, when known. */
  playingFrom?: PlayingFrom | null;
}

export interface PlayingFrom {
  title: string;
  /** "Playlist", "Sonos Playlist", "Album" or "Artist". */
  kind: string;
}

export interface Player {
  id: string;
  name: string;
  ip: string;
  model: string;
  icon: string;
  groupId: string;
  isCoordinator: boolean;
  hasTvInput: boolean;
  hasLineIn: boolean;
  volume: number;
  muted: boolean;
  bass: number;
  treble: number;
  loudness: boolean;
  nightMode?: boolean | null;
  speechEnhancement?: boolean | null;
  /** Sources that can't read a setting leave it undefined; the UI then hides that control. */
  hasBass?: boolean;
  hasTreble?: boolean;
  hasLoudness?: boolean;
}

export interface OfflinePlayer {
  id: string;
  name: string;
  model: string;
}

export interface Household {
  status: ConnectionStatus;
  offline: OfflinePlayer[];
  liveEvents: boolean;
  groups: RoomGroup[];
  players: Player[];
}

export interface LibraryItem {
  id: string;
  kind: 'favorite' | 'playlist';
  title: string;
  subtitle?: string | null;
  artUrl?: string | null;
  /** Radio-style favorites start immediately instead of filling the queue. */
  isStream: boolean;
  /** Optional hint for the Home screen section (sources that know better than the heuristics). */
  section?: 'music' | 'radio' | 'input';
  /** The music service it comes from; absent for inputs and Sonos playlists. */
  serviceId?: number | null;
}

export interface QueueItem {
  /** 1-based position in the queue. */
  position: number;
  title: string;
  artist?: string | null;
  album?: string | null;
  artUrl?: string | null;
  durationSecs: number;
}

/** A Sonos alarm. Days use 0 = Sunday … 6 = Saturday. */
export interface Alarm {
  id: string;
  hour: number;
  minute: number;
  days: number[];
  once: boolean;
  enabled: boolean;
  roomId: string;
  volume: number;
  includeGroupedRooms: boolean;
  shuffle: boolean;
  durationMins: number;
  sourceTitle: string;
  programUri: string;
  programMetadata: string;
}

export type EqSetting =
  | { bass: number }
  | { treble: number }
  | { loudness: boolean }
  | { nightMode: boolean }
  | { speechEnhancement: boolean };

export interface MusicService {
  id: number;
  name: string;
  linked: boolean;
  needsSignIn: boolean;
}

export interface SearchCategory {
  id: string;
  title: string;
}

export type MediaKind = 'track' | 'album' | 'artist' | 'playlist' | 'station' | 'folder';

export interface MediaItem {
  serviceId: number;
  id: string;
  kind: MediaKind;
  title: string;
  subtitle?: string | null;
  album?: string | null;
  artUrl?: string | null;
  durationSecs: number;
  canPlay: boolean;
  canBrowse: boolean;
  mimeType?: string | null;
  itemType: string;
  /** A playlist the user owns on the service: it accepts new tracks and can be renamed or deleted. */
  editable?: boolean;
}

export interface LinkRequest {
  serviceId: number;
  url: string;
  code: string;
  showCode: boolean;
  linkDeviceId?: string | null;
  deviceId: string;
  householdId: string;
}

export const emptyHousehold = (): Household => ({
  status: 'searching',
  offline: [],
  liveEvents: false,
  groups: [],
  players: [],
});

// ---------------------------------------------------------------- derived helpers

export const isPlaying = (g: RoomGroup) => g.playback === 'playing' || g.playback === 'transitioning';

/** A live stream without a timeline. */
export const isLive = (g: RoomGroup) =>
  g.source === 'radio' || g.source === 'lineIn' || g.source === 'tv' || (g.track?.durationSecs ?? 0) === 0;

export function groupSubtitle(g: RoomGroup): string {
  const t = g.track;
  if (!t) return 'Nothing playing';
  if (g.source === 'tv') return 'TV';
  if (g.source === 'lineIn') return 'Line-In';
  const parts: string[] = [];
  for (const p of [t.title, t.artist ?? t.station]) if (p && !parts.includes(p)) parts.push(p);
  return parts.join(' · ');
}

/** Elapsed playback time, interpolated between updates from the speakers. */
export function elapsed(g: RoomGroup, now = Date.now()): number {
  let e = g.positionSecs;
  if (g.playback === 'playing') e += Math.max(0, (now - g.positionTimestampMs) / 1000);
  const d = g.track?.durationSecs ?? 0;
  if (d > 0) e = Math.min(e, d);
  return e;
}

export function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const s = Math.floor(seconds);
  const pad = (n: number) => String(n).padStart(2, '0');
  return s >= 3600 ? `${Math.floor(s / 3600)}:${pad(Math.floor(s / 60) % 60)}:${pad(s % 60)}` : `${Math.floor(s / 60)}:${pad(s % 60)}`;
}

const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
export const DAY_SYMBOLS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
export const DAY_FULL = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export function alarmDays(a: Pick<Alarm, 'once' | 'days'>): string {
  if (a.once) return 'Once';
  const d = new Set(a.days);
  if (d.size === 7) return 'Every day';
  if (d.size === 5 && [1, 2, 3, 4, 5].every((x) => d.has(x))) return 'Weekdays';
  if (d.size === 2 && d.has(0) && d.has(6)) return 'Weekends';
  return [...d].sort().map((i) => DAY_NAMES[i]).join(' ');
}

export const pad2 = (n: number) => String(n).padStart(2, '0');
