import type { ReactiveController, ReactiveControllerHost } from 'lit';
import type {
  Alarm,
  EqSetting,
  Household,
  LibraryItem,
  MediaItem,
  MusicService,
  Player,
  QueueAction,
  QueueItem,
  RoomGroup,
} from './model';
import { elapsed, emptyHousehold, isPlaying } from './model';
import { UnsupportedError, type SonosSource } from './source';

/** Home screen sections, in their default order. */
export type SectionKey = 'music' | 'radio' | 'playlists' | 'inputs';
export const SECTION_KEYS: SectionKey[] = ['music', 'radio', 'playlists', 'inputs'];
export const SECTION_TITLES: Record<SectionKey, string> = {
  music: 'Playlists & Albums',
  radio: 'Radio',
  playlists: 'Sonos Playlists',
  inputs: 'Inputs',
};

/** The user's arrangement of the Home screen (stored per card / panel, on this device). */
export interface HomeLayout {
  order: SectionKey[];
  hidden: SectionKey[];
  /** Tile ids per section; tiles not listed follow in Sonos order. */
  tiles: Record<SectionKey, string[]>;
}

const isSection = (k: unknown): k is SectionKey => SECTION_KEYS.includes(k as SectionKey);

export function normalizeLayout(raw: unknown): HomeLayout {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Partial<Record<keyof HomeLayout, unknown>>;
  const list = (v: unknown) => (Array.isArray(v) ? v : []);
  const order = [...new Set(list(r.order).filter(isSection))];
  for (const k of SECTION_KEYS) if (!order.includes(k)) order.push(k);
  const hidden = [...new Set(list(r.hidden).filter(isSection))];
  const t = (r.tiles && typeof r.tiles === 'object' ? r.tiles : {}) as Record<string, unknown>;
  const tiles = Object.fromEntries(
    SECTION_KEYS.map((k) => [k, [...new Set(list(t[k]).filter((x): x is string => typeof x === 'string'))]]),
  ) as Record<SectionKey, string[]>;
  return { order, hidden, tiles };
}

/** Home, then the library pages of the sidebar (like the Mac app's `LibraryPage`). */
export type LibraryPage = 'home' | 'playlists' | 'artists' | 'albums' | 'songs';
/** The pages filled from each music service's own collection. */
export type CollectionPage = Exclude<LibraryPage, 'home'>;
export const LIBRARY_PAGES: CollectionPage[] = ['playlists', 'artists', 'albums', 'songs'];
export const PAGE_TITLES: Record<LibraryPage, string> = {
  home: 'Home',
  playlists: 'Playlists',
  artists: 'Artists',
  albums: 'Albums',
  songs: 'Songs',
};
export const isLibraryPage = (p: unknown): p is LibraryPage => p === 'home' || LIBRARY_PAGES.includes(p as CollectionPage);

/** Names of a service's collection folder in its browse root ("My Collection" on TIDAL …). */
const COLLECTION_NAMES = ['my collection', 'my music', 'your library', 'my library', 'library', 'collection', 'favorites', 'my favorites'];

/** The collection's sub-folders by page, from their titles ("Playlists", "Albums", "Tracks" …). */
export function collectionFolders(folders: MediaItem[]): Partial<Record<CollectionPage, MediaItem>> {
  const map: Partial<Record<CollectionPage, MediaItem>> = {};
  for (const f of folders) {
    if (!f.canBrowse) continue;
    const t = f.title.toLowerCase();
    const page: CollectionPage | null = t.includes('playlist')
      ? 'playlists'
      : t.includes('album')
        ? 'albums'
        : t.includes('track') || t.includes('song')
          ? 'songs'
          : t.includes('artist')
            ? 'artists'
            : null;
    if (page && !map[page]) map[page] = f;
  }
  return map;
}

/** A search result (vs. a favorite or Sonos playlist). */
export const isMedia = (x: MediaItem | LibraryItem): x is MediaItem => 'itemType' in x;

/**
 * UI state over a SonosSource: the selected room, the library, the queue, alarms and errors.
 * Mirrors the macOS app's SonosStore so behavior matches (e.g. "previous" restarts the song).
 */
