#!/bin/bash
# Builds the Rust core into SonoraCore.xcframework and regenerates the Swift bindings.
# Run by Xcode (aggregate target "SonoraCore") before the app compiles; also runnable by hand.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"
export PATH="$HOME/.cargo/bin:/opt/homebrew/bin:$PATH"

# Xcode exports SDK/toolchain variables that confuse cargo's host build scripts.
unset SDKROOT MACOSX_DEPLOYMENT_TARGET LLVM_TARGET_TRIPLE_SUFFIX
export MACOSX_DEPLOYMENT_TARGET=26.0

PROFILE_DIR=release
CARGO_FLAGS=(--release)
if [[ "${CONFIGURATION:-Release}" == "Debug" ]]; then
  # Optimised but quicker to link than the LTO release profile.
  CARGO_FLAGS=(--profile dev-opt)
  PROFILE_DIR=dev-opt
fi

cargo build "${CARGO_FLAGS[@]}" -p sonora_core --lib
cargo build --release -p sonora_core --bin uniffi-bindgen

LIB="target/$PROFILE_DIR/libsonora_core.a"
DYLIB="target/$PROFILE_DIR/libsonora_core.dylib"
GEN="build/generated"
rm -rf "$GEN" && mkdir -p "$GEN/headers"

target/release/uniffi-bindgen generate --library "$DYLIB" --language swift --out-dir "$GEN" >/dev/null

cp "$GEN/sonora_coreFFI.h" "$GEN/headers/"
cp "$GEN/sonora_coreFFI.modulemap" "$GEN/headers/module.modulemap"

# Only touch outputs when they changed, so Xcode doesn't recompile the app every build.
mkdir -p App/Generated
if ! cmp -s "$GEN/sonora_core.swift" App/Generated/SonoraCore.swift; then
  cp "$GEN/sonora_core.swift" App/Generated/SonoraCore.swift
fi

STAMP="build/SonoraCore.stamp"
NEW_HASH="$(shasum "$LIB" "$GEN/headers/"* | shasum | cut -d' ' -f1)"
if [[ ! -d SonoraCore.xcframework || ! -f "$STAMP" || "$(cat "$STAMP")" != "$NEW_HASH" ]]; then
  rm -rf SonoraCore.xcframework
  xcodebuild -create-xcframework -library "$LIB" -headers "$GEN/headers" -output SonoraCore.xcframework >/dev/null
  echo "$NEW_HASH" > "$STAMP"
fi
# Xcode stages the xcframework into BUILT_PRODUCTS_DIR while planning the build, i.e. before
# this script runs; refresh that copy too so a changed API never compiles against stale headers.
if [[ -n "${BUILT_PRODUCTS_DIR:-}" ]]; then
  mkdir -p "$BUILT_PRODUCTS_DIR/include"
  for f in "$GEN/headers/"*; do cmp -s "$f" "$BUILT_PRODUCTS_DIR/include/$(basename "$f")" || cp "$f" "$BUILT_PRODUCTS_DIR/include/"; done
  cmp -s "$LIB" "$BUILT_PRODUCTS_DIR/libsonora_core.a" || cp "$LIB" "$BUILT_PRODUCTS_DIR/libsonora_core.a"
fi
echo "SonoraCore ready ($PROFILE_DIR)"
