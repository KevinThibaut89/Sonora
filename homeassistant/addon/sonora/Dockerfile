# syntax=docker/dockerfile:1
#
# Sonora add-on image: sonora-server (Rust, static musl binary) + the web UI bundle.
#
# Build context = this folder, after `./prepare.sh` has copied the sources it needs into ./src
# (the Rust core and the web UI live elsewhere in the repository):
#
#   ./prepare.sh && docker build --build-arg BUILD_ARCH=amd64 -t sonora-addon .
#
# Base image: Home Assistant's multi-arch base (Alpine, s6-overlay, bashio). Since Supervisor
# 2026.04 there is no build.yaml / BUILD_FROM; the FROM line below is the source of truth.

# ---- 1. Web UI (architecture independent, so build it on the build machine's platform)
FROM --platform=$BUILDPLATFORM node:20-alpine AS web
WORKDIR /src/homeassistant
COPY src/homeassistant/package.json src/homeassistant/package-lock.json ./
COPY src/homeassistant/web/package.json web/package.json
COPY src/homeassistant/card/package.json card/package.json
RUN npm ci --no-audit --no-fund
COPY src/homeassistant/web/ web/
RUN npm run build -w web

# ---- 2. sonora-server (static binary; OpenSSL linked statically for reqwest/native-tls)
FROM rust:1-alpine AS server
RUN apk add --no-cache musl-dev openssl-dev openssl-libs-static pkgconf
ENV OPENSSL_STATIC=1 \
    CARGO_NET_GIT_FETCH_WITH_CLI=true \
    CARGO_TERM_COLOR=never
WORKDIR /src
COPY src/Cargo.toml src/Cargo.lock ./
COPY src/core/ core/
RUN cargo build --release --locked --features server --bin sonora-server \
 && cp target/release/sonora-server /sonora-server \
 && strip /sonora-server

# ---- 3. Runtime
FROM ghcr.io/home-assistant/base:latest
ARG BUILD_ARCH=amd64
ARG BUILD_VERSION=0.1.0

RUN apk add --no-cache ca-certificates

COPY --from=server /sonora-server /usr/bin/sonora-server
COPY --from=web /src/homeassistant/web/dist/ /app/web/
COPY run.sh /run.sh
RUN chmod a+x /run.sh /usr/bin/sonora-server

ENV SONORA_WEB_DIR=/app/web \
    SONORA_DATA_DIR=/data \
    SONORA_PORT=8099 \
    SONORA_INGRESS_ONLY=1

CMD ["/run.sh"]

LABEL \
    io.hass.name="Sonora" \
    io.hass.description="A beautiful, complete Sonos controller in your Home Assistant sidebar." \
    io.hass.type="addon" \
    io.hass.arch="${BUILD_ARCH}" \
    io.hass.version="${BUILD_VERSION}" \
    org.opencontainers.image.title="Sonora" \
    org.opencontainers.image.description="Sonos controller for Home Assistant (sonora-server + web UI)" \
    org.opencontainers.image.version="${BUILD_VERSION}"
