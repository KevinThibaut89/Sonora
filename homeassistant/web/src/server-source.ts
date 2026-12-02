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
import { emptyHousehold } from './model';
import { BaseSource, type Capabilities, type PlaylistAddition, type SonosSource } from './source';

/**
 * Talks to `sonora-server` (the add-on backend): REST for commands, Server-Sent Events for the
 * live household. All URLs are relative to the page, so it works at `/` and behind HA ingress.
 */
export class ServerSource extends BaseSource implements SonosSource {
  readonly caps: Capabilities = {
    search: true,
    crossfade: true,
    queueDetails: true,
    queueActions: true,
    sleepTimerRemaining: true,
    alarms: true,
    alarmCreate: true,
    alarmDelete: true,
    alarmFields: { days: true, room: true, sound: true, duration: true, shuffle: true, volume: true, includeGroupedRooms: true },
    tv: true,
    lineIn: true,
    playlists: true,
    editFavorites: true,
    editPlaylists: true,
    servicePlaylists: true,
    library: true,
  };

  household: Household = emptyHousehold();
  private base: string;
  private es?: EventSource;
  private pollTimer?: number;
  private failures = 0;
  private started = false;

  /** `base` is the API root, e.g. `./` (default: the directory of the current page). */
  constructor(base?: string) {
    super();
    const b = base ?? new URL('./', location.href).toString();
    this.base = b.endsWith('/') ? b : b + '/';
  }

  override subscribe(listener: Parameters<BaseSource['subscribe']>[0]) {
    const off = super.subscribe(listener);
    if (!this.started) {
      this.started = true;
      this.connect();
    }
    return off;
  }

  private url(path: string) {
    return this.base + path;
  }

  private connect() {
    this.es?.close();
    const es = new EventSource(this.url('api/events'));
    this.es = es;
    es.addEventListener('household', (e) => {
      this.failures = 0;
      this.stopPolling();
      this.household = JSON.parse((e as MessageEvent).data);
      this.emit({ type: 'household', household: this.household });
    });
    es.addEventListener('queue', (e) => this.emit({ type: 'queue', groupId: JSON.parse((e as MessageEvent).data).groupId }));
    es.addEventListener('library', () => this.emit({ type: 'library' }));
    es.addEventListener('services', () => this.emit({ type: 'services' }));
    es.onopen = () => this.emit({ type: 'connection', online: true });
    es.onerror = () => {
      this.failures++;
      this.emit({ type: 'connection', online: false });
      // Some proxies buffer event streams; after a few failures fall back to polling.
      if (this.failures >= 3) this.startPolling();
    };
  }

  private startPolling() {
    if (this.pollTimer) return;
    const tick = async () => {
      try {
        this.household = await this.get<Household>('api/household');
        this.emit({ type: 'household', household: this.household });
      } catch {
        /* keep trying */
      }
    };
    tick();
    this.pollTimer = window.setInterval(tick, 2000);
  }

  private stopPolling() {
    if (this.pollTimer) {
      clearInterval(this.pollTimer);
      this.pollTimer = undefined;
    }
  }

  reconnect() {
    this.post('api/reconnect').catch(() => {});
  }

  override dispose() {
    this.es?.close();
    this.stopPolling();
    super.dispose();
  }

