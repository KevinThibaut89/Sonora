import {
  BaseSource,
  emptyHousehold,
  type Alarm,
  type Capabilities,
  type EqSetting,
  type Household,
  type LibraryItem,
  type OfflinePlayer,
  type PlaybackState,
  type Player,
  type QueueAction,
  type QueueItem,
  type RepeatMode,
  type RoomGroup,
  type SonosSource,
  type SourceKind,
  type Track,
} from '@sonora/web';
import type { BrowseMediaNode, HassEntityState, HomeAssistant } from './ha-types';

// MediaPlayerEntityFeature bits.
const SEEK = 2;
const PREVIOUS_TRACK = 16;
const NEXT_TRACK = 32;

const RADIO_PREFIXES = ['x-sonosapi-stream:', 'x-sonosapi-radio:', 'x-rincon-mp3radio:', 'x-sonosapi-hls:', 'x-sonosapi-hls-static:', 'hls-radio:', 'aac:'];
const RADIO_CLASS = 'object.item.audioItem.audioBroadcast';
const LINE_IN_PREFIX = 'sonora-line-in:';

/** Sound-setting entities of one speaker, found through the entity registry. */
interface Extras {
  bass?: string;
  treble?: string;
  loudness?: string;
  nightMode?: string;
  speech?: string;
  crossfade?: string;
}

const EXTRA_KEYS: [keyof Extras, string, string[], string[]][] = [
  // [field, domain, translation keys, entity-id suffixes (fallback)]
  ['bass', 'number', ['bass'], ['_bass']],
  ['treble', 'number', ['treble'], ['_treble']],
  ['loudness', 'switch', ['loudness'], ['_loudness']],
  ['nightMode', 'switch', ['night_mode', 'night_sound'], ['_night_sound', '_night_mode']],
  ['speech', 'switch', ['dialog_level', 'speech_enhancement'], ['_speech_enhancement', '_dialog_level']],
  ['crossfade', 'switch', ['cross_fade', 'crossfade'], ['_crossfade', '_cross_fade']],
];

/**
 * Home Assistant's built-in Sonos integration as a SonosSource: no add-on needed.
 * Reads `media_player.*` entities of the `sonos` platform (plus their number/switch helpers and
 * alarm switches) and calls the stock media_player / sonos services.
 */
export class HassSource extends BaseSource implements SonosSource {
  readonly caps: Capabilities = {
    search: false,
    crossfade: true,
    queueDetails: false, // sonos.get_queue returns titles/artists only
    queueActions: false, // HA always replaces the queue when playing a favorite
    sleepTimerRemaining: false, // not exposed by the integration
    alarms: true,
    alarmCreate: false,
    alarmDelete: false,
    alarmFields: { days: false, room: false, sound: false, duration: false, shuffle: false, volume: true, includeGroupedRooms: true },
    tv: true,
    lineIn: true,
    playlists: false, // Sonos playlists aren't browsable through HA's media browser
    editFavorites: false, // the integration can't add or remove Sonos Favorites
    editPlaylists: false, // nor create or edit Sonos playlists
    servicePlaylists: false,
    library: false, // HA's media browser doesn't reach music-service collections
  };

  household: Household = emptyHousehold();
  private hass?: HomeAssistant;
  private players: string[] = [];
  private extras = new Map<string, Extras>();
  private alarmEntities: string[] = [];
  private lastStates = new Map<string, HassEntityState | undefined>();
  private throttles = new Map<string, { timer?: number; pending?: () => Promise<unknown>; last: number }>();

  constructor(private entityFilter?: string[]) {
    super();
  }

  /** Feed every new `hass` object here; emits when a relevant entity changed. */
  update(hass: HomeAssistant) {
    const first = !this.hass;
    const registryChanged = this.hass?.entities !== hass.entities || this.hass?.devices !== hass.devices;
    this.hass = hass;
    if (first || registryChanged) this.index();
    let changed = first || registryChanged;
    const relevant = [...this.players, ...this.alarmEntities, ...[...this.extras.values()].flatMap((e) => Object.values(e) as string[])];
    for (const id of relevant) {
      const s = hass.states[id];
      if (this.lastStates.get(id) !== s) {
        changed = true;
        this.lastStates.set(id, s);
      }
    }
    if (!changed) return;
    const alarmsChanged = this.alarmEntities.some((id) => this.lastAlarmStates.get(id) !== hass.states[id]);
    if (alarmsChanged) for (const id of this.alarmEntities) this.lastAlarmStates.set(id, hass.states[id]);
    this.household = this.build();
    this.emit({ type: 'household', household: this.household });
    if (alarmsChanged && !first) this.emit({ type: 'alarms' });
  }
  private lastAlarmStates = new Map<string, HassEntityState | undefined>();

