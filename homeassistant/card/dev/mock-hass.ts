// A stand-in for Home Assistant's `hass` object with five Sonos rooms, shaped like the real
// Sonos integration (entity ids, attributes, registry entries, services, websocket commands).
// Service calls mutate the mock state, so the card can be exercised without any speakers.
import type { BrowseMediaNode, HassEntityState, HomeAssistant } from '../src/ha-types';

// ------------------------------------------------------------------ artwork (generated, no assets)

function art(c1: string, c2: string, shape: 'sun' | 'waves' | 'rings' | 'grid' | 'bars' | 'drop' = 'sun'): string {
  const shapes: Record<string, string> = {
    sun: `<circle cx="300" cy="250" r="120" fill="${c2}" opacity=".85"/><rect x="0" y="380" width="600" height="220" fill="#000" opacity=".25"/>`,
    waves: [0, 1, 2, 3, 4].map((i) => `<path d="M0 ${300 + i * 50} Q150 ${250 + i * 50} 300 ${300 + i * 50} T600 ${300 + i * 50} V600 H0Z" fill="${c2}" opacity="${0.18 + i * 0.12}"/>`).join(''),
    rings: [220, 170, 120, 70].map((r, i) => `<circle cx="300" cy="300" r="${r}" fill="none" stroke="${c2}" stroke-width="22" opacity="${0.35 + i * 0.18}"/>`).join(''),
    grid: [0, 1, 2].flatMap((x) => [0, 1, 2].map((y) => `<rect x="${60 + x * 170}" y="${60 + y * 170}" width="140" height="140" rx="28" fill="${c2}" opacity="${0.25 + ((x + y) % 3) * 0.25}"/>`)).join(''),
    bars: [0, 1, 2, 3, 4, 5, 6].map((i) => `<rect x="${70 + i * 68}" y="${300 - ((i * 53) % 160)}" width="40" height="${140 + ((i * 53) % 160) * 2}" rx="20" fill="${c2}" opacity=".8"/>`).join(''),
    drop: `<path d="M300 90 C380 220 450 300 450 380 A150 150 0 0 1 150 380 C150 300 220 220 300 90Z" fill="${c2}" opacity=".85"/>`,
  };
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 600"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${c1}"/><stop offset="1" stop-color="#111"/></linearGradient></defs><rect width="600" height="600" fill="url(#g)"/>${shapes[shape]}</svg>`;
  return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
}

const ALBUM_ART = art('#ff7a45', '#ffd166', 'sun');
const RADIO_ART = art('#2b5876', '#4ecdc4', 'waves');

interface MockTrack {
  title: string;
  artist: string;
  album: string;
  duration: number;
}
const QUEUE: MockTrack[] = [
  ['Harbor Lights', 'Neon Harbor', 'Afterglow', 214],
  ['Glass Avenue', 'Neon Harbor', 'Afterglow', 247],
  ['Static Bloom', 'Neon Harbor', 'Afterglow', 198],
  ['Paper Moons', 'Neon Harbor', 'Afterglow', 232],
  ['Low Tide', 'Neon Harbor', 'Afterglow', 265],
  ['Northbound', 'Neon Harbor', 'Afterglow', 221],
  ['Satellite Hearts', 'Neon Harbor', 'Afterglow', 239],
  ['Afterglow', 'Neon Harbor', 'Afterglow', 301],
  ['Coral', 'Juniper Fields', 'Slow Seasons', 188],
  ['Evergreen', 'Juniper Fields', 'Slow Seasons', 205],
  ['Lanterns', 'Juniper Fields', 'Slow Seasons', 244],
  ['Driftwood', 'Juniper Fields', 'Slow Seasons', 236],
].map(([title, artist, album, duration]) => ({ title, artist, album, duration }) as MockTrack);

// ------------------------------------------------------------------ rooms

interface Room {
  key: string;
  name: string;
  model: string;
  sources: string[];
  volume: number;
  bass: number;
  treble: number;
  ht?: boolean;
}
const ROOMS: Room[] = [
  { key: 'bathroom', name: 'Bathroom', model: 'Era 100', sources: [], volume: 0.18, bass: 2, treble: 1 },
  { key: 'beam', name: 'Beam', model: 'Beam', sources: ['TV'], volume: 0.32, bass: 3, treble: 0, ht: true },
  { key: 'bedroom', name: 'Bedroom', model: 'One SL', sources: [], volume: 0.12, bass: 0, treble: 0 },
  { key: 'hobby_room', name: 'Hobby Room', model: 'Five', sources: ['Line-in'], volume: 0.24, bass: -1, treble: 2 },
  { key: 'living_room', name: 'Living Room', model: 'Era 300', sources: [], volume: 0.36, bass: 4, treble: 1 },
];

const FEATURES = 1 | 2 | 4 | 8 | 16 | 32 | 512 | 2048 | 4096 | 8192 | 16384 | 32768 | 131072 | 262144 | 524288 | 1048576 | 2097152 | 4194304;

function now() {
  return new Date().toISOString();
}

export function createMockHass(onChange: (hass: HomeAssistant) => void): HomeAssistant {
  const states: Record<string, HassEntityState> = {};
  const entities: NonNullable<HomeAssistant['entities']> = {};
  const devices: NonNullable<HomeAssistant['devices']> = {};
  let queueIndex = 2; // 0-based, playing "Static Bloom"

  const set = (id: string, state: string, attributes: Record<string, any>) => {
    const prev = states[id];
    states[id] = { entity_id: id, state, attributes, last_changed: prev?.state === state ? prev.last_changed : now(), last_updated: now() };
  };
  const patch = (id: string, attrs: Record<string, any>, state?: string) => {
    const prev = states[id];
    set(id, state ?? prev.state, { ...prev.attributes, ...attrs });
  };
  const reg = (id: string, device: string, translation_key?: string, category?: string) => {
    entities[id] = { entity_id: id, device_id: device, platform: 'sonos', translation_key: translation_key ?? null, entity_category: category ?? null };
  };

  for (const r of ROOMS) {
    const dev = `dev_${r.key}`;
    devices[dev] = { id: dev, name: r.name, model: r.model, manufacturer: 'Sonos' };
    const mp = `media_player.${r.key}`;
    reg(mp, dev);
    set(mp, 'idle', {
      friendly_name: r.name,
      volume_level: r.volume,
      is_volume_muted: false,
      group_members: [mp],
      shuffle: false,
      repeat: 'off',
      source_list: r.sources,
      supported_features: FEATURES,
      device_class: 'speaker',
    });
    for (const [k, v] of [
      ['bass', r.bass],
      ['treble', r.treble],
    ] as const) {
      const id = `number.${r.key}_${k}`;
      reg(id, dev, k, 'config');
      set(id, String(v), { min: -10, max: 10, step: 1, friendly_name: `${r.name} ${k[0].toUpperCase() + k.slice(1)}` });
    }
    const sw = (suffix: string, key: string, on: boolean) => {
      const id = `switch.${r.key}_${suffix}`;
      reg(id, dev, key, 'config');
      set(id, on ? 'on' : 'off', { friendly_name: `${r.name} ${suffix.replace(/_/g, ' ')}` });
    };
    sw('loudness', 'loudness', true);
    sw('crossfade', 'cross_fade', false);
    if (r.ht) {
      sw('night_sound', 'night_mode', false);
      sw('speech_enhancement', 'dialog_level', true);
    }
  }

  // Group 1: Living Room + Bathroom + Hobby Room playing the queue.
  const lr = 'media_player.living_room';
  const group1 = [lr, 'media_player.bathroom', 'media_player.hobby_room'];
  const playQueueTrack = (i: number, state = 'playing', position = 0) => {
    queueIndex = (i + QUEUE.length) % QUEUE.length;
    const t = QUEUE[queueIndex];
    for (const m of group1)
      patch(
        m,
        {
          media_title: t.title,
          media_artist: t.artist,
          media_album_name: t.album,
          media_duration: t.duration,
          media_position: position,
          media_position_updated_at: now(),
          media_content_id: `x-sonos-http:track%2f${1000 + queueIndex}.flac?sid=174`,
          media_content_type: 'music',
          entity_picture: queueIndex < 8 ? ALBUM_ART : art('#3a7d44', '#c6f6d5', 'drop'),
          queue_position: queueIndex + 1,
          queue_size: QUEUE.length,
        },
        state,
      );
  };
  for (const m of group1) patch(m, { group_members: group1 });
  playQueueTrack(2, 'playing', 74);

  // Group 2: Beam playing radio.
  patch(
    'media_player.beam',
    {
      media_title: 'Coastline (Live)',
      media_artist: 'Mara Lin',
      media_channel: 'Lounge FM • Evening Mix',
      media_content_id: 'x-sonosapi-stream:s123456?sid=254&flags=8224&sn=0',
      media_content_type: 'music',
      entity_picture: RADIO_ART,
      media_position: null,
    },
    'playing',
  );
  // Bedroom: idle, alone.

  // Alarms (switch entities attached to the speaker's device).
  const alarm = (n: number, dev: string, time: string, recurrence: string, on: boolean, volume: number) => {
    const id = `switch.sonos_alarm_${n}`;
    reg(id, dev, undefined, 'config');
    set(id, on ? 'on' : 'off', {
      friendly_name: `Sonos Alarm ${n}`,
      alarm_id: String(n),
      time,
      volume,
      duration: '01:00:00',
      recurrence,
      include_linked_zones: false,
      play_mode: 'NORMAL',
      scheduled_today: true,
      icon: 'mdi:alarm',
    });
  };
  alarm(12, 'dev_bedroom', '07:00:00', 'WEEKDAYS', true, 0.22);
  alarm(15, 'dev_living_room', '09:30:00', 'WEEKENDS', false, 0.3);
  alarm(21, 'dev_bathroom', '06:45:00', 'ON_135', true, 0.18);

  // ------------------------------------------------------------------ favorites

  const fav = (id: number, title: string, thumb: string | null): BrowseMediaNode => ({
    title,
    media_class: 'track',
    media_content_type: 'favorite_item_id',
    media_content_id: `FV:2/${id}`,
    can_play: true,
    can_expand: false,
    thumbnail: thumb,
  });
  const FOLDERS: Record<string, { title: string; items: BrowseMediaNode[] }> = {
    'object.container.playlistContainer': {
      title: 'Playlists',
      items: [
        fav(3, 'Sunday Morning', art('#f6d365', '#fda085', 'sun')),
        fav(4, 'Deep Focus', art('#30cfd0', '#330867', 'grid')),
        fav(5, 'Night Drive', art('#5f2c82', '#49a09d', 'bars')),
        fav(6, 'Kitchen Disco', null),
        fav(9, 'Rainy Day Jazz', art('#4b6cb7', '#a1c4fd', 'drop')),
      ],
    },
    'object.container.album.musicAlbum': {
      title: 'Albums',
      items: [fav(7, 'Afterglow', ALBUM_ART), fav(8, 'Slow Seasons', art('#3a7d44', '#c6f6d5', 'drop')), fav(10, 'Paper Cities', null)],
    },
    'object.item.audioItem.audioBroadcast': {
      title: 'Radio',
      items: [fav(11, 'Lounge FM', RADIO_ART), fav(12, 'City Jazz Radio', art('#e65c00', '#f9d423', 'rings')), fav(13, 'Morning News', null)],
    },
  };

  // ------------------------------------------------------------------ services

  const groupOf = (id: string) => states[id]?.attributes.group_members as string[];
  const setMembers = (coord: string, members: string[]) => {
    const src = states[coord].attributes;
    for (const m of members) {
      const copy = { ...src };
      delete copy.friendly_name;
      delete copy.volume_level;
      delete copy.is_volume_muted;
      delete copy.source_list;
      patch(m, { ...copy, group_members: members }, states[coord].state);
    }
  };

  const hass: HomeAssistant = {
    states,
    entities,
    devices,
    hassUrl: (p = '') => p,
    async callService(domain, service, data = {}, target) {
      const ids = ([] as string[]).concat(target?.entity_id ?? (data.entity_id as string) ?? []);
      console.info('[mock hass] service', `${domain}.${service}`, ids, data);
      for (const id of ids) handle(domain, service, id, data);
      emit();
      return { context: { id: 'mock' } };
    },
    async callWS<T>(msg: Record<string, unknown>): Promise<T> {
      await new Promise((r) => setTimeout(r, 60));
      if (msg.type === 'media_player/browse_media') {
        if (msg.media_content_type === 'favorites') {
          return {
            title: 'Favorites',
            media_content_type: 'favorites',
            media_content_id: '',
            can_play: false,
            can_expand: true,
            children: Object.entries(FOLDERS).map(([id, f]) => ({
              title: f.title,
              media_content_type: 'favorites_folder',
              media_content_id: id,
              can_play: false,
              can_expand: true,
            })),
          } as T;
        }
        if (msg.media_content_type === 'favorites_folder') {
          const f = FOLDERS[msg.media_content_id as string];
          return { title: f.title, media_content_type: 'favorites_folder', media_content_id: msg.media_content_id, can_play: false, can_expand: true, children: f.items } as T;
        }
        throw new Error('Unknown media');
      }
      if (msg.type === 'call_service' && msg.domain === 'sonos' && msg.service === 'get_queue') {
        const id = (msg.target as { entity_id: string }).entity_id;
        const inGroup1 = groupOf(id)?.includes(lr);
        const items = inGroup1
          ? QUEUE.map((t) => ({ media_title: t.title, media_album_name: t.album, media_artist: t.artist, media_content_id: 'x-sonos-http:…' }))
          : [];
        return { context: { id: 'mock' }, response: { [id]: items } } as T;
      }
      throw new Error(`mock: unsupported ${String(msg.type)}`);
    },
  };

  function handle(domain: string, service: string, id: string, data: Record<string, any>) {
    const st = states[id];
    if (!st) return;
    const members = st.attributes.group_members as string[] | undefined;
    const all = members ?? [id];
    switch (`${domain}.${service}`) {
      case 'media_player.media_play':
      case 'media_player.media_pause':
      case 'media_player.media_play_pause': {
        const playing = service === 'media_play' ? true : service === 'media_pause' ? false : st.state !== 'playing';
        const a = st.attributes;
        const pos = a.media_position != null && st.state === 'playing' ? a.media_position + (Date.now() - Date.parse(a.media_position_updated_at)) / 1000 : a.media_position;
        for (const m of all) patch(m, { media_position: pos, media_position_updated_at: now() }, playing ? 'playing' : 'paused');
        break;
      }
      case 'media_player.media_next_track':
        if (all.includes(lr)) playQueueTrack(queueIndex + 1);
        break;
      case 'media_player.media_previous_track':
        if (all.includes(lr)) playQueueTrack(queueIndex - 1);
        break;
      case 'media_player.media_seek':
        for (const m of all) patch(m, { media_position: data.seek_position, media_position_updated_at: now() });
        break;
      case 'media_player.volume_set':
        patch(id, { volume_level: data.volume_level });
        break;
      case 'media_player.volume_mute':
        patch(id, { is_volume_muted: data.is_volume_muted });
        break;
      case 'media_player.shuffle_set':
        for (const m of all) patch(m, { shuffle: data.shuffle });
        break;
      case 'media_player.repeat_set':
        for (const m of all) patch(m, { repeat: data.repeat });
        break;
      case 'media_player.join': {
        const add = data.group_members as string[];
        for (const a of add) {
          const old = groupOf(a).filter((x) => x !== a);
          if (old.length) setMembers(old[0], old);
        }
        setMembers(id, [...new Set([...(members ?? [id]), ...add])]);
        break;
      }
      case 'media_player.unjoin': {
        const rest = (members ?? [id]).filter((x) => x !== id);
        if (rest.length) setMembers(rest[0] === id ? rest[1] : rest[0], rest);
        patch(id, { group_members: [id], media_title: undefined, media_artist: undefined, media_album_name: undefined, media_channel: undefined, entity_picture: undefined, queue_position: undefined, media_duration: undefined }, 'idle');
        break;
      }
      case 'media_player.play_media': {
        const f = Object.values(FOLDERS).flatMap((x) => x.items).find((x) => x.media_content_id === data.media_content_id);
        if (!f) break;
        const radio = FOLDERS['object.item.audioItem.audioBroadcast'].items.includes(f);
        for (const m of all)
          patch(
            m,
            radio
              ? { media_title: f.title, media_artist: undefined, media_channel: f.title, media_album_name: undefined, entity_picture: f.thumbnail, media_duration: undefined, queue_position: undefined, media_content_id: 'x-sonosapi-stream:x' }
              : { media_title: f.title, media_artist: 'Various Artists', media_channel: undefined, media_album_name: f.title, entity_picture: f.thumbnail, media_duration: 200, media_position: 0, media_position_updated_at: now(), queue_position: 1, queue_size: 12, media_content_id: 'x-sonos-http:x' },
            'playing',
          );
        break;
      }
      case 'media_player.select_source':
        patch(id, { source: data.source, media_title: data.source === 'TV' ? 'TV' : 'Line-in', media_artist: undefined, media_channel: undefined, entity_picture: undefined, media_duration: undefined, queue_position: undefined }, 'playing');
        break;
      case 'media_player.clear_playlist':
        break;
      case 'switch.turn_on':
      case 'switch.turn_off':
        set(id, service === 'turn_on' ? 'on' : 'off', st.attributes);
        break;
      case 'number.set_value':
        set(id, String(data.value), st.attributes);
        break;
      case 'sonos.play_queue':
        playQueueTrack(data.queue_position);
        break;
      case 'sonos.update_alarm': {
        const sw = `switch.sonos_alarm_${data.alarm_id}`;
        if (states[sw])
          set(sw, data.enabled === false ? 'off' : data.enabled ? 'on' : states[sw].state, {
            ...states[sw].attributes,
            ...(data.time ? { time: data.time } : {}),
            ...(data.volume != null ? { volume: data.volume } : {}),
            ...(data.include_linked_zones != null ? { include_linked_zones: data.include_linked_zones } : {}),
          });
        break;
      }
    }
  }

  // HA hands cards a new `hass` object (and new state objects for changed entities) on every change.
  function emit() {
    onChange({ ...hass, states: { ...states } });
  }

  return { ...hass, states: { ...states } };
}
