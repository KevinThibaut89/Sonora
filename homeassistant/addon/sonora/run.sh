#!/usr/bin/with-contenv bashio
# shellcheck shell=bash
# Starts sonora-server with the add-on's options.

level="$(bashio::config 'log_level' 'info')"
case "${level}" in
  trace) rust="trace" ;;
  debug) rust="debug" ;;
  warning) rust="warn" ;;
  error) rust="error" ;;
  *) rust="info" ;;
esac
export RUST_LOG="sonora_server=${rust},sonora_core=${rust},warn"

# Optional fixed speaker addresses (comma-separated) to start from.
if bashio::config.has_value 'speakers'; then
  SONORA_SEED_IPS="$(bashio::config 'speakers' | tr '\n' ',')"
  export SONORA_SEED_IPS
fi

bashio::log.info "Starting Sonora (log level: ${level})"
bashio::log.info "Speaker events use port 3400 on the host; allow it if a firewall sits between Home Assistant and your speakers."

exec /usr/bin/sonora-server
