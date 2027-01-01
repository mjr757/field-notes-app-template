#!/usr/bin/env bash
# Rebuilds a LOCAL database from scratch. Refuses anything that isn't on this machine.
# usage: scripts/local-db.sh [fixture|demo|empty]
# SAMPLE_TODAY=2026-12-22 builds the sample as if it were that day. The browser tests use it.
set -euo pipefail
cd "$(dirname "$0")/.."
DB="${LOCAL_DB:-field_notes}"
export PGHOST="${LOCAL_PGHOST:-127.0.0.1}" PGPORT="${LOCAL_PGPORT:-5432}" PGUSER="${LOCAL_PGUSER:-postgres}"
case "$PGHOST" in 127.0.0.1|localhost|/*) ;; *) echo "Refusing: $PGHOST is not local"; exit 1;; esac
run() { psql -qX -v ON_ERROR_STOP=1 "$@"; }
run -d postgres -c "drop database if exists \"$DB\" with (force)" -c "create database \"$DB\""
for f in supabase/migrations/*.sql; do run -d "$DB" -f "$f"; done
run -d postgres -c "do \$\$ begin if not exists (select 1 from pg_roles where rolname='app_local') then create role app_local login password 'local-only' in role app; end if; if not exists (select 1 from pg_roles where rolname='share_local') then create role share_local login password 'local-only' in role portfolio_reader; end if; end \$\$" -c "alter role share_local set default_transaction_read_only = on" # like the live login
case "${1:-demo}" in
  fixture) run -d "$DB" -f supabase/seed.sql ;;
  demo) run -d "$DB" -v today="${SAMPLE_TODAY:-$(date +%F)}" -f supabase/demo/career_sample.sql ;;
  empty) ;;
esac
echo "Ready: $DB (${1:-demo})"
