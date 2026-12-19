#!/usr/bin/env bash
# Installs, builds, creates tables and adds demo data. Safe to run more than once.
set -eo pipefail
cd "$(dirname "$0")/.."
exec 9>/tmp/physiocare-setup.lock; flock 9
bash .devcontainer/db.sh
[ -f backend/.env ] || cp backend/.env.example backend/.env
if [ -f frontend/.next/BUILD_ID ] && [ -f backend/dist/index.js ]; then echo "[setup] already built"; exit 0; fi
echo "[setup] building backend..."
(cd backend && npm ci && npx prisma generate && npm run build && npx prisma db push --skip-generate && npx tsx prisma/seed.ts --if-empty)
echo "[setup] building frontend (takes a few minutes)..."
(cd frontend && npm ci && npm run build)
echo "[setup] done"
