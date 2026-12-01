<p align="center"><img src="docs/icon.png" width="128" alt="Sonora"></p>

# Sonora

A modern, fast Sonos controller — native apps for **macOS 26** and **iOS / iPadOS 26** (Liquid Glass,
SwiftUI on a Rust core) and a matching **Home Assistant** dashboard card and sidebar app.

![Sonora in Home Assistant](homeassistant/screenshots/panel-1400-search.jpg)

## Home Assistant card

[![Open your Home Assistant instance and open this repository in HACS.](https://my.home-assistant.io/badges/hacs_repository.svg)](https://my.home-assistant.io/redirect/hacs_repository/?owner=KevinThibaut89&repository=Sonora&category=plugin)

A complete Sonos controller as a dashboard card, driven by Home Assistant's built-in **Sonos**
integration — no extra service needed:

- player bar with the transport always centered, artwork-tinted backdrop
- rooms popup with instant grouping checkboxes, per-room volume and EQ
- favorites, Up Next, sleep timer and alarms; responsive from phone to desktop

**Install:** click the button above → **Download** → reload the browser. HACS adds the dashboard
resource for you. Then add a card:

```yaml
type: custom:sonora-card
```

Details and options: [homeassistant/card/README.md](homeassistant/card/README.md).

| Phone | Tablet | Desktop |
| --- | --- | --- |
| ![](homeassistant/screenshots/card-390-home.jpg) | ![](homeassistant/screenshots/card-820-now-playing.jpg) | ![](homeassistant/screenshots/card-1400-rooms.jpg) |

## Home Assistant sidebar app

A full-page Sonora panel in the Home Assistant sidebar, running Sonora's own Sonos engine (search
across Spotify, TIDAL, TuneIn…, queue editing, alarms). See
[homeassistant/addon/sonora/DOCS.md](homeassistant/addon/sonora/DOCS.md).

## macOS and iOS apps

Native SwiftUI apps on a shared Rust core (`core/`): menu bar player, media keys, global hotkeys,
Shortcuts, Liquid Glass UI; search and play from your music services, with sign-ins shared across
devices through the Sonos system. Build with Xcode 26+:

```sh
brew install xcodegen
./scripts/build-core.sh && xcodegen generate
open Sonora.xcodeproj   # schemes: Sonora (macOS), SonoraMobile (iOS / iPadOS)
```

## Project layout

| Path | What |
| --- | --- |
| `core/` | Rust Sonos engine (discovery, control, events, music services), UniFFI API, `sonora-server` |
| `App/`, `iOS/`, `Shared/` | macOS app, iOS app, shared SwiftUI code |
| `homeassistant/` | Shared web UI, dashboard card, sidebar app |