  // ------------------------------------------------------------------ discovery

  private index() {
    const h = this.hass!;
    const reg = h.entities;
    const isSonos = (id: string) => (reg ? reg[id]?.platform === 'sonos' : true);
    let players = Object.keys(h.states).filter((id) => id.startsWith('media_player.') && isSonos(id));
    if (!reg) players = players.filter((id) => 'group_members' in (h.states[id]?.attributes ?? {}));
    if (this.entityFilter?.length) players = players.filter((id) => this.entityFilter!.includes(id));
    // Stable order: by room name, like the Sonos app.
    players.sort((a, b) => this.playerName(a).localeCompare(this.playerName(b)));
    this.players = players;

    this.extras.clear();
    const all = Object.keys(h.states);
    for (const p of players) {
      const dev = reg?.[p]?.device_id;
      const base = p.slice('media_player.'.length);
      const e: Extras = {};
      for (const [field, domain, keys, suffixes] of EXTRA_KEYS) {
        let found: string | undefined;
        if (reg && dev) {
          found = all.find((id) => id.startsWith(domain + '.') && reg[id]?.device_id === dev && reg[id]?.platform === 'sonos' && keys.includes(reg[id]?.translation_key ?? ''));
        }
        found ??= suffixes.map((s) => `${domain}.${base}${s}`).find((id) => id in h.states);
        if (found) e[field] = found;
      }
      this.extras.set(p, e);
    }
    this.alarmEntities = all.filter((id) => id.startsWith('switch.') && isSonos(id) && h.states[id]?.attributes?.alarm_id != null);
  }

  private playerName(id: string): string {
    const h = this.hass!;
    const dev = h.entities?.[id]?.device_id;
    const d = dev ? h.devices?.[dev] : undefined;
    return d?.name_by_user || d?.name || h.states[id]?.attributes?.friendly_name || id;
  }

  private playerForDevice(deviceId?: string | null): string | undefined {
    if (!deviceId) return undefined;
    return this.players.find((p) => this.hass!.entities?.[p]?.device_id === deviceId);
  }

  // ------------------------------------------------------------------ model

  private num(id?: string): number | undefined {
    const v = id ? parseFloat(this.hass!.states[id]?.state ?? '') : NaN;
    return Number.isFinite(v) ? v : undefined;
  }
  private on(id?: string): boolean | null {
    if (!id) return null;
    const s = this.hass!.states[id]?.state;
    return s === 'on' ? true : s === 'off' ? false : null;
  }

  private build(): Household {
    const h = this.hass!;
    const offline: OfflinePlayer[] = [];
    const players: Player[] = [];
    for (const id of this.players) {
      const st = h.states[id];
      const dev = h.entities?.[id]?.device_id;
      const model = (dev && h.devices?.[dev]?.model) || '';
      if (!st || st.state === 'unavailable' || st.state === 'unknown') {
        offline.push({ id, name: this.playerName(id), model });
        continue;
      }
      const a = st.attributes;
      const x = this.extras.get(id) ?? {};
      const sources: string[] = a.source_list ?? [];
      players.push({
        id,
        name: this.playerName(id),
        ip: '',
        model,
        icon: '',
        groupId: '',
        isCoordinator: false,
        hasTvInput: sources.includes('TV'),
        hasLineIn: sources.includes('Line-in'),
        volume: Math.round((a.volume_level ?? 0) * 100),
        muted: !!a.is_volume_muted,
        bass: Math.round(this.num(x.bass) ?? 0),
        treble: Math.round(this.num(x.treble) ?? 0),
        loudness: this.on(x.loudness) ?? false,
        nightMode: this.on(x.nightMode),
        speechEnhancement: this.on(x.speech),
        hasBass: !!x.bass,
        hasTreble: !!x.treble,
        hasLoudness: !!x.loudness,
      });
    }
    const known = new Set(players.map((p) => p.id));
    const groups: RoomGroup[] = [];
    const assigned = new Set<string>();
    // Coordinators list themselves first in group_members.
    for (const p of players) {
      const gm: string[] = h.states[p.id].attributes.group_members ?? [p.id];
      if (gm.length && gm[0] !== p.id) continue;
      const members = [p.id, ...gm.filter((m) => m !== p.id && known.has(m) && !assigned.has(m))];
      members.forEach((m) => assigned.add(m));
      groups.push(this.group(p, members, players));
    }
    for (const p of players) if (!assigned.has(p.id)) groups.push(this.group(p, [p.id], players));
    for (const g of groups)
      for (const m of g.memberIds) {
        const pl = players.find((x) => x.id === m)!;
        pl.groupId = g.id;
        pl.isCoordinator = m === g.coordinatorId;
      }
    return {
      status: players.length ? 'connected' : this.players.length ? 'unreachable' : 'searching',
      offline,
      liveEvents: true,
      groups,
      players,
    };
  }

