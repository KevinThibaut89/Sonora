import type {
  Alarm,
  EqSetting,
  Household,
  LibraryItem,
  LinkRequest,
  MediaItem,
  MusicService,
  QueueAction,
  QueueItem,
  RepeatMode,
  SearchCategory,
} from './model';

/**
 * What a backend can do. The UI hides (never disables silently) anything a source can't do,
 * so each control exists only where it works.
 */
export interface Capabilities {
  /** Music-service search and browsing (Spotify, TIDAL, radio directories …). */
  search: boolean;
  crossfade: boolean;
  /** Queue items carry artwork and durations. */
  queueDetails: boolean;
  /** Play Now / Play Next / Add to Queue for favorites and playlists. */
  queueActions: boolean;
  /** The remaining sleep-timer time is reported (`sleepTimerRemainingSecs`). */
  sleepTimerRemaining: boolean;
  alarms: boolean;
  alarmCreate: boolean;
  alarmDelete: boolean;
  /** Which alarm fields can be edited. Time and enabled are always editable. */
  alarmFields: { days: boolean; room: boolean; sound: boolean; duration: boolean; shuffle: boolean; volume: boolean; includeGroupedRooms: boolean };
  tv: boolean;
  lineIn: boolean;
  /** Sonos playlists (SQ:) can be listed. */
  playlists: boolean;
  /** Sonos Favorites can be added (from search results) and removed. */
  editFavorites: boolean;
  /** Sonos playlists can be created, filled, reordered, renamed and deleted. */
  editPlaylists: boolean;
  /** The user's own playlists on music services (TIDAL, …) can be listed and edited. */
  servicePlaylists: boolean;
  /**
   * Library pages (Playlists, Artists, Albums, Songs): each linked service's own collection,
   * browsed from its root (`browse(serviceId, 'root')`). Needs `search`.
   */
  library: boolean;
}

/** What to append to a Sonos playlist: a search result, or a favorite / Sonos playlist. */
export type PlaylistAddition = { item: MediaItem } | { itemId: string };

export type SourceEvent =
  | { type: 'household'; household: Household }
  | { type: 'queue'; groupId: string }
  | { type: 'library' }
  | { type: 'services' }
  | { type: 'alarms' }
  | { type: 'connection'; online: boolean };

/**
 * The household, live, plus every command. Group commands take the group's coordinator id;
 * player commands take a player id. Implemented by ServerSource (sonora-server) and
 * HassSource (Home Assistant's built-in Sonos integration).
 */
export interface SonosSource {
  readonly caps: Capabilities;
  readonly household: Household;
  /** Starts delivering events; returns an unsubscribe function. */
  subscribe(listener: (e: SourceEvent) => void): () => void;
  /** Rewrites an artwork URL so this page can load it (e.g. through a proxy); undefined hides it. */
  artUrl(url: string | null | undefined): string | undefined;

  play(groupId: string): Promise<void>;
  pause(groupId: string): Promise<void>;
  togglePlayPause(groupId: string): Promise<void>;
  next(groupId: string): Promise<void>;
  previous(groupId: string): Promise<void>;
  seek(groupId: string, seconds: number): Promise<void>;
  setPlayMode(groupId: string, shuffle: boolean, repeat: RepeatMode): Promise<void>;
  setCrossfade(groupId: string, enabled: boolean): Promise<void>;

  setGroupVolume(groupId: string, volume: number): Promise<void>;
  setGroupMute(groupId: string, muted: boolean): Promise<void>;
  setPlayerVolume(playerId: string, volume: number): Promise<void>;
  setPlayerMute(playerId: string, muted: boolean): Promise<void>;
  setEq(playerId: string, setting: EqSetting): Promise<void>;

  join(playerId: string, groupId: string): Promise<void>;
  leave(playerId: string): Promise<void>;
  /** Makes the group contain exactly `memberIds` (its coordinator always stays). */
  setGroupMembers(groupId: string, memberIds: string[]): Promise<void>;

  favorites(): Promise<LibraryItem[]>;
  playlists(): Promise<LibraryItem[]>;
  playItem(groupId: string, item: LibraryItem, action: QueueAction): Promise<void>;

  queue(groupId: string): Promise<QueueItem[]>;
  playQueuePosition(groupId: string, position: number): Promise<void>;
  removeQueuePosition(groupId: string, position: number): Promise<void>;
  clearQueue(groupId: string): Promise<void>;

  /** 0 cancels the timer. */
  setSleepTimer(groupId: string, minutes: number): Promise<void>;

