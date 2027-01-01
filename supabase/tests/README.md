# Migration regression checks

Shows that a migration changes database access only where intended.

| File | What it does |
|---|---|
| `prod_schema_replica.sql` | Minimal copy of the production schema as of 2026-10-20: tables, the `global_coffee_catalog` view, functions, triggers, RLS policies and grants. It uses production's account setup: `db_owner` (the Supabase `postgres` role, **not** a superuser) owns everything in `public`, and `supabase_auth_admin` owns `auth.users` and does sign-up and sign-in writes. Three seed users: an admin, a user with a public archive, and a user with a private archive who was made a tester in the admin panel. |
| `access_matrix.sql` | What each role can read, plus the result of every query and write the app makes (one check per server action). Every write is rolled back. |
| `auth_triggers.sql` | Sign-up, sign-in, metadata change, email change, account deletion, and automatic RLS on new tables. Each runs as the account production uses for it. |
| `brews.sql` | Brew history: who can read and write, ownership, value limits, and what happens to brews when a coffee or account is deleted. Run it on `qa_after`. |
| `connector.sql` | The data API refuses the Claude connector's sign-ins and nobody else's |
| `limits.sql` | Accounts waiting for approval can't write, users can't write the shared tables, size limits, and the AI and support limits. Run it on `qa_after`; prints OK or fails. |
| `cloudflare_ai.sql` | The Cloudflare AI setting and service log: server only, allowed values, 30-day clean-up and the weekly summary. Run it on `qa_after`; prints OK or fails. |
| `open_signups.sql` | Who is let in without approval and when the daily number runs out, blocking, storage limits, and the Standard AI allowance. Run it on `qa_after`; prints OK or fails. |
| `run_checks.sh` | Builds "before" and "after" databases, applies the new migrations to "after" as `db_owner`, and diffs the results. |

```sh
# Needs a LOCAL Postgres 16+ with pg_trgm and a superuser. Never point this at production.
PGHOST=localhost PGPORT=5432 PGUSER=postgres ./run_checks.sh
```

Expected output with every migration through `20261114194555`:
- **Access differences:**
  - the `SEC …` lines: privileged self-grants and leaky RPCs are refused, and reading another user's entries or email returns 0 rows
  - the `SHARE …` lines: `get_shared_entry` exists and behaves as described below
  - `anon rpc delete_user_account`: now refused; before, it did nothing
  - users B and C: they now see only their own profile and entries, and the non-admin profile listing returns 1 row instead of 2
- **Trigger behaviour** changes only in four places:
  - sign-up with admin metadata no longer grants admin or tester
  - an admin-panel tester keeps tester access after signing in
  - the screen name survives sign-in
  - `updateUser` metadata no longer grants admin or tester

  Everything else matches.

With `20261230190000` and `20261230191000` as well, B is also refused when writing `image_extract_log`, `normalization_logs` and `roasters` directly.

`SHARE` checks:
- **Public codes:** another user's public code returns 1 row, and so does your own.
- **Private and unknown codes:** a private owner's code and an unknown code return 0 rows.
- **Visitors not signed in:** calling the function is refused.
- **Metadata:** never includes keys other than `process`, `variety`, `elevation` and `caffeine`.

To check one rollout step on its own, build two databases from the replica plus the migrations already in production, apply only the new file(s) to one of them, and diff their `access_matrix.sql` output.
