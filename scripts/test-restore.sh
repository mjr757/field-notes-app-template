#!/usr/bin/env bash
# Backs up the local sample database through the app, restores it into an empty one, and compares every row.
# Run it after any migration: a backup only counts if it can be restored. Needs the dev server and demo data.
set -euo pipefail
cd "$(dirname "$0")/.."
PORT="${LOCAL_PGPORT:-5432}"; F="$(mktemp)"; trap 'rm -f "$F"' EXIT
curl -sf "${APP_URL:-http://localhost:5173}/api/export" > "$F"
LOCAL_DB=field_notes_restore scripts/local-db.sh empty >/dev/null
DATABASE_URL="postgres://postgres@127.0.0.1:$PORT/field_notes_restore" node scripts/restore.ts "$F"
rows() { psql -XAt -h 127.0.0.1 -p "$PORT" -U postgres -d "$1" -c "select format('select %L || %L || x::text from private.%I x', tablename, ' ', tablename) from pg_tables where schemaname = 'private' and tablename <> 'backup_run' order by 1" | while read -r q; do psql -XAt -h 127.0.0.1 -p "$PORT" -U postgres -d "$1" -c "$q"; done | sort; }
diff <(rows field_notes) <(rows field_notes_restore) > /dev/null && echo "RESTORE PASSED" || { echo "RESTORE FAILED: rows differ"; exit 1; }
