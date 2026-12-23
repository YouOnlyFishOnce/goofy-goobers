#!/usr/bin/env bash
# Applies the Supabase migrations to a throwaway local Postgres database (with a
# stubbed auth schema) and runs the RLS and scoring scenarios.
# Usage: PGHOST=... PGUSER=... db-tests/run.sh
set -euo pipefail
shopt -s nullglob
cd "$(dirname "$0")/.."

DB="${TEST_DB:-goofy_goobers_test}"
dropdb --if-exists "$DB"
createdb "$DB"

psql -q -v ON_ERROR_STOP=1 -d "$DB" -f db-tests/stub_supabase.sql
for f in supabase/migrations/*.sql; do
  psql -q -v ON_ERROR_STOP=1 -d "$DB" -f "$f"
done
psql -q -o /dev/null -v ON_ERROR_STOP=1 -d "$DB" -f db-tests/scenarios.sql 2>&1 | sed -E 's/^psql:[^ ]+ NOTICE:  //'
echo "ALL CHECKS PASSED"

dropdb "$DB"
