#!/usr/bin/env bash
# Starts PhysioCare on port 3000 (API + web app) and keeps it running. Leave this terminal open.
cd "$(dirname "$0")/.."
bash .devcontainer/setup.sh || { echo; echo "!! Setup failed. Copy the lines above and send them."; exit 1; }
(cd backend && npx prisma db push --skip-generate >/dev/null && npx tsx prisma/seed.ts --if-empty) || echo "!! database step failed (see above)"
pkill -f "node server.js" 2>/dev/null; sleep 1
set -a; . backend/.env; set +a
echo
echo "==> PhysioCare: open the PORTS tab and click the globe next to port 3000"
echo "==> Login: doctor@physio.test / Password123"
while true; do
  PORT=3000 node server.js
  echo "!! server stopped, restarting in 3s..."; sleep 3
done
