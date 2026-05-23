#!/usr/bin/env bash
set -euo pipefail

TARGET_DIR="${PI_DIFF_VIEWER_EXTENSION_DIR:-$HOME/.pi/agent/extensions/pi-diff-viewer}"
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

if [ "${1:-}" = "--uninstall" ]; then
  rm -rf "$TARGET_DIR"
  echo "pi-diff-viewer extension uninstalled from $TARGET_DIR"
  exit 0
fi

mkdir -p "$TARGET_DIR"
rm -rf "$TARGET_DIR/src" "$TARGET_DIR/commands" "$TARGET_DIR/assets"
cp "$SCRIPT_DIR/index.ts" "$TARGET_DIR/"
cp "$SCRIPT_DIR/README.md" "$TARGET_DIR/"
cp -R "$SCRIPT_DIR/src" "$TARGET_DIR/src"
cp -R "$SCRIPT_DIR/commands" "$TARGET_DIR/commands"
cp -R "$SCRIPT_DIR/assets" "$TARGET_DIR/assets"

echo "pi-diff-viewer extension installed at $TARGET_DIR"
echo "Run /reload in Pi or restart Pi to activate it."
