#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
mkdir -p .runtime
[[ -d node_modules/@dimforge/rapier3d-compat ]] || npm ci --no-audit --no-fund
npm run build
if systemctl --user is-active --quiet autumn-front-web.service; then
  echo 'Autumn Front is already running.'
elif systemctl --user is-system-running >/dev/null 2>&1; then
  systemctl --user reset-failed autumn-front-web.service 2>/dev/null || true
  systemd-run --user --unit=autumn-front-web --working-directory="$PWD" --property=Restart=on-failure "$(command -v node)" "$PWD/tools/serve-web.mjs"
else
  nohup node tools/serve-web.mjs > .runtime/server.log 2>&1 &
  echo $! > .runtime/web.pid
fi
echo 'Local: http://127.0.0.1:8787'
if command -v tailscale >/dev/null; then echo "Private: http://$(tailscale ip -4):8787"; fi