export class SonoraStore extends EventTarget {
  household: Household = emptyHousehold();
  favorites: LibraryItem[] = [];
  playlists: LibraryItem[] = [];
  queue: QueueItem[] = [];
  alarms: Alarm[] = [];
  services: MusicService[] = [];
  libraryLoaded = false;
  /** The music-service list has been asked for (it may be empty). */
  servicesLoaded = false;
  online = true;
  errorMessage: string | null = null;
  /** A short confirmation ("Added to Friday Night Mix"), shown like an error but calmer. */
  notice: string | null = null;
  /** Bumped when a service playlist is renamed or deleted, so search results refresh. */
  mediaRevision = 0;
  /** Any member of the selected group; follows the room through regrouping. */
  selectedPlayerId: string | null;

  private off?: () => void;
  private lastTrackKey: string | null = null;
  private errorTimer?: number;
  private noticeTimer?: number;
  private libraryLoading: Promise<void> | null = null;
  private libraryAgain = false;
  private servicePlaylistCache = new Map<number, Promise<MediaItem[]>>();
  /** Loaded service playlists (for the Playlists page); a service that failed counts as having none. */
  private servicePlaylistLists = new Map<number, MediaItem[]>();
  /** Each service's collection sub-folders by page (`{}` when it has no collection). */
  private folders = new Map<number, Partial<Record<CollectionPage, MediaItem>>>();
  private folderLoads = new Map<number, Promise<Partial<Record<CollectionPage, MediaItem>>>>();
  /** Library page contents and errors, keyed `serviceId/page`. */
  private collection = new Map<string, MediaItem[]>();
  private collectionErrors = new Map<string, string>();
  private collectionLoads = new Map<string, Promise<void>>();
  private layout?: HomeLayout;
  private queueGroup: string | null = null;
  private storageKey: string;

  constructor(
    readonly source: SonosSource,
    opts: { storageKey?: string; defaultPlayerId?: string } = {},
  ) {
    super();
    this.storageKey = opts.storageKey ?? 'sonora';
    this.selectedPlayerId = this.load('selectedPlayer') ?? opts.defaultPlayerId ?? null;
    this.household = source.household;
  }

  start() {
    if (this.off) return;
    this.off = this.source.subscribe((e) => {
      switch (e.type) {
        case 'household':
          this.apply(e.household);
          break;
        case 'queue':
          if (this.selectedGroup && (e.groupId === this.selectedGroup.id || e.groupId === this.selectedGroup.coordinatorId)) this.loadQueue();
          break;
        case 'library':
          this.loadLibrary();
          break;
        case 'services':
          this.loadServices();
          break;
        case 'alarms':
          this.loadAlarms();
          break;
        case 'connection':
          this.online = e.online;
          this.changed();
          break;
      }
    });
    if (this.source.household.groups.length) this.apply(this.source.household);
  }

  stop() {
    this.off?.();
    this.off = undefined;
  }

  private load(key: string): string | null {
    try {
      return localStorage.getItem(`${this.storageKey}.${key}`);
    } catch {
      return null;
    }
  }
  save(key: string, value: string | null) {
    try {
      if (value === null) localStorage.removeItem(`${this.storageKey}.${key}`);
      else localStorage.setItem(`${this.storageKey}.${key}`, value);
    } catch {
      /* private mode */
    }
  }
  pref(key: string): string | null {
    return this.load(key);
  }

  changed() {
    this.dispatchEvent(new Event('change'));
  }

  // ------------------------------------------------------------ recent searches (as on the Mac / iOS)

  private recents: string[] | null = null;
  get recentSearches(): string[] {
    if (!this.recents) {
      try {
        const raw = JSON.parse(this.pref('recentSearches') ?? '[]');
        this.recents = Array.isArray(raw) ? raw.filter((r): r is string => typeof r === 'string').slice(0, 10) : [];
      } catch {
        this.recents = [];
      }
    }
    return this.recents;
  }
  private setRecents(list: string[]) {
    this.recents = list;
    this.save('recentSearches', list.length ? JSON.stringify(list) : null);
    this.changed();
  }
  /** Remembers a search; a longer one replaces its prefixes ("daft punk" drops "daft"). */
  addRecentSearch(term: string) {
    const t = term.trim();
    if (t.length < 2) return;
    const lower = t.toLowerCase();
    const rest = this.recentSearches.filter((r) => r.toLowerCase() !== lower && !lower.startsWith(r.toLowerCase()));
    this.setRecents([t, ...rest].slice(0, 10));
  }
  removeRecentSearch(term: string) {
    this.setRecents(this.recentSearches.filter((r) => r !== term));
  }
  clearRecentSearches() {
    this.setRecents([]);
  }

