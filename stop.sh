#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
systemctl --user stop autumn-front-web.service 2>/dev/null || true
if [[ -f .runtime/web.pid ]]; then
  pid=$(cat .runtime/web.pid)
  if [[ -r /proc/$pid/cmdline ]] && tr '\0' ' ' < /proc/$pid/cmdline | grep -q 'tools/serve-web.mjs'; then kill "$pid"; fi
  rm .runtime/web.pid
fi
