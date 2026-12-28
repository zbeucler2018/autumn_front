#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
systemctl --user stop autumn-front-candidate.service 2>/dev/null || true
if [[ -f .runtime/candidate-web.pid ]]; then
  candidate_pid=$(cat .runtime/candidate-web.pid)
  if [[ -r /proc/$candidate_pid/cmdline ]] && tr '\0' ' ' < /proc/$candidate_pid/cmdline | grep -Fq "$PWD/tools/serve-web.mjs"; then kill "$candidate_pid"; fi
  rm -f .runtime/candidate-web.pid
fi