  // ------------------------------------------------------------ derived state

  get groups() {
    return this.household.groups;
  }
  get players() {
    return this.household.players;
  }
  get isConnected() {
    return this.household.status === 'connected' && this.household.groups.length > 0;
  }
  get isAnythingPlaying() {
    return this.groups.some((g) => g.playback === 'playing');
  }
  get selectedGroup(): RoomGroup | undefined {
    const id = this.selectedPlayerId;
    if (id) {
      const g = this.groups.find((g) => g.memberIds.includes(id));
      if (g) return g;
    }
    return this.groups.find((g) => g.playback === 'playing') ?? this.groups[0];
  }
  player(id: string): Player | undefined {
    return this.players.find((p) => p.id === id);
  }
  members(g: RoomGroup): Player[] {
    return g.memberIds.map((id) => this.player(id)).filter((p): p is Player => !!p);
  }
  coordinator(g: RoomGroup) {
    return this.player(g.coordinatorId);
  }

  // ------------------------------------------------------------ updates

  private sleepSeen = new Map<string, { secs: number; at: number }>();

  /** Sleep-timer seconds left, counted down locally between reports. */
  sleepRemaining(g: RoomGroup): number | null {
    const r = g.sleepTimerRemainingSecs;
    if (r == null) return null;
    const seen = this.sleepSeen.get(g.coordinatorId);
    if (!seen) return r;
    return Math.max(0, seen.secs - (Date.now() - seen.at) / 1000);
  }

  private apply(h: Household) {
    const old = this.selectedGroup;
    // An empty queue reports a placeholder track ("Unknown", no URI): show "Nothing Playing" instead.
    h = { ...h, groups: h.groups.map((g) => (g.track && !g.track.uri && g.source !== "tv" && g.source !== "lineIn" ? { ...g, track: null } : g)) };
    this.household = h;
    for (const g of h.groups) {
      const r = g.sleepTimerRemainingSecs;
      const seen = this.sleepSeen.get(g.coordinatorId);
      if (r == null) this.sleepSeen.delete(g.coordinatorId);
      else if (!seen || seen.secs !== r) this.sleepSeen.set(g.coordinatorId, { secs: r, at: Date.now() });
    }
    const g = this.selectedGroup;
    if (g && (!this.selectedPlayerId || !g.memberIds.includes(this.selectedPlayerId))) {
      this.selectedPlayerId = g.coordinatorId;
    }
    if (g) {
      const key = `${g.coordinatorId}|${g.track?.uri ?? ''}|${g.track?.title ?? ''}`;
      if (key !== this.lastTrackKey || this.queueGroup !== g.coordinatorId) {
        this.lastTrackKey = key;
        this.loadQueue();
      } else if (old && old.queueLength !== g.queueLength) {
        this.loadQueue();
      }
    }
    if (h.status === 'connected' && !this.libraryLoaded) {
      this.libraryLoaded = true;
      this.loadLibrary();
      if (this.source.caps.search) this.loadServices();
    }
    this.changed();
  }

  async loadQueue() {
    const g = this.selectedGroup;
    if (!g) {
      this.queue = [];
      return;
    }
    this.queueGroup = g.coordinatorId;
    try {
      const items = await this.source.queue(g.coordinatorId);
      if (this.selectedGroup?.coordinatorId === g.coordinatorId) {
        this.queue = items;
        this.changed();
      }
    } catch {
      this.queue = [];
      this.changed();
    }
  }

  /** Reloads favorites and playlists; calls made while a load runs coalesce into one more. */
  loadLibrary(): Promise<void> {
    if (this.libraryLoading) {
      this.libraryAgain = true;
      return this.libraryLoading;
    }
    this.libraryLoading = (async () => {
      do {
        this.libraryAgain = false;
        await this.fetchLibrary();
      } while (this.libraryAgain);
      this.libraryLoading = null;
    })();
    return this.libraryLoading;
  }

