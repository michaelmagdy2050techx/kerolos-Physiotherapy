#!/usr/bin/env bash
# Keeps PhysioCare running on port 3000 (API + web app).
# The Codespace container runs this as its main process, so it is never killed by setup steps.
# Run it by hand in a terminal to build (if needed) and start the app in the foreground.
cd "$(dirname "$0")/.."
built() { [ -f frontend/.next/BUILD_ID ] && [ -f backend/dist/index.js ]; }
if [ -t 1 ]; then
  built || bash .devcontainer/setup.sh || exit 1
  pkill -f "node server.js" 2>/dev/null; sleep 1
  set -a; . backend/.env; set +a
  echo "PhysioCare: open the Ports tab → port 3000"
  exec env PORT=3000 node server.js
fi
while true; do
  if built; then
    set -a; . backend/.env; set +a
    PORT=3000 node server.js >> /tmp/physiocare.log 2>&1
    echo "[serve] server stopped, restarting in 5s" >> /tmp/physiocare.log
  fi
  sleep 5
done