  private group(coord: Player, memberIds: string[], players: Player[]): RoomGroup {
    const st = this.hass!.states[coord.id];
    const a = st.attributes;
    const members = memberIds.map((m) => players.find((p) => p.id === m)!).filter(Boolean);
    const contentId: string = a.media_content_id ?? '';
    const source: SourceKind =
      a.source === 'TV'
        ? 'tv'
        : a.source === 'Line-in'
          ? 'lineIn'
          : a.media_channel || RADIO_PREFIXES.some((p) => contentId.startsWith(p))
            ? 'radio'
            : a.queue_position != null || a.queue_size
              ? 'queue'
              : a.media_title
                ? 'stream'
                : 'nothing';
    const title: string | undefined = a.media_title ?? a.media_channel ?? (source === 'tv' ? 'TV' : source === 'lineIn' ? 'Line-In' : undefined);
    const track: Track | null = title
      ? {
          title,
          artist: a.media_artist ?? null,
          album: a.media_album_name ?? null,
          artUrl: a.entity_picture ?? null,
          durationSecs: Math.round(a.media_duration ?? 0),
          uri: contentId || source,
          station: a.media_channel ?? null,
        }
      : null;
    const features: number = a.supported_features ?? 0;
    const playback: PlaybackState =
      st.state === 'playing' ? 'playing' : st.state === 'paused' ? 'paused' : st.state === 'buffering' ? 'transitioning' : 'stopped';
    const x = this.extras.get(coord.id) ?? {};
    const updated = a.media_position_updated_at ? Date.parse(a.media_position_updated_at) : Date.now();
    const name = members.length > 1 ? `${coord.name} + ${members.length - 1}` : coord.name;
    return {
      id: coord.id,
      coordinatorId: coord.id,
      name,
      memberIds,
      playback,
      track,
      nextTrack: null,
      positionSecs: a.media_position ?? 0,
      positionTimestampMs: Number.isFinite(updated) ? updated : Date.now(),
      queuePosition: source === 'queue' ? (a.queue_position ?? 0) : 0,
      queueLength: a.queue_size ?? 0,
      source,
      shuffle: !!a.shuffle,
      repeat: (a.repeat === 'all' || a.repeat === 'one' ? a.repeat : 'off') as RepeatMode,
      crossfade: this.on(x.crossfade) ?? false,
      volume: Math.round(members.reduce((s, p) => s + p.volume, 0) / Math.max(1, members.length)),
      muted: members.length > 0 && members.every((p) => p.muted),
      canSeek: !!(features & SEEK) && (track?.durationSecs ?? 0) > 0 && source === 'queue',
      canSkip: !!(features & (NEXT_TRACK | PREVIOUS_TRACK)) && source === 'queue',
      sleepTimerRemainingSecs: null,
    };
  }

  // ------------------------------------------------------------------ helpers

  artUrl(url: string | null | undefined): string | undefined {
    if (!url) return undefined;
    // entity_picture and proxied thumbnails are HA-relative paths.
    if (url.startsWith('/')) return this.hass?.hassUrl ? this.hass.hassUrl(url) : url;
    // Speaker-hosted http art can't load on an https dashboard; let the placeholder show instead.
    if (url.startsWith('http://') && location.protocol === 'https:') return undefined;
    return url;
  }

  private call(domain: string, service: string, data: Record<string, unknown> = {}, entity?: string | string[]) {
    return this.hass!.callService(domain, service, data, entity ? { entity_id: entity } : undefined).then(() => undefined);
  }
  private mp(service: string, entity: string | string[], data: Record<string, unknown> = {}) {
    return this.call('media_player', service, data, entity);
  }

