#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
port="${PORT:-8789}"
if [[ "$port" == 8787 || "$port" == 8788 ]]; then
  echo 'Ports 8787 and 8788 are preserved comparison builds.' >&2
  exit 1
fi
mkdir -p .runtime
[[ -d node_modules/@dimforge/rapier3d-compat ]] || npm ci --no-audit --no-fund
npm run build
if systemctl --user is-active --quiet autumn-front-candidate.service; then
  echo 'The development service is already running. Use stop-candidate.sh before changing builds or ports.'
  exit 0
fi
if systemctl --user show-environment >/dev/null 2>&1; then
  systemctl --user reset-failed autumn-front-candidate.service 2>/dev/null || true
  systemd-run --user --unit=autumn-front-candidate --working-directory="$PWD" --setenv="PORT=$port" --property=Restart=on-failure "$(command -v node)" "$PWD/tools/serve-web.mjs"
else
  PORT="$port" nohup node tools/serve-web.mjs > .runtime/candidate-server.log 2>&1 &
  echo $! > .runtime/candidate-web.pid
fi
echo "Candidate: http://127.0.0.1:$port"
if command -v tailscale >/dev/null; then echo "Private: http://$(tailscale ip -4):$port"; fi
