#!/usr/bin/env bash
# Copies the sources the add-on image is built from into ./src, so this folder is a complete
# Docker build context (the Supervisor builds add-ons with the add-on folder as context).
#
#   homeassistant/addon/sonora/prepare.sh
#
# Run it before `docker build`, before copying this folder to /addons on a Home Assistant host
# for a local build, or in CI before publishing images.
set -euo pipefail

here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
root="$(cd "${here}/../../.." && pwd)"
out="${here}/src"

rm -rf "${out}"
mkdir -p "${out}/homeassistant/web" "${out}/homeassistant/card"

cp "${root}/Cargo.toml" "${root}/Cargo.lock" "${out}/"
rsync -a --delete --exclude target --exclude tests "${root}/core/" "${out}/core/"
cp "${root}/homeassistant/package.json" "${root}/homeassistant/package-lock.json" "${out}/homeassistant/"
cp "${root}/homeassistant/card/package.json" "${out}/homeassistant/card/"
rsync -a --delete --exclude node_modules --exclude dist "${root}/homeassistant/web/" "${out}/homeassistant/web/"

echo "Build context ready: ${here}"
echo "  docker build --build-arg BUILD_ARCH=amd64 -t sonora-addon \"${here}\""
