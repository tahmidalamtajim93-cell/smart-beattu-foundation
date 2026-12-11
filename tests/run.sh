#!/bin/bash
# Fresh local database -> migrations -> test server -> browser tests. Needs PostgreSQL and Playwright.
set -e
cd "$(dirname "$0")/.."
BIN=$(ls -d /usr/lib/postgresql/*/bin | tail -1)
D=/tmp/sbf-pg
as() { if [ "$(id -u)" = 0 ]; then su postgres -c "$*"; else bash -c "$*"; fi; }
as "$BIN/pg_ctl -D $D/data stop" >/dev/null 2>&1 || true
rm -rf $D; mkdir -p $D; [ "$(id -u)" = 0 ] && chown postgres $D
as "$BIN/initdb -D $D/data -U postgres" >/dev/null
as "$BIN/pg_ctl -D $D/data -o '-p 55432 -k $D -c listen_addresses=' -l $D/log start" >/dev/null
for f in tests/stub_supabase.sql supabase/migrations/*.sql; do psql -h $D -p 55432 -U postgres -d postgres -q -v ON_ERROR_STOP=1 < $f >/dev/null; echo "applied $f"; done
node build.mjs
python3 tests/server.py & S=$!
trap 'kill $S; as "$BIN/pg_ctl -D $D/data stop" >/dev/null' EXIT
sleep 3
python3 tests/e2e.py