  private async fetchLibrary() {
    const [f, p] = await Promise.allSettled([this.source.favorites(), this.source.caps.playlists ? this.source.playlists() : Promise.resolve([])]);
    if (f.status === 'fulfilled') this.favorites = f.value;
    if (p.status === 'fulfilled') this.playlists = p.value;
    this.changed();
  }

  async loadAlarms() {
    if (!this.source.caps.alarms) return;
    try {
      this.alarms = await this.source.alarms();
      this.changed();
    } catch (e) {
      this.report(e);
    }
  }

  /**
   * Favorites from music services that are set up (signed in, or needing no sign-in), plus
   * anything not tied to a service. Until the service list has loaded, everything shows.
   */
  get visibleFavorites(): LibraryItem[] {
    if (!this.services.length) return this.favorites;
    return this.favorites.filter((f) => {
      if (f.serviceId == null) return true;
      const svc = this.services.find((s) => s.id === f.serviceId);
      return !svc || svc.linked;
    });
  }

  async loadServices() {
    try {
      this.services = await this.source.services();
    } catch {
      /* search simply stays unavailable */
    }
    this.servicesLoaded = true;
    this.changed();
  }

  // ------------------------------------------------------------ selection

  select(g: RoomGroup) {
    this.selectedPlayerId = g.coordinatorId;
    this.save('selectedPlayer', g.coordinatorId);
    this.lastTrackKey = null;
    this.queue = [];
    this.loadQueue();
    this.changed();
  }

  // ------------------------------------------------------------ commands

  report(e: unknown) {
    this.errorMessage = e instanceof Error ? e.message : String(e);
    clearTimeout(this.errorTimer);
    this.errorTimer = window.setTimeout(() => {
      this.errorMessage = null;
      this.changed();
    }, 4000);
    this.changed();
  }

  dismissError() {
    this.errorMessage = null;
    this.changed();
  }

  /** Shows a short confirmation. */
  notify(message: string) {
    this.notice = message;
    clearTimeout(this.noticeTimer);
    this.noticeTimer = window.setTimeout(() => {
      this.notice = null;
      this.changed();
    }, 2600);
    this.changed();
  }

  dismissNotice() {
    this.notice = null;
    this.changed();
  }

  run(op: () => Promise<unknown>) {
    op().catch((e) => this.report(e));
  }

  private gid(g?: RoomGroup) {
    return (g ?? this.selectedGroup)?.coordinatorId;
  }

  togglePlayPause(g = this.selectedGroup) {
    const id = this.gid(g);
    if (id) this.run(() => this.source.togglePlayPause(id));
  }
  pause(g = this.selectedGroup) {
    const id = this.gid(g);
    if (id) this.run(() => this.source.pause(id));
  }
  pauseAll() {
    for (const g of this.groups) if (isPlaying(g)) this.pause(g);
  }
  next(g = this.selectedGroup) {
    const id = this.gid(g);
    if (id) this.run(() => this.source.next(id));
  }
  /** Like every music app: restart the song unless we're near its start. */
  previous(g = this.selectedGroup) {
    if (!g) return;
    const id = g.coordinatorId;
    if (g.canSeek && elapsed(g) > 4) this.run(() => this.source.seek(id, 0));
    else this.run(() => this.source.previous(id));
  }
  seek(g: RoomGroup, seconds: number) {
    this.run(() => this.source.seek(g.coordinatorId, seconds));
  }
  toggleShuffle(g: RoomGroup) {
    this.run(() => this.source.setPlayMode(g.coordinatorId, !g.shuffle, g.repeat));
  }
  cycleRepeat(g: RoomGroup) {
    const next = g.repeat === 'off' ? 'all' : g.repeat === 'all' ? 'one' : 'off';
    this.run(() => this.source.setPlayMode(g.coordinatorId, g.shuffle, next));
  }
  setCrossfade(g: RoomGroup, on: boolean) {
    this.run(() => this.source.setCrossfade(g.coordinatorId, on));
  }
  setGroupVolume(g: RoomGroup, v: number) {
    this.run(() => this.source.setGroupVolume(g.coordinatorId, Math.max(0, Math.min(100, Math.round(v)))));
  }
  toggleGroupMute(g: RoomGroup) {
    this.run(() => this.source.setGroupMute(g.coordinatorId, !g.muted));
  }
  setPlayerVolume(p: Player, v: number) {
    this.run(() => this.source.setPlayerVolume(p.id, Math.max(0, Math.min(100, Math.round(v)))));
  }
  setPlayerMute(p: Player, muted: boolean) {
    this.run(() => this.source.setPlayerMute(p.id, muted));
  }
  setEq(p: Player, s: EqSetting) {
    this.run(() => this.source.setEq(p.id, s));
  }
  playTv(p: Player) {
    this.run(() => this.source.playTv(p.id));
  }
  playLineIn(p: Player, g = this.selectedGroup) {
    const id = this.gid(g);
    if (id) this.run(() => this.source.playLineIn(id, p.id));
  }
  setSleepTimer(g: RoomGroup, minutes: number) {
    this.run(() => this.source.setSleepTimer(g.coordinatorId, minutes));
  }

