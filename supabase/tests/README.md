# Migration regression checks

Shows that a migration changes database access only where intended.

| File | What it does |
|---|---|
| `prod_schema_replica.sql` | Minimal copy of the production schema as of 2026-10-20: tables, the `global_coffee_catalog` view, functions, triggers, RLS policies and grants. It uses production's account setup: `db_owner` (the Supabase `postgres` role, **not** a superuser) owns everything in `public`, and `supabase_auth_admin` owns `auth.users` and does sign-up and sign-in writes. Three seed users: an admin, a user with a public archive, and a user with a private archive who was made a tester in the admin panel. |
| `access_matrix.sql` | What each role can read, plus the result of every query and write the app makes (one check per server action). Every write is rolled back. |
| `auth_triggers.sql` | Sign-up, sign-in, metadata change, email change, account deletion, and automatic RLS on new tables. Each runs as the account production uses for it. |
| `run_checks.sh` | Builds "before" and "after" databases, applies the new migrations to "after" as `db_owner`, and diffs the results. |

```sh
# Needs a LOCAL Postgres 16+ with pg_trgm and a superuser. Never point this at production.
PGHOST=localhost PGPORT=5432 PGUSER=postgres ./run_checks.sh
```

Expected output for all migrations through 2026-11-14 (the result is the same as for 2026-10-20, because the 2026-11-14 files change performance only, apart from revoking anonymous access to `check_is_admin`, which is one of the `SEC` lines):
- **Access differences:** only the `SEC …` lines, plus `anon rpc delete_user_account`. That call is now refused; before, it did nothing.
- **Trigger behaviour** changes only in four places:
  - sign-up with admin metadata no longer grants admin or tester
  - an admin-panel tester keeps tester access after signing in
  - the screen name survives sign-in
  - `updateUser` metadata no longer grants admin or tester

  Everything else matches.
