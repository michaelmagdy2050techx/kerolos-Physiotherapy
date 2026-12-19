#!/usr/bin/env bash
# Prints why PhysioCare is not answering on port 3000. Safe to run any time; changes nothing.
cd "$(dirname "$0")/.."
ok() { echo "[OK]   $1"; }; bad() { echo "[FAIL] $1"; }
echo "== PhysioCare check =="
echo "node $(node -v 2>/dev/null || echo missing), branch $(git rev-parse --abbrev-ref HEAD) @ $(git log --oneline -1)"
[ -f .devcontainer/serve.sh ] && ok "serve.sh present" || bad "serve.sh missing: run git pull"
(echo > /dev/tcp/127.0.0.1/5432) 2>/dev/null && ok "database reachable on 5432" || bad "database NOT reachable on 5432"
[ -f backend/.env ] && ok "backend/.env exists" || bad "backend/.env missing"
[ -d backend/node_modules ] && ok "backend packages installed" || bad "backend packages NOT installed"
[ -f backend/dist/index.js ] && ok "backend built" || bad "backend NOT built"
[ -d frontend/node_modules ] && ok "frontend packages installed" || bad "frontend packages NOT installed"
[ -f frontend/.next/BUILD_ID ] && ok "frontend built" || bad "frontend NOT built"
pgrep -af "serve.sh" >/dev/null && ok "serve loop running" || bad "serve loop NOT running"
pgrep -af "node server.js" >/dev/null && ok "server process running" || bad "server process NOT running"
h=$(curl -s -m 5 localhost:3000/api/health); [ "$h" = '{"ok":true}' ] && ok "port 3000 answers: $h" || bad "port 3000 not answering ($h)"
echo "== last server log =="; tail -n 25 /tmp/physiocare.log 2>/dev/null || echo "(no log)"
for f in /workspaces/.codespaces/.persistedshare/creation.log; do
  [ -f "$f" ] && { echo "== last setup log =="; grep -iE "error|err!|fail" "$f" | tail -n 15; tail -n 10 "$f"; }
done
true
