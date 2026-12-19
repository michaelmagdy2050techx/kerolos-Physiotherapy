#!/usr/bin/env bash
# Makes sure PostgreSQL is installed, running, and has the physio database (user postgres / postgres).
if [ "$(id -u)" = 0 ]; then SUDO=""; PG="runuser -u postgres --"; else SUDO="sudo"; PG="sudo -u postgres"; fi
port_open() { (echo > /dev/tcp/127.0.0.1/5432) 2>/dev/null; }
if ! command -v pg_ctlcluster >/dev/null 2>&1; then
  echo "[db] installing PostgreSQL..."
  $SUDO apt-get update -qq && $SUDO DEBIAN_FRONTEND=noninteractive apt-get install -y -qq postgresql >/dev/null || exit 1
fi
port_open || $SUDO service postgresql start >/dev/null
for i in $(seq 1 30); do port_open && break; sleep 1; done
port_open || { echo "[db] PostgreSQL did not start"; exit 1; }
$PG psql -qc "ALTER USER postgres PASSWORD 'postgres'" >/dev/null
$PG psql -tAc "SELECT 1 FROM pg_database WHERE datname='physio'" | grep -q 1 || $PG createdb physio
echo "[db] ready"