  alarms(): Promise<Alarm[]>;
  /** Creates (empty id) or updates an alarm. `favoriteId` sets what plays; undefined keeps it. */
  saveAlarm(alarm: Alarm, favoriteId?: string): Promise<Alarm[]>;
  deleteAlarm(alarmId: string): Promise<Alarm[]>;

  playTv(playerId: string): Promise<void>;
  playLineIn(groupId: string, sourcePlayerId: string): Promise<void>;

  // Music services (only when caps.search)
  services(): Promise<MusicService[]>;
  searchCategories(serviceId: number): Promise<SearchCategory[]>;
  search(serviceId: number, categoryId: string, term: string, count: number): Promise<MediaItem[]>;
  browse(serviceId: number, id: string): Promise<MediaItem[]>;
  playMedia(groupId: string, item: MediaItem, action: QueueAction): Promise<void>;
  beginLink(serviceId: number): Promise<LinkRequest>;
  /** True once the user has finished signing in. */
  pollLink(request: LinkRequest): Promise<boolean>;
  forgetService(serviceId: number): Promise<void>;

  // Library editing (only when caps.editFavorites / editPlaylists / servicePlaylists)
  addFavorite?(item: MediaItem): Promise<void>;
  /** `favoriteId` like `FV:2/22`. */
  removeFavorite?(favoriteId: string): Promise<void>;
  createPlaylist?(title: string): Promise<LibraryItem>;
  saveQueue?(groupId: string, title: string): Promise<LibraryItem>;
  addToPlaylist?(playlistId: string, what: PlaylistAddition): Promise<void>;
  /** Tracks of a Sonos playlist; `position` is 1-based. */
  playlistTracks?(playlistId: string): Promise<QueueItem[]>;
  /** 1-based positions. */
  removeFromPlaylist?(playlistId: string, positions: number[]): Promise<void>;
  /** 1-based; the track ends up at `to`. */
  moveInPlaylist?(playlistId: string, from: number, to: number): Promise<void>;
  renamePlaylist?(playlistId: string, title: string): Promise<void>;
  deletePlaylist?(playlistId: string): Promise<void>;
  /** The user's own editable playlists on a service (empty when none or unsupported). */
  servicePlaylists?(serviceId: number): Promise<MediaItem[]>;
  createServicePlaylist?(serviceId: number, title: string): Promise<MediaItem>;
  /** Same service only. */
  addToServicePlaylist?(playlist: MediaItem, item: MediaItem): Promise<void>;
  renameServicePlaylist?(playlist: MediaItem, title: string): Promise<void>;
  deleteServicePlaylist?(playlist: MediaItem): Promise<void>;

  /** Re-discovers speakers (offered on the "can't find your speakers" screen). */
  reconnect?(): void;

  dispose(): void;
}

export class UnsupportedError extends Error {
  constructor(what: string) {
    super(`${what} isn't available here`);
  }
}

/** Default implementations for optional features; sources override what they support. */
export abstract class BaseSource {
  protected listeners = new Set<(e: SourceEvent) => void>();

  subscribe(listener: (e: SourceEvent) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  protected emit(e: SourceEvent) {
    for (const l of this.listeners) l(e);
  }

  async setCrossfade(_g: string, _e: boolean): Promise<void> {
    throw new UnsupportedError('Crossfade');
  }
  async playTv(_p: string): Promise<void> {
    throw new UnsupportedError('TV input');
  }
  async playLineIn(_g: string, _s: string): Promise<void> {
    throw new UnsupportedError('Line-in');
  }
  async services(): Promise<MusicService[]> {
    return [];
  }
  async searchCategories(_s: number): Promise<SearchCategory[]> {
    return [];
  }
  async search(_s: number, _c: string, _t: string, _n: number): Promise<MediaItem[]> {
    throw new UnsupportedError('Search');
  }
  async browse(_s: number, _id: string): Promise<MediaItem[]> {
    throw new UnsupportedError('Browsing');
  }
  async playMedia(_g: string, _i: MediaItem, _a: QueueAction): Promise<void> {
    throw new UnsupportedError('Playing search results');
  }
  async beginLink(_s: number): Promise<LinkRequest> {
    throw new UnsupportedError('Signing in to music services');
  }
  async pollLink(_r: LinkRequest): Promise<boolean> {
    return false;
  }
  async forgetService(_s: number): Promise<void> {}
  async deleteAlarm(_id: string): Promise<Alarm[]> {
    throw new UnsupportedError('Deleting alarms');
  }
  dispose(): void {
    this.listeners.clear();
  }
}
