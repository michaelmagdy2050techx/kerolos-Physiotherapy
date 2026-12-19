#!/usr/bin/env bash
# Runs once when the Codespace is created: install, build, create tables, add demo data.
set -euo pipefail
cd "$(dirname "$0")/.."
[ -f backend/.env ] || cp backend/.env.example backend/.env
for i in $(seq 1 30); do (echo > /dev/tcp/127.0.0.1/5432) 2>/dev/null && break; sleep 2; done
(cd backend && npm ci && npx prisma generate && npm run build && npx prisma db push --skip-generate && npx tsx prisma/seed.ts --if-empty)
(cd frontend && npm ci && npm run build)