  private async request<T>(method: string, path: string, body?: unknown): Promise<T> {
    const r = await fetch(this.url(path), {
      method,
      headers: body === undefined ? undefined : { 'content-type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
      credentials: 'same-origin',
    });
    const text = await r.text();
    const data = text ? JSON.parse(text) : null;
    if (!r.ok) throw new Error(data?.error ?? `${r.status} ${r.statusText}`);
    return data as T;
  }
  private get<T>(path: string) {
    return this.request<T>('GET', path);
  }
  private post(path: string, body: unknown = {}) {
    return this.request<unknown>('POST', path, body).then(() => undefined);
  }
  private g(groupId: string, action: string, body?: unknown) {
    return this.post(`api/groups/${encodeURIComponent(groupId)}/${action}`, body);
  }
  private p(playerId: string, action: string, body?: unknown) {
    return this.post(`api/players/${encodeURIComponent(playerId)}/${action}`, body);
  }

  artUrl(url: string | null | undefined): string | undefined {
    if (!url) return undefined;
    // Speaker-hosted art is plain HTTP; proxy it so it loads on HTTPS pages (ingress) and can tint the backdrop.
    if (url.startsWith('http://')) return this.url('api/art?u=' + encodeURIComponent(url));
    return url;
  }

  play(g: string) {
    return this.g(g, 'play');
  }
  pause(g: string) {
    return this.g(g, 'pause');
  }
  togglePlayPause(g: string) {
    return this.g(g, 'toggle');
  }
  next(g: string) {
    return this.g(g, 'next');
  }
  previous(g: string) {
    return this.g(g, 'previous');
  }
  seek(g: string, seconds: number) {
    return this.g(g, 'seek', { seconds: Math.max(0, Math.round(seconds)) });
  }
  setPlayMode(g: string, shuffle: boolean, repeat: RepeatMode) {
    return this.g(g, 'play-mode', { shuffle, repeat });
  }
  override setCrossfade(g: string, enabled: boolean) {
    return this.g(g, 'crossfade', { enabled });
  }

  setGroupVolume(g: string, volume: number) {
    return this.g(g, 'volume', { volume: Math.round(volume) });
  }
  setGroupMute(g: string, muted: boolean) {
    return this.g(g, 'mute', { muted });
  }
  setPlayerVolume(p: string, volume: number) {
    return this.p(p, 'volume', { volume: Math.round(volume) });
  }
  setPlayerMute(p: string, muted: boolean) {
    return this.p(p, 'mute', { muted });
  }
  setEq(p: string, setting: EqSetting) {
    return this.p(p, 'eq', setting);
  }

  join(p: string, groupId: string) {
    return this.p(p, 'join', { groupId });
  }
  leave(p: string) {
    return this.p(p, 'leave');
  }
  setGroupMembers(g: string, memberIds: string[]) {
    return this.g(g, 'members', { memberIds });
  }

  favorites() {
    return this.get<LibraryItem[]>('api/favorites');
  }
  playlists() {
    return this.get<LibraryItem[]>('api/playlists');
  }
  playItem(g: string, item: LibraryItem, action: QueueAction) {
    return this.g(g, 'play-item', { itemId: item.id, action });
  }

  queue(g: string) {
    return this.get<QueueItem[]>(`api/groups/${encodeURIComponent(g)}/queue`);
  }
  playQueuePosition(g: string, position: number) {
    return this.g(g, 'queue/play', { position });
  }
  removeQueuePosition(g: string, position: number) {
    return this.g(g, 'queue/remove', { position });
  }
  clearQueue(g: string) {
    return this.g(g, 'queue/clear');
  }

  setSleepTimer(g: string, minutes: number) {
    return this.g(g, 'sleep-timer', { minutes });
  }

  alarms() {
    return this.get<Alarm[]>('api/alarms');
  }
  saveAlarm(alarm: Alarm, favoriteId?: string) {
    return this.request<Alarm[]>('POST', 'api/alarms', { alarm, favoriteId: favoriteId ?? null });
  }
  override deleteAlarm(id: string) {
    return this.request<Alarm[]>('DELETE', `api/alarms/${encodeURIComponent(id)}`);
  }

  override playTv(p: string) {
    return this.p(p, 'tv');
  }
  override playLineIn(g: string, sourcePlayerId: string) {
    return this.g(g, 'line-in', { sourcePlayerId });
  }

  override services() {
    return this.get<MusicService[]>('api/services');
  }
  override searchCategories(sid: number) {
    return this.get<SearchCategory[]>(`api/services/${sid}/categories`);
  }
  override search(sid: number, category: string, term: string, count: number) {
    return this.get<MediaItem[]>(
      `api/services/${sid}/search?category=${encodeURIComponent(category)}&term=${encodeURIComponent(term)}&count=${count}`,
    );
  }
  override browse(sid: number, id: string) {
    return this.get<MediaItem[]>(`api/services/${sid}/browse?id=${encodeURIComponent(id)}`);
  }
  override playMedia(g: string, item: MediaItem, action: QueueAction) {
    return this.g(g, 'play-media', { item: this.media(item), action });
  }
  override beginLink(sid: number) {
    return this.request<LinkRequest>('POST', `api/services/${sid}/link`, {});
  }
  override async pollLink(request: LinkRequest) {
    return (await this.request<{ linked: boolean }>('POST', 'api/services/link/poll', { request })).linked;
  }
  override async forgetService(sid: number) {
    await this.request('DELETE', `api/services/${sid}`);
  }

  // ------------------------------------------------------------ library editing

  /** The server's MediaItem needs every field, including `editable`. */
  private media(m: MediaItem): MediaItem {
    return { ...m, editable: !!m.editable };
  }
  private pl(id: string, rest = '') {
    return `api/playlists/${encodeURIComponent(id)}${rest}`;
  }
  async addFavorite(item: MediaItem) {
    await this.post('api/favorites', { item: this.media(item) });
  }
  async removeFavorite(id: string) {
    await this.request('DELETE', `api/favorites/${encodeURIComponent(id)}`);
  }
  createPlaylist(title: string) {
    return this.request<LibraryItem>('POST', 'api/playlists', { title });
  }
  saveQueue(g: string, title: string) {
    return this.request<LibraryItem>('POST', `api/groups/${encodeURIComponent(g)}/queue/save`, { title });
  }
  addToPlaylist(id: string, what: PlaylistAddition) {
    return this.post(this.pl(id, '/add'), 'item' in what ? { item: this.media(what.item) } : { itemId: what.itemId });
  }
  playlistTracks(id: string) {
    return this.get<QueueItem[]>(this.pl(id, '/tracks'));
  }
  removeFromPlaylist(id: string, positions: number[]) {
    return this.post(this.pl(id, '/remove'), { positions });
  }
  moveInPlaylist(id: string, from: number, to: number) {
    return this.post(this.pl(id, '/move'), { from, to });
  }
  renamePlaylist(id: string, title: string) {
    return this.post(this.pl(id, '/rename'), { title });
  }
  async deletePlaylist(id: string) {
    await this.request('DELETE', this.pl(id));
  }
  servicePlaylists(sid: number) {
    return this.get<MediaItem[]>(`api/services/${sid}/playlists`);
  }
  createServicePlaylist(sid: number, title: string) {
    return this.request<MediaItem>('POST', `api/services/${sid}/playlists`, { title });
  }
  addToServicePlaylist(playlist: MediaItem, item: MediaItem) {
    return this.post(`api/services/${playlist.serviceId}/playlists/add`, { playlist: this.media(playlist), item: this.media(item) });
  }
  renameServicePlaylist(playlist: MediaItem, title: string) {
    return this.post(`api/services/${playlist.serviceId}/playlists/rename`, { playlist: this.media(playlist), title });
  }
  deleteServicePlaylist(playlist: MediaItem) {
    return this.post(`api/services/${playlist.serviceId}/playlists/delete`, { playlist: this.media(playlist) });
  }
}
