#!/usr/bin/env bash
# Rebuilds a fixture database and runs every SQL test.
set -euo pipefail
cd "$(dirname "$0")/.."
export LOCAL_DB=field_notes_test
scripts/local-db.sh fixture
for f in supabase/tests/*.sql; do
  psql -qXAt -v ON_ERROR_STOP=1 -h "${LOCAL_PGHOST:-127.0.0.1}" -p "${LOCAL_PGPORT:-5432}" -U "${LOCAL_PGUSER:-postgres}" -d "$LOCAL_DB" -f "$f" | grep PASSED
done
