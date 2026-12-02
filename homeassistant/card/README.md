# Sonora Card

A complete Sonos controller as a Lovelace card — the Sonora design (player bar with the transport
always centered, Rooms popup with instant grouping checkboxes, room volumes with EQ, favorites,
Up Next, sleep timer and alarms) — driven by **Home Assistant's built-in Sonos integration**.
No add-on or extra service is needed.

| Phone (390 px) | Tablet (820 px) | Desktop (1400 px) |
| --- | --- | --- |
| ![](../screenshots/card-390-home.jpg) | ![](../screenshots/card-820-home.jpg) | ![](../screenshots/card-1400-rooms.jpg) |

## Requirements

- Home Assistant with the **Sonos** integration set up (Settings → Devices & services).
- The card finds every `media_player` entity of the `sonos` integration automatically, plus each
  speaker's `number.*_bass` / `*_treble` and `switch.*_loudness` / `*_night_sound` /
  `*_speech_enhancement` / `*_crossfade` entities and the `switch.sonos_alarm_*` entities.

## Install with HACS

[![Open your Home Assistant instance and open this repository in HACS.](https://my.home-assistant.io/badges/hacs_repository.svg)](https://my.home-assistant.io/redirect/hacs_repository/?owner=KevinThibaut89&repository=Sonora&category=plugin)

1. Click the button above (or in HACS: ⋮ → **Custom repositories** → add
   `https://github.com/KevinThibaut89/Sonora` with type **Dashboard**).
2. **Download** Sonora Card and reload the browser when asked. HACS registers the dashboard
   resource for you, and offers updates whenever a new release is published.

## Manual install

1. Copy `dist/sonora-card.js` to `/config/www/sonora-card.js` on your Home Assistant host.
2. Settings → Dashboards → ⋮ → **Resources** → **Add resource**:
   URL `/local/sonora-card.js?v=0.1.0`, type **JavaScript module**.
   (Enable *Advanced mode* in your user profile if the Resources menu is hidden.)
3. Reload the browser.

## Add the card

Edit a dashboard → **Add card** → search for **Sonora**, or add it in YAML:

```yaml
type: custom:sonora-card
```

All options are optional:

```yaml
type: custom:sonora-card
# Only these rooms (default: every Sonos speaker)
entities:
  - media_player.living_room
  - media_player.beam
  - media_player.bedroom
# Room selected the first time the card is opened
default_entity: media_player.living_room
# Card height in px (default 640). In a Panel view the card fills the screen.
height: 720
# Accent color (default #0a84ff)
accent: "#bf5af2"
# Background: artwork (default), blurred, midnight, aurora, ocean, sunset, forest, graphite, black
background: blurred
# Background dimming in percent, 0–70 (default 20)
dim: 30
# Glass: frosted (default) or clear
glass: clear
```

The look options are starting values. The palette button next to Up Next changes them on the
spot, and that choice is remembered in each browser.

Tip: the card shines in a **Panel** view (one card, full screen) or a **Sections** view, where it
takes the full width. It adapts from 360 px phones to wide desktop screens.

## What works, and how it degrades

The card uses only the stock services and attributes of the Sonos integration, so a few things
the Sonora app and add-on can do are not available here. Those controls are hidden rather than
shown disabled.

| Feature | Card (built-in integration) | Add-on |
| --- | --- | --- |
| Play/pause/next/previous/seek, shuffle/repeat | ✓ `media_player.*` | ✓ |
| Group/ungroup rooms (Rooms popup) | ✓ `media_player.join` / `unjoin` | ✓ |
| Group volume | ✓ computed: every room is scaled by the same factor (HA has no group volume) | ✓ native |
| Room volume, mute | ✓ | ✓ |
| Bass, treble, loudness, night sound, speech enhancement | ✓ via `number.*` / `switch.*` entities; hidden when the entity is missing | ✓ |
| Crossfade | ✓ `switch.*_crossfade` | ✓ |
| Switch to TV / line-in | ✓ `media_player.select_source` | ✓ |
| Sonos Favorites | ✓ `media_player/browse_media` | ✓ |
| Play Now / Play Next / Add to Queue for favorites | ✗ HA always replaces the queue when playing a favorite, so only *Play* is offered | ✓ |
| Sonos Playlists | ✗ not exposed by HA's media browser (save them as Sonos Favorites instead) | ✓ |
| Up Next queue | ✓ `sonos.get_queue` (titles and artists; no artwork/durations), play & remove items with `sonos.play_queue` / `sonos.remove_from_queue`, `media_player.clear_playlist` | ✓ with artwork |
| Sleep timer | ✓ set / turn off with `sonos.set_sleep_timer` / `sonos.clear_sleep_timer`; the remaining time isn't reported by HA | ✓ with countdown |
| Alarms | ✓ list, switch on/off, edit time, volume and *include grouped rooms* (`sonos.update_alarm`); days, room, sound and duration are read-only; creating and deleting alarms isn't possible | ✓ full editor |
| Music-service search | ✗ | ✓ |
| Edit Home: press and hold a tile, then reorder (drag) and hide sections, reorder tiles | ✓ stored in the browser, per card | ✓ stored in the browser |
| Add / remove Sonos Favorites | ✗ the integration has no service for it | ✓ add from search results, remove from the tile menu or in edit mode |
| Create, rename and delete Sonos playlists; add, remove and reorder their songs; save the queue as a playlist | ✗ | ✓ |
| Your own playlists on music services (e.g. TIDAL): add songs, create, rename, delete | ✗ | ✓ where the service allows it |

Other notes:

- Album art comes from `entity_picture` (proxied by Home Assistant). Favorite thumbnails that
  point at a speaker over plain HTTP can't load on an HTTPS dashboard; a colored placeholder is
  shown instead.
- If the entity registry isn't available (very old Home Assistant), the card falls back to
  entity-id suffixes (`number.<room>_bass`, `switch.<room>_night_sound`, …).

## Development

```bash
cd homeassistant
npm install
npm run build -w card        # → card/dist/sonora-card.js
npm run dev -w card          # mock Home Assistant at http://localhost:5175/dev/index.html
```

`dev/mock-hass.ts` is a stand-in `hass` object with five rooms (Bathroom, Beam, Bedroom,
Hobby Room, Living Room) shaped like the real integration; service calls change its state, so the
whole card can be exercised without speakers. `dev/dist.html` loads the built bundle instead of
the sources.