  playItem(item: LibraryItem, action: QueueAction = 'replaceQueue', g = this.selectedGroup) {
    const id = this.gid(g);
    if (id) this.run(() => this.source.playItem(id, item, action));
  }
  playMedia(item: MediaItem, action: QueueAction = 'playNow', g = this.selectedGroup) {
    const id = this.gid(g);
    if (id) this.run(() => this.source.playMedia(id, item, action));
  }

  playQueue(position: number) {
    const id = this.gid();
    if (id) this.run(() => this.source.playQueuePosition(id, position));
  }
  removeFromQueue(position: number) {
    const id = this.gid();
    if (!id) return;
    this.queue = this.queue.filter((q) => q.position !== position).map((q) => (q.position > position ? { ...q, position: q.position - 1 } : q));
    this.changed();
    this.run(async () => {
      await this.source.removeQueuePosition(id, position);
      await this.loadQueue();
    });
  }
  clearQueue() {
    const id = this.gid();
    if (!id) return;
    this.queue = [];
    this.changed();
    this.run(() => this.source.clearQueue(id));
  }

  join(playerId: string, g: RoomGroup) {
    if (playerId === g.coordinatorId || g.memberIds.includes(playerId)) return;
    this.run(() => this.source.join(playerId, g.coordinatorId));
  }
  /** Takes a room out of a group; if it was the room being controlled, control stays with the group. */
  remove(p: Player, g: RoomGroup) {
    if (p.id === this.selectedPlayerId) {
      const other = g.memberIds.find((id) => id !== p.id);
      if (other) this.selectedPlayerId = other;
    }
    this.run(() => this.source.leave(p.id));
  }
  ungroupAll(g: RoomGroup) {
    for (const id of g.memberIds) if (id !== g.coordinatorId) this.run(() => this.source.leave(id));
  }
  groupAll(g: RoomGroup) {
    this.run(() => this.source.setGroupMembers(g.coordinatorId, this.players.map((p) => p.id)));
  }

  saveAlarm(a: Alarm, favoriteId?: string) {
    this.run(async () => {
      this.alarms = await this.source.saveAlarm(a, favoriteId);
      this.changed();
    });
  }
  deleteAlarm(a: Alarm) {
    this.alarms = this.alarms.filter((x) => x.id !== a.id);
    this.changed();
    this.run(async () => {
      this.alarms = await this.source.deleteAlarm(a.id);
      this.changed();
    });
  }

  // ------------------------------------------------------------ home layout

  get homeLayout(): HomeLayout {
    if (!this.layout) {
      let raw: unknown = null;
      try {
        raw = JSON.parse(this.pref('homeLayout') ?? 'null');
      } catch {
        raw = null;
      }
      this.layout = normalizeLayout(raw);
    }
    return this.layout;
  }

  setHomeLayout(l: HomeLayout) {
    this.layout = normalizeLayout(l);
    this.save('homeLayout', JSON.stringify(this.layout));
    this.changed();
  }

  /** Moves a section up (-1) or down (+1). */
  moveSection(key: SectionKey, delta: number) {
    const order = [...this.homeLayout.order];
    const i = order.indexOf(key);
    const j = Math.max(0, Math.min(order.length - 1, i + delta));
    if (i < 0 || i === j) return;
    order.splice(i, 1);
    order.splice(j, 0, key);
    this.setHomeLayout({ ...this.homeLayout, order });
  }