  /** Sends at most one call per key every 250 ms; the latest value always goes out. */
  private throttle(key: string, op: () => Promise<unknown>): Promise<void> {
    let t = this.throttles.get(key);
    if (!t) {
      t = { last: 0 };
      this.throttles.set(key, t);
    }
    const slot = t;
    const now = Date.now();
    if (now - slot.last >= 250 && !slot.timer) {
      slot.last = now;
      return op().then(() => undefined);
    }
    slot.pending = op;
    if (!slot.timer) {
      slot.timer = window.setTimeout(() => {
        slot.timer = undefined;
        slot.last = Date.now();
        const p = slot.pending;
        slot.pending = undefined;
        p?.();
      }, Math.max(0, 250 - (now - slot.last)));
    }
    return Promise.resolve();
  }

  private groupOf(groupId: string) {
    return this.household.groups.find((g) => g.id === groupId || g.coordinatorId === groupId);
  }

  // ------------------------------------------------------------------ transport

  play(g: string) {
    return this.mp('media_play', g);
  }
  pause(g: string) {
    return this.mp('media_pause', g);
  }
  togglePlayPause(g: string) {
    return this.mp('media_play_pause', g);
  }
  next(g: string) {
    return this.mp('media_next_track', g);
  }
  previous(g: string) {
    return this.mp('media_previous_track', g);
  }
  seek(g: string, seconds: number) {
    return this.mp('media_seek', g, { seek_position: Math.max(0, Math.round(seconds)) });
  }
  async setPlayMode(g: string, shuffle: boolean, repeat: RepeatMode) {
    const cur = this.groupOf(g);
    if (!cur || cur.shuffle !== shuffle) await this.mp('shuffle_set', g, { shuffle });
    if (!cur || cur.repeat !== repeat) await this.mp('repeat_set', g, { repeat });
  }
  override setCrossfade(g: string, enabled: boolean) {
    const sw = this.extras.get(g)?.crossfade;
    if (!sw) return Promise.reject(new Error('Crossfade switch not found for this room'));
    return this.call('switch', enabled ? 'turn_on' : 'turn_off', {}, sw);
  }

  // ------------------------------------------------------------------ volume & EQ

  setGroupVolume(g: string, volume: number) {
    const group = this.groupOf(g);
    if (!group) return Promise.resolve();
    const members = this.household.players.filter((p) => group.memberIds.includes(p.id));
    if (members.length <= 1) return this.setPlayerVolume(g, volume);
    // Like Sonos: scale every room by the same factor so their balance is kept.
    const avg = members.reduce((s, p) => s + p.volume, 0) / members.length;
    return this.throttle(`group:${g}`, () =>
      Promise.all(
        members.map((p) => {
          const v = avg > 0 ? (p.volume * volume) / avg : volume;
          return this.mp('volume_set', p.id, { volume_level: Math.max(0, Math.min(100, Math.round(v))) / 100 });
        }),
      ),
    );
  }
  setGroupMute(g: string, muted: boolean) {
    const group = this.groupOf(g);
    return Promise.all((group?.memberIds ?? [g]).map((id) => this.mp('volume_mute', id, { is_volume_muted: muted }))).then(() => undefined);
  }
  setPlayerVolume(p: string, volume: number) {
    return this.throttle(`player:${p}`, () => this.mp('volume_set', p, { volume_level: Math.max(0, Math.min(100, Math.round(volume))) / 100 }));
  }
  setPlayerMute(p: string, muted: boolean) {
    return this.mp('volume_mute', p, { is_volume_muted: muted });
  }
  setEq(p: string, s: EqSetting) {
    const x = this.extras.get(p) ?? {};
    const sw = (id: string | undefined, on: boolean) =>
      id ? this.call('switch', on ? 'turn_on' : 'turn_off', {}, id) : Promise.reject(new Error('Setting not available for this speaker'));
    if ('bass' in s) return x.bass ? this.call('number', 'set_value', { value: s.bass }, x.bass) : Promise.reject(new Error('Bass not available'));
    if ('treble' in s) return x.treble ? this.call('number', 'set_value', { value: s.treble }, x.treble) : Promise.reject(new Error('Treble not available'));
    if ('loudness' in s) return sw(x.loudness, s.loudness);
    if ('nightMode' in s) return sw(x.nightMode, s.nightMode);
    return sw(x.speech, s.speechEnhancement);
  }

