#!/bin/bash
# Builds the Rust core for the platform Xcode is building (macOS, iOS device or iOS Simulator),
# regenerates the Swift bindings into Shared/Generated, and stages the static library and
# module map in BUILT_PRODUCTS_DIR where the app targets link it. Also runnable by hand.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"
export PATH="$HOME/.cargo/bin:/opt/homebrew/bin:$PATH"

# Xcode exports SDK/toolchain variables that confuse cargo's host build scripts.
unset SDKROOT LLVM_TARGET_TRIPLE_SUFFIX
export MACOSX_DEPLOYMENT_TARGET=26.0 IPHONEOS_DEPLOYMENT_TARGET=26.0

case "${PLATFORM_NAME:-macosx}" in
  macosx) TARGET=aarch64-apple-darwin ;;
  iphoneos) TARGET=aarch64-apple-ios ;;
  iphonesimulator) TARGET=aarch64-apple-ios-sim ;;
  *) echo "Unsupported platform ${PLATFORM_NAME}" >&2; exit 1 ;;
esac

if [[ "${CONFIGURATION:-Release}" == "Debug" ]]; then
  PROFILE=dev-opt
else
  PROFILE=release
fi

cargo build --profile "$PROFILE" -p sonora_core --lib --target "$TARGET"
cargo build --release -p sonora_core --bin uniffi-bindgen

OUT="target/$TARGET/$PROFILE"
GEN="build/generated/$TARGET"
rm -rf "$GEN" && mkdir -p "$GEN"
target/release/uniffi-bindgen generate --library "$OUT/libsonora_core.dylib" --language swift --out-dir "$GEN" >/dev/null

# Only touch the Swift file when it changed, so Xcode doesn't recompile everything.
mkdir -p Shared/Generated
cmp -s "$GEN/sonora_core.swift" Shared/Generated/SonoraCore.swift || cp "$GEN/sonora_core.swift" Shared/Generated/SonoraCore.swift

if [[ -n "${BUILT_PRODUCTS_DIR:-}" ]]; then
  mkdir -p "$BUILT_PRODUCTS_DIR/include"
  cmp -s "$GEN/sonora_coreFFI.h" "$BUILT_PRODUCTS_DIR/include/sonora_coreFFI.h" || cp "$GEN/sonora_coreFFI.h" "$BUILT_PRODUCTS_DIR/include/"
  cmp -s "$GEN/sonora_coreFFI.modulemap" "$BUILT_PRODUCTS_DIR/include/module.modulemap" || cp "$GEN/sonora_coreFFI.modulemap" "$BUILT_PRODUCTS_DIR/include/module.modulemap"
  cmp -s "$OUT/libsonora_core.a" "$BUILT_PRODUCTS_DIR/libsonora_core.a" || cp "$OUT/libsonora_core.a" "$BUILT_PRODUCTS_DIR/libsonora_core.a"
fi
echo "SonoraCore ready ($TARGET, $PROFILE)"