  toggleSectionHidden(key: SectionKey) {
    const l = this.homeLayout;
    const hidden = l.hidden.includes(key) ? l.hidden.filter((k) => k !== key) : [...l.hidden, key];
    this.setHomeLayout({ ...l, hidden });
  }

  setTileOrder(key: SectionKey, ids: string[]) {
    const l = this.homeLayout;
    this.setHomeLayout({ ...l, tiles: { ...l.tiles, [key]: ids } });
  }

  /** Items in the user's order: saved ones first (stale ids ignored), then the rest in Sonos order. */
  arrange<T>(key: SectionKey, items: T[], id: (t: T) => string): T[] {
    const saved = this.homeLayout.tiles[key];
    if (!saved.length) return items;
    const rank = new Map(saved.map((x, n) => [x, n]));
    const known = items.filter((i) => rank.has(id(i))).sort((a, b) => rank.get(id(a))! - rank.get(id(b))!);
    return [...known, ...items.filter((i) => !rank.has(id(i)))];
  }
  // ------------------------------------------------------------ library editing

  serviceName(serviceId: number): string {
    return this.services.find((s) => s.id === serviceId)?.name ?? 'Service';
  }

  private need<F>(fn: F | undefined, what: string): F {
    if (!fn) throw new UnsupportedError(what);
    return fn;
  }

  /**
   * Runs a library edit: reports failures the usual way, shows `notice` on success and reloads
   * favorites and playlists either way (also undoing optimistic changes that failed).
   */
  private async edit<T>(op: () => Promise<T>, notice?: string | ((r: T) => string), reload = true): Promise<T | undefined> {
    try {
      const r = await op();
      if (notice) this.notify(typeof notice === 'function' ? notice(r) : notice);
      return r;
    } catch (e) {
      this.report(e);
      return undefined;
    } finally {
      if (reload) this.loadLibrary();
    }
  }

  addFavorite(item: MediaItem) {
    const src = this.source;
    return this.edit(() => this.need(src.addFavorite, 'Adding favorites').call(src, item), `Added “${item.title}” to Favorites`);
  }

  /** Removes favorites (several when the same input was saved more than once). */
  removeFavorites(items: LibraryItem[]) {
    const src = this.source;
    const ids = new Set(items.map((i) => i.id));
    this.favorites = this.favorites.filter((f) => !ids.has(f.id));
    this.changed();
    return this.edit(async () => {
      const remove = this.need(src.removeFavorite, 'Removing favorites');
      for (const id of ids) await remove.call(src, id);
    }, items.length ? `Removed “${items[0].title}” from Favorites` : undefined);
  }

  createPlaylist(title: string) {
    const src = this.source;
    return this.edit(() => this.need(src.createPlaylist, 'Creating playlists').call(src, title), `Created “${title}”`);
  }

  saveQueueAsPlaylist(title: string, g = this.selectedGroup) {
    const id = this.gid(g);
    const src = this.source;
    if (!id) return Promise.resolve(undefined);
    return this.edit(() => this.need(src.saveQueue, 'Saving the queue').call(src, id, title), `Saved Queue as “${title}”`);
  }

  /** Appends a search result, favorite or Sonos playlist to a Sonos playlist. */
  addToPlaylist(playlist: LibraryItem, what: MediaItem | LibraryItem) {
    const src = this.source;
    const add = isMedia(what) ? { item: what } : { itemId: what.id };
    return this.edit(() => this.need(src.addToPlaylist, 'Adding to playlists').call(src, playlist.id, add), `Added to ${playlist.title}`);
  }

  async addToNewPlaylist(title: string, what: MediaItem | LibraryItem) {
    const src = this.source;
    return this.edit(async () => {
      const pl = await this.need(src.createPlaylist, 'Creating playlists').call(src, title);
      await this.need(src.addToPlaylist, 'Adding to playlists').call(src, pl.id, isMedia(what) ? { item: what } : { itemId: what.id });
      return pl;
    }, `Added to ${title}`);
  }

  renamePlaylist(playlist: LibraryItem, title: string) {
    const src = this.source;
    this.playlists = this.playlists.map((p) => (p.id === playlist.id ? { ...p, title } : p));
    this.changed();
    return this.edit(() => this.need(src.renamePlaylist, 'Renaming playlists').call(src, playlist.id, title));
  }