  // ------------------------------------------------------------------ grouping

  join(p: string, g: string) {
    return this.mp('join', g, { group_members: [p] });
  }
  leave(p: string) {
    return this.mp('unjoin', p);
  }
  async setGroupMembers(g: string, ids: string[]) {
    const group = this.groupOf(g);
    const current = group?.memberIds ?? [g];
    const add = ids.filter((id) => !current.includes(id) && id !== g);
    const remove = current.filter((id) => !ids.includes(id) && id !== g);
    if (add.length) await this.mp('join', g, { group_members: add });
    if (remove.length) await this.mp('unjoin', remove);
  }

  // ------------------------------------------------------------------ library

  private browseTarget() {
    return this.household.groups[0]?.coordinatorId ?? this.players[0];
  }

  private browseHa(entity: string, type: string, id: string) {
    return this.hass!.callWS<BrowseMediaNode>({ type: 'media_player/browse_media', entity_id: entity, media_content_type: type, media_content_id: id });
  }

  async favorites(): Promise<LibraryItem[]> {
    const entity = this.browseTarget();
    if (!entity) return [];
    const out: LibraryItem[] = [];
    try {
      const root = await this.browseHa(entity, 'favorites', '');
      const folders = (root.children ?? []).filter((c) => c.media_content_type === 'favorites_folder');
      const lists = await Promise.all(folders.map((f) => this.browseHa(entity, 'favorites_folder', f.media_content_id).catch(() => null)));
      folders.forEach((f, i) => {
        const radio = f.media_content_id === RADIO_CLASS;
        const label = singular(f.title);
        for (const c of lists[i]?.children ?? []) {
          if (c.media_content_type !== 'favorite_item_id') continue;
          out.push({
            id: c.media_content_id,
            kind: 'favorite',
            title: c.title,
            subtitle: label,
            artUrl: c.thumbnail ?? null,
            isStream: radio,
            section: radio ? 'radio' : 'music',
          });
        }
      });
    } catch {
      // No favorites (HA omits the folder when there are none) or browsing unsupported.
    }
    out.sort((a, b) => a.title.localeCompare(b.title));
    // Line-in sources show up as Inputs, like Sonos favorites of the line-in kind.
    for (const p of this.household.players) {
      if (p.hasLineIn) out.push({ id: LINE_IN_PREFIX + p.id, kind: 'favorite', title: `${p.name} Line-In`, subtitle: 'Line-In', isStream: true, section: 'input' });
    }
    return out;
  }

  async playlists(): Promise<LibraryItem[]> {
    return [];
  }

  playItem(g: string, item: LibraryItem, _action: QueueAction) {
    if (item.id.startsWith(LINE_IN_PREFIX)) {
      const src = item.id.slice(LINE_IN_PREFIX.length);
      // HA can only switch a speaker to its own line-in; group it with the source room first.
      return src === g ? this.mp('select_source', g, { source: 'Line-in' }) : this.mp('select_source', src, { source: 'Line-in' });
    }
    return this.mp('play_media', g, { media_content_type: 'favorite_item_id', media_content_id: item.id });
  }

  // ------------------------------------------------------------------ queue

  async queue(g: string): Promise<QueueItem[]> {
    if (!this.hass) return [];
    const r = await this.hass.callWS<{ response?: Record<string, any[]> }>({
      type: 'call_service',
      domain: 'sonos',
      service: 'get_queue',
      target: { entity_id: g },
      return_response: true,
    });
    const list = r?.response?.[g] ?? Object.values(r?.response ?? {})[0] ?? [];
    return list.map((q: any, i: number) => ({
      position: i + 1,
      title: q.media_title ?? 'Unknown',
      artist: q.media_artist ?? null,
      album: q.media_album_name ?? null,
      artUrl: q.media_image_url ?? null,
      durationSecs: q.media_duration ?? 0,
    }));
  }
  playQueuePosition(g: string, position: number) {
    return this.call('sonos', 'play_queue', { queue_position: position - 1 }, g);
  }
  async removeQueuePosition(g: string, position: number) {
    await this.call('sonos', 'remove_from_queue', { queue_position: position - 1 }, g);
    this.emit({ type: 'queue', groupId: g });
  }
  clearQueue(g: string) {
    return this.mp('clear_playlist', g);
  }

  // ------------------------------------------------------------------ timers & alarms

