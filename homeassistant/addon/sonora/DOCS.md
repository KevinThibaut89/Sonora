# Sonora

Sonora puts a complete Sonos controller in the Home Assistant sidebar. It is the same design as
the Sonora Mac app: a player bar along the bottom (transport always centered), a Rooms popup to
group speakers, room volumes with EQ one click away, your favorites on the Home screen, Up Next,
a sleep timer and alarms.

## How it works

The add-on runs `sonora-server`, a small Rust service built on Sonora's own Sonos engine. It finds
your speakers on the local network, subscribes to their live events, and serves the web UI through
Home Assistant **ingress** — so it is protected by your Home Assistant login and works from the
companion apps and remote access without opening any ports.

It does **not** use Home Assistant's Sonos integration; both can run side by side. If you only
want a dashboard card that uses the built-in integration, install the `sonora-card` instead (see
the repository README).

## Installation

1. Add this repository: **Settings → Add-ons → Add-on Store → ⋮ → Repositories**, paste the
   repository URL and press **Add**.
2. Open **Sonora**, press **Install**, then **Start**.
3. Turn on **Show in sidebar** and open **Sonora**. Speakers usually appear within a few seconds.

## Configuration

| Option      | Default | Description                                         |
| ----------- | ------- | --------------------------------------------------- |
| `log_level` | `info`  | `trace`, `debug`, `info`, `warning` or `error`.     |

## Network requirements

- The add-on uses the **host network** (`host_network: true`): Sonos discovery (mDNS/SSDP) and
  speaker events only work on the LAN.
- Speakers send live updates to the Home Assistant host on **TCP port 3400** (or a random port if
  3400 is taken). If a firewall blocks it, Sonora falls back to polling every few seconds; the UI
  keeps working but reacts a little slower.
- Speakers on a different VLAN must be reachable from the Home Assistant host (mDNS reflector /
  firewall rules for TCP 1400 to the speakers and TCP 3400 back).
- The web server listens on port 8099 of the host but only accepts connections from the
  Supervisor's ingress proxy. Use the sidebar entry to open it.

## Music services

Search uses the services linked to your Sonos system. Services that need a sign-in (Spotify,
TIDAL, …) show a **Connect** button in search; you sign in on the service's own page, and the
resulting token is stored in the add-on's private `/data` folder (never in Home Assistant's
configuration). There is no sign-out button yet: to forget every sign-in, uninstall and reinstall
the add-on (which clears `/data`).

## Data

`/data` holds the list of known speaker addresses (for instant startup), the music-service
accounts discovered on your system and any music-service sign-ins. Back it up with the add-on.

## Building the image

The add-on is built from the repository's Rust core and web UI, which live outside this folder.
Before building, run `./prepare.sh` in this folder: it copies the sources into `./src`, making the
folder a complete Docker build context.

- **Local add-on:** run `prepare.sh`, copy this folder to `/addons/sonora` on your Home Assistant
  host, then install **Sonora** from the *Local add-ons* section. The Supervisor compiles the Rust
  server on the device; on a Raspberry Pi this takes a long time (30+ minutes) and needs about 2 GB
  of free memory.
- **Prebuilt images (recommended):** run `prepare.sh` in CI, build multi-arch images with
  `docker buildx build --platform linux/amd64,linux/arm64 -t ghcr.io/kevinthibaut89/sonora-addon:0.1.0 .`,
  push them, and uncomment `image:` in `config.yaml`.

## Troubleshooting

- **"Can't find your speakers"** – make sure the Home Assistant host is on the same network as the
  speakers, then press *Try Again*. Set `log_level: debug` and check the log for discovery errors.
- **Changes appear late** – port 3400 is probably blocked (see above); the log says
  "no events received; falling back to polling".
- **Artwork missing** – some services return art URLs that no longer exist; Sonora then shows a
  colored placeholder.