  deletePlaylist(playlist: LibraryItem) {
    const src = this.source;
    this.playlists = this.playlists.filter((p) => p.id !== playlist.id);
    this.changed();
    return this.edit(() => this.need(src.deletePlaylist, 'Deleting playlists').call(src, playlist.id), `Deleted “${playlist.title}”`);
  }

  /** Tracks of a Sonos playlist (throws on failure; the caller shows it). */
  playlistTracks(playlistId: string): Promise<QueueItem[]> {
    const src = this.source;
    return this.need(src.playlistTracks, 'Playlist tracks').call(src, playlistId);
  }

  /** True when the edit went through. */
  async removeFromPlaylist(playlist: LibraryItem, positions: number[]) {
    const src = this.source;
    const ok = await this.edit(async () => {
      await this.need(src.removeFromPlaylist, 'Editing playlists').call(src, playlist.id, positions);
      return true;
    }, undefined, false);
    return !!ok;
  }

  async moveInPlaylist(playlist: LibraryItem, from: number, to: number) {
    const src = this.source;
    const ok = await this.edit(async () => {
      await this.need(src.moveInPlaylist, 'Editing playlists').call(src, playlist.id, from, to);
      return true;
    }, undefined, false);
    return !!ok;
  }

  /** The user's own playlists on a service, loaded once (pass `force` to refresh). */
  servicePlaylists(serviceId: number, force = false): Promise<MediaItem[]> {
    const src = this.source;
    let p = force ? undefined : this.servicePlaylistCache.get(serviceId);
    if (!p) {
      const q = src.caps.servicePlaylists && src.servicePlaylists ? src.servicePlaylists(serviceId) : Promise.resolve([]);
      p = q;
      this.servicePlaylistCache.set(serviceId, q);
      q.then(
        (lists) => {
          if (this.servicePlaylistCache.get(serviceId) !== q) return;
          this.servicePlaylistLists.set(serviceId, lists);
          this.changed();
        },
        () => {
          if (this.servicePlaylistCache.get(serviceId) !== q) return;
          this.servicePlaylistCache.delete(serviceId);
          if (!this.servicePlaylistLists.has(serviceId)) this.servicePlaylistLists.set(serviceId, []);
          this.changed();
        },
      );
    }
    return p;
  }

  private servicePlaylistsChanged(serviceId: number) {
    this.servicePlaylistCache.delete(serviceId);
    // The Playlists page shows them: load them again.
    if (this.servicePlaylistLists.has(serviceId)) this.servicePlaylists(serviceId).catch(() => {});
    this.mediaRevision++;
    this.changed();
  }

  // ------------------------------------------------------------ library pages

  /** Linked services whose library appears on the library pages. */
  get libraryServices(): MusicService[] {
    return this.source.caps.library ? this.services.filter((s) => s.linked) : [];
  }

  /** A service's own playlists once loaded (`undefined` while loading). */
  servicePlaylistItems(serviceId: number): MediaItem[] | undefined {
    return this.servicePlaylistLists.get(serviceId);
  }

  /** Loads a service's playlists for the Playlists page (once, unless `force`). */
  loadServicePlaylists(serviceId: number, force = false) {
    if (!force && (this.servicePlaylistLists.has(serviceId) || this.servicePlaylistCache.has(serviceId))) return;
    this.servicePlaylists(serviceId, force).catch(() => {});
  }

  /** The service's folder for a page: `undefined` while unknown, `null` when it has none. */
  collectionFolder(serviceId: number, page: CollectionPage): MediaItem | null | undefined {
    const f = this.folders.get(serviceId);
    return f ? (f[page] ?? null) : undefined;
  }

  /** A library page's items from one service (`undefined` until loaded). */
  collectionItems(serviceId: number, page: CollectionPage): MediaItem[] | undefined {
    return this.collection.get(`${serviceId}/${page}`);
  }

  collectionError(serviceId: number, page: CollectionPage): string | undefined {
    return this.collectionErrors.get(`${serviceId}/${page}`);
  }

