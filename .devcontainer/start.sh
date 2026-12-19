#!/usr/bin/env bash
# Runs on every Codespace start: serve API + web app on port 3000 in the background.
cd "$(dirname "$0")/.."
[ -f frontend/.next/BUILD_ID ] || exit 0   # first start: setup.sh has not finished yet
pkill -f "node server.js" 2>/dev/null || true
set -a; . backend/.env; set +a
PORT=3000 nohup node server.js > /tmp/physiocare.log 2>&1 &
echo "PhysioCare starting on port 3000 (log: /tmp/physiocare.log)"
