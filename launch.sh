#!/usr/bin/env bash
set -euo pipefail
PROJECT_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
RUNTIME_DIR="${WASD_GODOT_RUNTIME:-$HOME/.wasdengine/godot/runtime/4.8-wasd.2}"
mkdir -p "$PROJECT_DIR/logs" "$PROJECT_DIR/.userdata" "$PROJECT_DIR/.cache" "$PROJECT_DIR/.tmp"
if [[ ! -x "$RUNTIME_DIR/godot_runner" || ! -f "$RUNTIME_DIR/libgodot.linuxbsd.editor.x86_64.so" ]]; then
  printf '%s\n' 'The managed WASD Godot 4.8 runtime was not found.' 'Set WASD_GODOT_RUNTIME to its directory, then rerun launch.sh.' >&2
  exit 1
fi
cd "$PROJECT_DIR"
export XDG_DATA_HOME="$PROJECT_DIR/.userdata"
export XDG_CACHE_HOME="$PROJECT_DIR/.cache"
export TMPDIR="$PROJECT_DIR/.tmp"
# A fresh source checkout has no generated Godot import cache. Build it silently
# with the same managed runtime before opening the game window.
if [[ ! -f "$PROJECT_DIR/.godot/global_script_class_cache.cfg" || "${AUTUMN_REIMPORT:-0}" == "1" ]]; then
  "$RUNTIME_DIR/godot_runner" --libgodot "$RUNTIME_DIR/libgodot.linuxbsd.editor.x86_64.so" -- --headless --editor --path "$PROJECT_DIR" --import --log-file "$PROJECT_DIR/logs/import.log" > "$PROJECT_DIR/logs/import-console.log" 2>&1
fi
exec "$RUNTIME_DIR/godot_runner" --libgodot "$RUNTIME_DIR/libgodot.linuxbsd.editor.x86_64.so" -- --path "$PROJECT_DIR" --log-file "$PROJECT_DIR/logs/native.log" "$@"
