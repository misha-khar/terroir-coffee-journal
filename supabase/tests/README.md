# Policy regression check

Shows that a migration changes database access only where intended.

- `prod_schema_replica.sql` is a minimal copy of the production schema as of 2026-10-20: the tables, functions, triggers, RLS policies and grants, plus Supabase-like roles and three seed users (an admin, a user with a public archive, and a user with a private archive who was made a tester in the admin panel).
- `access_matrix.sql` prints what each user can read, plus the result of every write the app makes. Each write is rolled back.

```sh
# Needs a local Postgres 16+ with pg_trgm. Run each command against a throwaway database, never production.
psql -d before -f prod_schema_replica.sql
psql -d before -f access_matrix.sql > before.txt

psql -d after -f prod_schema_replica.sql
for f in ../migrations/*.sql; do psql -d after -v ON_ERROR_STOP=1 -f "$f"; done
psql -d after -f access_matrix.sql > after.txt

diff <(sed -E 's/"id": "[0-9a-f-]{36}"/"id": X/g' before.txt) \
     <(sed -E 's/"id": "[0-9a-f-]{36}"/"id": X/g' after.txt)
```

With the 2026-10-20 migrations, the diff should show only the lines that start with `SEC`, plus the `anon rpc delete_user_account` line.
