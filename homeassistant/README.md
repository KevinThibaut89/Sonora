# Sonora for Home Assistant

Two ways to use Sonora in Home Assistant, sharing one web UI:

| | **Sonora Card** (`card/`) | **Sonora add-on** (`addon/sonora/`) |
| --- | --- | --- |
| What | `custom:sonora-card` dashboard card | Sidebar panel (ingress) |
| Talks to | Home Assistant's built-in **Sonos integration** | Your speakers directly, via `sonora-server` (Rust) |
| Needs | HACS or a JS resource | Home Assistant OS / Supervised |
| Extras | — | Music-service search, Sonos playlists, editing favorites and playlists, queue actions, full alarm editor, sleep-timer countdown, queue artwork |

```
homeassistant/
├── web/                 shared UI (TypeScript + Lit) — SonosSource interface, ServerSource, <sonora-app>
│   ├── src/model.ts       JSON shapes of the Rust core's models
│   ├── src/source.ts      SonosSource + Capabilities (what a backend can do)
│   ├── src/server-source.ts  REST + Server-Sent Events client for sonora-server
│   ├── src/store.ts       UI state (selected room, library, queue, alarms, errors)
│   └── src/ui/            player bar, rooms, room volumes + EQ, timer & alarms, home, queue, now playing, search
├── card/                custom:sonora-card — HassSource (built-in Sonos integration), editor, HACS files
│   └── dev/               mock `hass` harness (5 rooms) for local development
├── addon/
│   ├── repository.yaml  add-on repository manifest
│   └── sonora/          config.yaml, Dockerfile, run.sh, DOCS.md, icon/logo, prepare.sh
└── screenshots/
```

The backend for the add-on is `core/src/bin/sonora-server.rs` (built with
`cargo build --release --features server --bin sonora-server`).

## Install the card

See [`card/README.md`](card/README.md) (HACS custom repository or manual `/config/www` install,
configuration, feature matrix).

## Install the add-on

The Supervisor reads `repository.yaml` from the **root** of an add-on repository and finds add-on
folders at any depth. Either:

- publish `homeassistant/addon/` as its own Git repository (recommended; put the image on GHCR so
  devices don't compile Rust), or
- copy `homeassistant/addon/repository.yaml` to the root of this repository.

Then in Home Assistant: **Settings → Add-ons → Add-on Store → ⋮ → Repositories**, add the URL,
install **Sonora**, start it and enable **Show in sidebar**. Details, network requirements and
how to build the image: [`addon/sonora/DOCS.md`](addon/sonora/DOCS.md).

## Develop

```bash
# Rust server against the speakers on your LAN (http://localhost:8099)
cargo run --features server --bin sonora-server
#   SONORA_READ_ONLY=1  refuses every command — safe for UI work against a real household
#   SONORA_WEB_DIR, SONORA_DATA_DIR, SONORA_PORT, SONORA_INGRESS_ONLY: see the file header

cd homeassistant
npm install
npm run build              # web/dist/index.html (panel) + card/dist/sonora-card.js
npm run typecheck
npm run dev -w web         # panel with hot reload, proxies /api to sonora-server on :8099
npm run dev -w card        # card + mock hass at http://localhost:5175/dev/index.html
```

### sonora-server API

All paths are relative (they work behind ingress). Group commands take the coordinator id.

| Method & path | Body | |
| --- | --- | --- |
| `GET api/household` | | `Household` snapshot |
| `GET api/events` | | SSE: `household` (snapshot), `queue` (`{groupId}`), `library` (also after every library edit), `services` |
| `POST api/groups/{id}/play·pause·toggle·next·previous` | | transport |
| `POST api/groups/{id}/seek` | `{seconds}` | |
| `POST api/groups/{id}/play-mode` | `{shuffle, repeat}` | `repeat`: `off`·`all`·`one` |
| `POST api/groups/{id}/crossfade` | `{enabled}` | |
| `POST api/groups/{id}/volume` · `adjust-volume` · `mute` | `{volume}` · `{delta}` · `{muted}` | |
| `POST api/groups/{id}/sleep-timer` | `{minutes}` | `0` cancels |
| `POST api/groups/{id}/members` | `{memberIds}` | exact membership |
| `POST api/groups/{id}/play-item` | `{itemId, action}` | `action`: `playNow`·`playNext`·`addToEnd`·`replaceQueue` |
| `POST api/groups/{id}/play-media` | `{item, action}` | search results |
| `POST api/groups/{id}/line-in` | `{sourcePlayerId}` | |
| `GET api/groups/{id}/queue` | | `QueueItem[]` |
| `POST api/groups/{id}/queue/play·remove·move·clear` | `{position}` · `{position}` · `{from,to}` | 1-based |
| `POST api/players/{id}/volume·mute·eq·join·leave·tv` | `{volume}` · `{muted}` · `{bass:n}`… · `{groupId}` | |
| `GET api/favorites` · `GET api/playlists` | | `LibraryItem[]` |
| `POST api/favorites` · `DELETE api/favorites/{id}` | `{item}` | add a search result · remove (`FV:2/…`) |
| `POST api/playlists` · `DELETE api/playlists/{id}` | `{title}` | create (→ `LibraryItem`) · delete (`SQ:…`) |
| `GET api/playlists/{id}/tracks` | | `QueueItem[]` |
| `POST api/playlists/{id}/add·remove·move·rename` | `{item}` or `{itemId}` · `{positions}` · `{from,to}` · `{title}` | 1-based |
| `POST api/groups/{id}/queue/save` | `{title}` | saves the queue as a Sonos playlist (→ `LibraryItem`) |
| `GET/POST api/services/{sid}/playlists` | `{title}` | your own playlists on the service (→ `MediaItem[]` · created `MediaItem`) |
| `POST api/services/{sid}/playlists/add·rename·delete` | `{playlist, item}` · `{playlist, title}` · `{playlist}` | |
| `GET/POST api/alarms` · `DELETE api/alarms/{id}` | `{alarm, favoriteId?}` | |
| `GET api/services` · `…/{sid}/categories` · `…/{sid}/search?category=&term=&count=` · `…/{sid}/browse?id=` | | music services |
| `POST api/services/{sid}/link` · `POST api/services/link/poll` · `DELETE api/services/{sid}` | `{request}` | sign-in |
| `GET api/art?u=` | | proxies plain-HTTP artwork (speakers, public hosts) |
| `POST api/reconnect` · `GET api/health` | | |
