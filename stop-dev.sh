#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
systemctl --user stop autumn-front-dev.service 2>/dev/null || true
if [[ -f .runtime/dev-web.pid ]]; then
  pid=$(cat .runtime/dev-web.pid)
  if [[ "$pid" =~ ^[0-9]+$ ]] && [[ -r "/proc/$pid/cmdline" ]]; then
    command_line=$(tr '\0' ' ' < "/proc/$pid/cmdline")
    process_directory=$(readlink "/proc/$pid/cwd" || true)
    if [[ "$command_line" == *'tools/serve-web.mjs'* && "$process_directory" == "$PWD" ]]; then kill "$pid"; fi
  fi
  rm .runtime/dev-web.pid
fi
echo 'Development server stopped. The approved release service was not changed.'
