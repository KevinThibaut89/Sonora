#!/bin/bash
# Debug aid: relaunch the Debug build and capture its main window (glass included) to build/shots/<name>.png
set -e
cd "$(dirname "$0")/.."
NAME="${1:-window}"; DELAY="${2:-6}"
mkdir -p build/shots
pkill -x Sonora 2>/dev/null || true; sleep 1
SONORA_CAPTURE="$PWD/build/shots/$NAME-full.png" SONORA_CAPTURE_DELAY="$DELAY" SONORA_CAPTURE_QUIT=1 \
  build/DerivedData/Build/Products/Debug/Sonora.app/Contents/MacOS/Sonora >/dev/null 2>&1 &
sleep $((DELAY + 2))
sips -Z 1600 "build/shots/$NAME-full.png" --out "build/shots/$NAME.png" >/dev/null && echo "build/shots/$NAME.png"