  /** Finds the service's collection folder ("My Collection", "My Music" …) and its sub-folders. */
  private loadFolders(serviceId: number) {
    let p = this.folderLoads.get(serviceId);
    if (!p) {
      p = (async () => {
        try {
          const root = await this.source.browse(serviceId, 'root');
          const title = (m: MediaItem) => m.title.toLowerCase();
          const home =
            root.find((m) => m.canBrowse && COLLECTION_NAMES.includes(title(m))) ??
            root.find((m) => m.canBrowse && (title(m).includes('collection') || title(m).includes('library')));
          return collectionFolders(home ? await this.source.browse(serviceId, home.id) : root);
        } catch {
          // No collection we can find: the service doesn't appear on the library pages.
          return {};
        }
      })().then((map) => {
        this.folders.set(serviceId, map);
        this.changed();
        return map;
      });
      this.folderLoads.set(serviceId, p);
    }
    return p;
  }

  /**
   * Loads one service's part of a library page (once, unless `force`). Each service loads on its
   * own, so a slow one doesn't hold up the others; a failure is kept (shown by the page) until
   * the next forced load.
   */
  loadCollectionItems(serviceId: number, page: CollectionPage, force = false): Promise<void> {
    const key = `${serviceId}/${page}`;
    const running = this.collectionLoads.get(key);
    if (running) return running;
    const folders = this.folders.get(serviceId);
    if (!force && (this.collection.has(key) || this.collectionErrors.has(key) || (folders && !folders[page]))) return Promise.resolve();
    if (force && folders && !Object.keys(folders).length) {
      // Finding the collection failed (or it had nothing): look again.
      this.folders.delete(serviceId);
      this.folderLoads.delete(serviceId);
    }
    const p = (async () => {
      const folder = (await this.loadFolders(serviceId))[page];
      if (!folder) return;
      try {
        const items = await this.source.browse(serviceId, folder.id);
        this.collection.set(key, items);
        this.collectionErrors.delete(key);
      } catch (e) {
        this.collectionErrors.set(key, e instanceof Error ? e.message : String(e));
      }
      this.changed();
    })().finally(() => this.collectionLoads.delete(key));
    this.collectionLoads.set(key, p);
    return p;
  }

  /** Creates a playlist on the item's service, then adds the item to it. */
  async createServicePlaylist(serviceId: number, title: string, item?: MediaItem) {
    const src = this.source;
    const r = await this.edit(
      async () => {
        const pl = await this.need(src.createServicePlaylist, 'Creating playlists').call(src, serviceId, title);
        if (item) await this.need(src.addToServicePlaylist, 'Adding to playlists').call(src, pl, item);
        return pl;
      },
      item ? `Added to ${title}` : `Created “${title}”`,
      false,
    );
    this.servicePlaylistsChanged(serviceId);
    return r;
  }

  addToServicePlaylist(playlist: MediaItem, item: MediaItem) {
    const src = this.source;
    return this.edit(() => this.need(src.addToServicePlaylist, 'Adding to playlists').call(src, playlist, item), `Added to ${playlist.title}`, false);
  }

  async renameServicePlaylist(playlist: MediaItem, title: string) {
    const src = this.source;
    const r = await this.edit(() => this.need(src.renameServicePlaylist, 'Renaming playlists').call(src, playlist, title), `Renamed to “${title}”`, false);
    this.servicePlaylistsChanged(playlist.serviceId);
    return r;
  }

  async deleteServicePlaylist(playlist: MediaItem) {
    const src = this.source;
    const r = await this.edit(() => this.need(src.deleteServicePlaylist, 'Deleting playlists').call(src, playlist), `Deleted “${playlist.title}”`, false);
    this.servicePlaylistsChanged(playlist.serviceId);
    return r;
  }
}

/** Re-renders a Lit element whenever the store changes. */
export class StoreController implements ReactiveController {
  private handler = () => this.host.requestUpdate();
  constructor(
    private host: ReactiveControllerHost,
    private store: () => SonoraStore | undefined,
  ) {
    host.addController(this);
  }
  private bound?: SonoraStore;
  hostConnected() {
    this.rebind();
  }
  hostUpdate() {
    this.rebind();
  }
  hostDisconnected() {
    this.bound?.removeEventListener('change', this.handler);
    this.bound = undefined;
  }
  private rebind() {
    const s = this.store();
    if (s === this.bound) return;
    this.bound?.removeEventListener('change', this.handler);
    this.bound = s;
    s?.addEventListener('change', this.handler);
  }
}
