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
import type { SonosSource } from './source';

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
  online = true;
  errorMessage: string | null = null;
  /** Any member of the selected group; follows the room through regrouping. */
  selectedPlayerId: string | null;

  private off?: () => void;
  private lastTrackKey: string | null = null;
  private errorTimer?: number;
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

  async loadLibrary() {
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
      this.changed();
    } catch {
      /* search simply stays unavailable */
    }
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
