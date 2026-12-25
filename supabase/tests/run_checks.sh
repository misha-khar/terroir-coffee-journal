#!/usr/bin/env bash
# Builds a "before" and an "after" copy of the production schema in a LOCAL,
# throwaway Postgres, applies supabase/migrations to "after" as the
# non-superuser owner role (like production), and diffs what every role can do.
#
# Usage: PGHOST=... PGPORT=... PGUSER=<superuser> ./run_checks.sh
# Never point this at the production database.
set -euo pipefail
cd "$(dirname "$0")"
OUT="${OUT:-$(mktemp -d)}"
PSQL=(psql -X -q -v ON_ERROR_STOP=1)

"${PSQL[@]}" -d postgres -c "do \$\$ begin if not exists (select 1 from pg_roles where rolname = 'authenticator') then create role authenticator login noinherit; end if; end \$\$"
for db in qa_before qa_after; do
  "${PSQL[@]}" -d postgres -c "drop database if exists $db" -c "create database $db"
  "${PSQL[@]}" -d "$db" -f prod_schema_replica.sql
done

# The replica is a snapshot of production on 2026-10-20, so only apply newer migrations.
SNAPSHOT=20261020000000
for f in ../migrations/*.sql; do
  v=$(basename "$f" | cut -d_ -f1)
  if [ "$v" -le "$SNAPSHOT" ]; then echo "skip $(basename "$f") (already in snapshot)"; continue; fi
  # Supabase lets its owner role move an extension and configure the API's role;
  # stock Postgres only lets a superuser.
  owner=(-U db_owner); case "$f" in *_move_pg_trgm_to_extensions.sql|*_block_connector_tokens.sql) owner=() ;; esac
  echo "applying $(basename "$f")${owner[*]:+ as db_owner}"
  "${PSQL[@]}" "${owner[@]}" -d qa_after -f "$f"
done

for db in qa_before qa_after; do
  psql -X -d "$db" -f access_matrix.sql > "$OUT/$db.access.txt"
  psql -X -q -d "$db" -f auth_triggers.sql > "$OUT/$db.triggers.txt"
done

norm() { sed -E 's/"id": "[0-9a-f-]{36}"/"id": X/g' "$1"; }

echo
echo "=== Access differences (expected: SEC and SHARE lines, anon delete_user_account, and users B/C seeing only their own profile and entries) ==="
diff <(norm "$OUT/qa_before.access.txt") <(norm "$OUT/qa_after.access.txt") || true
echo
echo "=== Trigger behaviour: before | after ==="
paste -d'|' "$OUT/qa_before.triggers.txt" "$OUT/qa_after.triggers.txt" | sed 's/|/   ||   /'
echo
echo "Outputs in $OUT"