  setSleepTimer(g: string, minutes: number) {
    return minutes > 0 ? this.call('sonos', 'set_sleep_timer', { sleep_time: minutes * 60 }, g) : this.call('sonos', 'clear_sleep_timer', {}, g);
  }

  async alarms(): Promise<Alarm[]> {
    const h = this.hass;
    if (!h) return [];
    return this.alarmEntities
      .map((id) => {
        const s = h.states[id];
        if (!s) return null;
        const a = s.attributes;
        const [hh, mm] = String(a.time ?? '00:00').split(':').map(Number);
        const [dh, dm] = String(a.duration ?? '01:00').split(':').map(Number);
        const { days, once } = parseRecurrence(String(a.recurrence ?? 'DAILY'));
        const room = this.playerForDevice(h.entities?.[id]?.device_id) ?? '';
        return {
          id: String(a.alarm_id),
          hour: hh || 0,
          minute: mm || 0,
          days,
          once,
          enabled: s.state === 'on',
          roomId: room,
          volume: Math.round((a.volume ?? 0) * 100),
          includeGroupedRooms: !!a.include_linked_zones,
          shuffle: String(a.play_mode ?? '').startsWith('SHUFFLE'),
          durationMins: (dh || 0) * 60 + (dm || 0),
          sourceTitle: '',
          programUri: '',
          programMetadata: '',
          entityId: id,
        } as Alarm & { entityId: string };
      })
      .filter((a): a is Alarm & { entityId: string } => !!a)
      .sort((a, b) => a.hour * 60 + a.minute - (b.hour * 60 + b.minute));
  }

  async saveAlarm(alarm: Alarm, _favoriteId?: string): Promise<Alarm[]> {
    const current = (await this.alarms()).find((a) => a.id === alarm.id) as (Alarm & { entityId: string }) | undefined;
    if (!current) throw new Error('This alarm no longer exists');
    const onlyEnabled =
      current.hour === alarm.hour &&
      current.minute === alarm.minute &&
      current.volume === alarm.volume &&
      current.includeGroupedRooms === alarm.includeGroupedRooms;
    if (onlyEnabled) {
      await this.call('switch', alarm.enabled ? 'turn_on' : 'turn_off', {}, current.entityId);
    } else {
      const numericId = parseInt(alarm.id.split(':').pop() ?? '', 10);
      if (!Number.isFinite(numericId)) throw new Error('This alarm can only be switched on or off here');
      const target = current.roomId || this.players[0];
      await this.call(
        'sonos',
        'update_alarm',
        {
          alarm_id: numericId,
          time: `${pad(alarm.hour)}:${pad(alarm.minute)}:00`,
          volume: Math.max(0, Math.min(1, alarm.volume / 100)),
          enabled: alarm.enabled,
          include_linked_zones: alarm.includeGroupedRooms,
        },
        target,
      );
    }
    // HA updates the switch a moment later; answer optimistically.
    const list = await this.alarms();
    return list.map((a) => (a.id === alarm.id ? { ...a, ...alarm } : a));
  }

  override playTv(p: string) {
    return this.mp('select_source', p, { source: 'TV' });
  }
  override playLineIn(g: string, src: string) {
    return this.mp('select_source', src === g ? g : src, { source: 'Line-in' });
  }
}

const pad = (n: number) => String(n).padStart(2, '0');

function singular(title: string): string {
  const map: Record<string, string> = { Playlists: 'Playlist', Albums: 'Album', Tracks: 'Track', Artists: 'Artist', Radio: 'Radio', Podcasts: 'Podcast', Genres: 'Genre', Composers: 'Composer' };
  return map[title] ?? title;
}

/** Sonos recurrence strings: DAILY, WEEKDAYS, WEEKENDS, ONCE, ON_0123456 (0 = Sunday). */
export function parseRecurrence(r: string): { days: number[]; once: boolean } {
  switch (r) {
    case 'DAILY':
      return { days: [0, 1, 2, 3, 4, 5, 6], once: false };
    case 'WEEKDAYS':
      return { days: [1, 2, 3, 4, 5], once: false };
    case 'WEEKENDS':
      return { days: [0, 6], once: false };
    case 'ONCE':
      return { days: [], once: true };
  }
  if (r.startsWith('ON_')) {
    const days = [...new Set([...r.slice(3)].map(Number).filter((d) => d >= 0 && d <= 6))];
    return { days, once: days.length === 0 };
  }
  return { days: [], once: false };
}
