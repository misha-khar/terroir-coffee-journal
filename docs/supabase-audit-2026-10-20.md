# Supabase audit: terroir-coffee-journal (2026-10-20)

Project: `terroir-coffee-journal` (`elcyorpkanwwynezfpdu`), Postgres 17. 20 users, 165 coffee entries.

Sources: the Supabase security and performance advisors (111 findings), plus a manual review of every RLS policy, function, trigger, grant and index, checked against how the app calls them.

The fix scripts in `supabase/migrations/` were tested against a local copy of the schema (see `supabase/tests/`). Every action the app performs gives the same result before and after. Only the security holes below change.

## Status (updated 2026-11-14)

| Migration | Covers | Status |
|---|---|---|
| `20261020190856_lock_down_profile_privileges_and_functions.sql` | #1, #2, #3, #6, #7 | **Applied** 2026-10-20 |
| `20261020193031_foreign_key_indexes.sql` | #9 (new indexes) | **Applied** 2026-10-20 |
| `20261114192733_consolidate_rls_policies.sql` | #8, plus revoking `check_is_admin` from anon (#7) | **Applied** 2026-11-14 |
| `20261114192908_consolidate_train_sessions_policies.sql` | #8 for `train_sessions`, which the file above missed | **Applied** 2026-11-14 |
| `20261114192924_drop_duplicate_share_code_index.sql` | #9 (duplicate index) | **Applied** 2026-11-14 |
| `20261114193939_add_get_shared_entry.sql` | #4 step 1: narrow share-code lookup function | **Applied** 2026-11-14 |
| `20261114194135_get_shared_entry_exact_metadata.sql` | #4 step 1: metadata returned exactly as stored | **Applied** 2026-11-14 |
| `20261114194555_restrict_cross_user_reads.sql` | #4 step 2 and #5: users read only their own entries and profile | **Applied** 2026-11-14, after the app deploy went live |
| `20261114195109_move_pg_trgm_to_extensions.sql` | #10 (`pg_trgm` only) | **Applied** 2026-11-14 |

Every fix in this report is now live. What's left is accepted as is:
- **#11, leaked-password protection:** it needs a Supabase Pro plan, and this project is on the free plan, so the setting stays off. Supabase refused the change with "available on Pro Plans and up". Revisit if the project upgrades.
- **#10, `pg_net` in `public`:** unused and can't be moved with `SET SCHEMA`. It's harmless where it is.

Expected security advisor warnings from now on:
- `pg_net` in `public`
- `check_is_admin`, `delete_user_account` and `get_shared_entry` callable by signed-in users (all intended)
- leaked-password protection off

## Share links and email exposure (#4, #5)

**Problem:**
- Any signed-in user could `select *` from `coffee_entries` and get 164 of 167 entries (every shared entry of every public-archive user), including `notes`, `map_data` and all `metadata`.
- They could also read all 20 profiles in full, including `email` and `is_admin`.
- The only feature that needed any cross-user read was the share-code import (`fetchCoffeeByCode` in `app/actions.ts`, called from `components/LogEntryForm.tsx`).

**Fix, in three steps whose order keeps share links working throughout:**
1. **Database (applied):** add `public.get_shared_entry(code)`.
   - It is `SECURITY DEFINER` with `search_path = ''`, and only signed-in users can call it.
   - It returns `coffee_name`, `roaster_name`, `origin_country`, `flavor_notes`, plus only the `process`, `variety`, `elevation` and `caffeine` metadata keys, for one exact code, and only when the owner's archive is public.
   - It is additive and changes no existing access.
2. **App (this branch):** `fetchCoffeeByCode` calls `supabase.rpc('get_shared_entry', { code })` instead of reading `coffee_entries` joined to `profiles`. The input validation, error messages and returned shape are unchanged.
3. **Database (applied 2026-11-14):** `20261114194555_restrict_cross_user_reads.sql`.
   - `coffee_entries_select` becomes "admin, or own rows".
   - `profiles_select` becomes "admin, or own row".
   - **Apply only after step 2 is deployed to production.** Before that, the live app still reads shared entries directly, so its import would stop finding coffees.

**Why nothing else breaks:** every other `coffee_entries` and `profiles` query in the app filters to the caller's own id. The only exceptions are the admin tools, which keep full access through `check_is_admin()`. `global_coffee_catalog` reads only the caller's own profile row.

**Verification:**
- **Function on production, before switching the app:**
  - For all 164 share codes, running as a real non-admin user, the function returned field-for-field identical results to the old query (`coffee_name`, `roaster_name`, `origin_country`, `flavor_notes`, and the metadata restricted to the four keys).
  - Unknown codes return nothing, and visitors who aren't signed in are refused.
  - A first version used `jsonb_strip_nulls`, which dropped keys stored as JSON null. The app shows "N/A" either way, but 57 codes weren't byte-identical, so `20261114194135` replaced it with an exact copy of the stored keys.
- **Both steps on the test copy, each compared with the state before it:**
  - **Step 1** only added the `SHARE` checks:
    - other user's public code: 1 row
    - own code: 1 row
    - private owner's code: 0 rows
    - unknown code: 0 rows
    - anon: refused
    - private metadata key: never returned
  - **Step 2** narrowed only what regular users can read: they now see their own profile and entries, and reading another user's entries or email returns 0 rows. Every admin read and write check, the triggers, and the share import were unchanged.
  - Both migrations can be re-run safely, and replaying every migration from the October snapshot ends in the same state.
- **App:** `tsc --noEmit` passes. ESLint reports the same 10 existing findings as `main` and none in the changed lines.

**Production check after step 3** (deploy `dpl_6fj1gEk1e55xsLznf4JUQmYxM6Di`, commit `92cf572`, live on `the-coffee-journal.com`, then the migration). All read-only, as a real non-admin user and the real admin:
- **Share import:** the non-admin user looked up all 164 share codes, 163 of them owned by other users. All 164 were found, and the payload was identical to the expected one computed from the raw data.
- **Non-admin user:**
  - sees exactly their own profile and entry
  - sees 0 other profiles, 0 other emails and 0 other users' entries
  - prompts and roasters are unchanged, and the catalog is still empty for them
- **Admin:** still sees all 20 profiles with emails, all 167 entries, the 147 normalization-log rows and the 157-row catalog. The admin user list's per-user entry counts total 167.
- **Writes:** the settings save (with `returning *`) and new journal entries (with the app's read-back columns) still pass. Self-granting `is_admin` is still refused.
- **Anon:** no profiles or entries, can't call `get_shared_entry`, and still sees roasters.
- **Data and logs:** content checksums are unchanged. The only "permission denied" in the logs is the deliberate test above.
- **Advisors:** one new finding, `get_shared_entry` callable by signed-in users (lint 0029). That's intended; it's the share lookup, and it exposes only what owners chose to share.

**Residual risk:** share codes are 5 characters from a 31-character alphabet (about 28.6 million combinations). Someone who guesses a valid code sees only the five fields its owner chose to share. Rate limiting the lookup would be a further hardening step, not needed now.

## 2026-11-14 update

### Collation version mismatch (new, fixed)

Supabase upgraded the database from Postgres 17.6 to 17.11. The upgrade moved the ICU text-sorting library from collation version 153.120 to 153.121, but the database still recorded the old version. Postgres then logged a "collation version mismatch" warning on almost every connection: 8,873 of the 8,876 log lines in the 24 hours before the fix.

The risk was that indexes on text columns might be stored in an order the new library disagrees with. That can make lookups miss rows or let duplicates past unique constraints. Before the fix there were no duplicate share codes, roaster names or prompt slugs.

Fix, run as the database owner (`postgres`):
1. `reindex table` on `ai_insights`, `coffee_entries`, `prompts` and `roasters`: the four app tables with text indexes, 10 indexes in all. All came back valid.
2. `alter database postgres refresh collation version;`. The recorded version is now 153.121, matching the library.

No collation warnings have been logged since; before, there were about six a minute. This is database maintenance rather than a schema change, so it isn't a migration file. If a future Postgres upgrade brings the warning back, repeat both steps.

Not covered: text indexes in Supabase's own `auth` and `storage` schemas are owned by Supabase's service roles and can't be rebuilt from this account. Risk is low:
- Storage holds no files.
- `auth` has no duplicate emails or identities, and its unique text indexes are mostly random tokens.
- This was a patch-level library update.

If it ever matters, Supabase support can rebuild those.

`template1` (Supabase's internal template for new databases) still records 153.120. The app never connects to it, and it wasn't the source of the warnings.

### Access-rule cleanup (applied)

Before applying, the test copy was re-checked against production: all 32 rule definitions, all 10 functions' settings and permissions, and the two trigger bodies matched exactly. The cleanup was then tested in isolation, comparing today's production state with production plus the cleanup alone. The only difference was the intended one: visitors who aren't signed in can no longer call `check_is_admin`.

That isolated test also exposed a gap: the original script never covered `train_sessions`. Its 2 rules were unchanged, so nothing broke, but they still re-checked the user on every row. The new file `20261114192908_consolidate_train_sessions_policies.sql` covers them. It was tested equivalent too, including that users still can't insert or read other users' training sessions.

Verified on production after applying:
- **Data unchanged:** row counts and content checksums of all 11 tables (10 app tables plus `auth.users`) are identical before and after.
- **Rules:** all 24 live rules are byte-identical to the tested versions.
- **What each role sees:** calculated straight from the data, then compared with what each role actually gets through the rules:
  - **Regular user:** exact match in all 11 categories.
  - **Admin:** exact match in all 11 categories. That includes every profile and entry, the 147 normalization-log rows and the 157-row catalog.
  - **Visitor not signed in:** still sees only the public roaster list.
- **Writes (checked with `EXPLAIN`):**
  - The settings save and adding a journal entry still pass.
  - Self-granting `is_admin` or `approved` is still refused.
  - Anonymous `check_is_admin` is now refused.
- **Query plans:** `auth.uid()` and `check_is_admin()` now show as `InitPlan`, meaning they're evaluated once per query.

Advisors after the 2026-11-14 changes:
- **Security: 6 → 4**, all expected: `pg_trgm` and `pg_net` in `public`; `check_is_admin` and `delete_user_account` callable by signed-in users (intended); leaked-password protection off.
- **Performance: 87 → 14.** All 71 slow-rule and duplicate-rule warnings are gone. The 14 left are informational "unused index" notes: the upgrade reset the usage counters, and nobody has signed in since.

## Verified on production after the 2026-10-20 changes
- Signed-in users can no longer update `is_admin`, `approved` or `is_tester`, or insert profiles. The six settings columns are still writable.
- `get_global_suggestions`, `search_global_roasters` and the trigger functions can no longer be called over the API. `delete_user_account` works for signed-in users only.
- Both auth triggers are enabled, and neither reads `is_admin` or `is_tester` from metadata any more.
- All 8 new indexes are valid. All 32 access rules are untouched.
- User data is unchanged: 1 admin, 8 testers, 20 approved users, 10 screen names.

Regression check on production (2026-10-20 19:40 UTC). These ran as a real non-admin user and the real admin, inside read-only transactions; writes were checked with `EXPLAIN`, which runs permission checks without executing.
- **Non-admin:**
  - sees their own profile and entries, prompts and roasters
  - gets 0 rows from the admin catalog
  - `check_is_admin()` returns false
- **Admin:** sees all 20 profiles, every entry, the normalization logs and the catalog.
- **Writes:**
  - The settings save (all 6 columns, with `returning *`) and new journal entries still pass.
  - Updating `is_admin`, `approved` or `is_tester` is refused with "permission denied".
  - Anonymous `get_global_suggestions` is refused with "permission denied".
- **Sign-up/sign-in trigger:**
  - Its exact upsert statement plans cleanly under `search_path=''`.
  - Both triggers are enabled, run as `postgres`, and `postgres` can write `profiles`.
  - `supabase_auth_admin` no longer has EXECUTE on them. That's fine: Postgres only checks EXECUTE when a trigger is created, which the production-style test copy confirmed.
- **Logs:** no errors or "permission denied" in the Postgres, PostgREST or pooler logs since the change. Nobody has signed in or written data since, so the next real sign-in is the first live use of the new trigger.

Unrelated bug found during this check, not caused by these migrations: `app/layout.tsx` reads the theme from `user.user_metadata.theme`, but the settings page saves it to `profiles.theme`. The app never writes the metadata value, so a chosen theme likely reverts to the default on the next page load. Fix: read `profiles.theme` in the layout.

Advisors after applying:
- **Security warnings: 24 → 6.** The 6 left are expected:
  - `pg_trgm` and `pg_net` are still in `public` (#10)
  - `check_is_admin` is still callable by anon (fixed 2026-11-14)
  - `check_is_admin` and `delete_user_account` are callable by signed-in users (intended)
  - leaked-password protection is off (#11)
- **Unindexed foreign keys: 9 → 0.**
- The RLS performance warnings remained until the 2026-11-14 cleanup.
- The new indexes show as "unused" until traffic hits them. That's expected.

Names used in the rest of this report:

| Name | File |
|---|---|
| **Migration 1** | `20261020190856_…` |
| **Migration 2** | `20261114192733_…` plus `20261114192908_…` (`train_sessions`) |
| **Migration 3** | `20261020193031_…` plus `20261114192924_…` |

---

## Summary

| # | Severity | Issue | Source | Fix |
|---|---|---|---|---|
| 1 | **Critical** | Any signed-in user can make themselves admin (or approved, or tester) | Manual (not flagged by the advisors) | Migration 1 |
| 2 | **Critical** | Anyone, signed in or not, can read every user's coffee entries, including private notes, via `rpc/get_global_suggestions` | Advisor 0028 | Migration 1 |
| 3 | **High** | Testers granted in the admin panel lose tester access at their next sign-in, and screen names are wiped at sign-in | Manual (bug) | Migration 1 |
| 4 | **High** | Any signed-in user can read nearly every other user's full journal, including notes, through the share-code policy | Manual | Recommendation (needs app change) |
| 5 | Medium | Any signed-in user can read every other user's email address | Manual | Recommendation (needs app change) |
| 6 | Medium | 7 functions have no fixed `search_path`; 3 of them are `SECURITY DEFINER` | Advisor 0011 | Migration 1 |
| 7 | Low | Trigger functions and `delete_user_account` can be called over the API | Advisors 0028/0029 | Migration 1 |
| 8 | Perf | 25 policies re-run `auth.uid()` for every row; 46 duplicate-policy warnings | Advisors 0003/0006 | Migration 2 |
| 9 | Perf | 9 foreign keys without an index; 1 duplicate index | Advisor 0001 | Migration 3 |
| 10 | Low | `pg_trgm` and `pg_net` are installed in the `public` schema | Advisor 0014 | Recommendation |
| 11 | Low | Leaked-password protection is off | Advisor | Dashboard setting |
| 12 | Info | 6 indexes have never been used | Advisor 0005 | Keep (explained below) |

---

## Details

### 1. Anyone signed in can become admin (Critical)

There are two separate ways to do it:

1. **Direct table update.** The policy `Users can update own profile` lets a user update their own row, and the `authenticated` role can write every column. From the browser console, with the public anon key:
   ```js
   supabase.from('profiles').update({ is_admin: true, approved: true }).eq('id', myId)
   ```
   This succeeds. The same works for `approved`, which bypasses the waitlist, and for `is_tester`.
2. **User metadata.** The `handle_new_user` and `handle_user_sync` triggers copy `is_admin` and `is_tester` from `raw_user_meta_data` into `profiles`. Users control that metadata, through `supabase.auth.signUp({ options: { data: { is_admin: true } } })` or `supabase.auth.updateUser({ data: { is_admin: true } })`.

The admin panel trusts `profiles.is_admin` (`ensureAdmin` in `app/actions.ts`), so either route gives full admin access, including approving users and deleting roasters. RLS also lets admins read and edit every coffee entry.

Both routes were reproduced on the test copy (see "How this was verified").

**Fix (migration 1):**
- Remove table-wide `INSERT` and `UPDATE` on `profiles` for `anon` and `authenticated`. Allow updates only to the six columns the settings page writes: `screen_name`, `experience_level`, `theme`, `global_roaster_search`, `is_public_archive` and `updated_at`.
- Rewrite both triggers so they never read privileged flags from metadata. New users get the column defaults (`false`).

**Compatibility:** `approved`, `is_tester` and `waitlist_ignored` are changed through `createAdminClient()` (the service role), which these grants don't affect. Profiles are created by the trigger, never by the app. Existing rows are untouched, so the current admin keeps admin access. After this change, grant admin with SQL or the table editor, not through user metadata.

### 2. Anonymous access to all journal data (Critical)

`get_global_suggestions(search_term, target_column)` is `SECURITY DEFINER`, which means it runs with the owner's rights and skips RLS. It builds its query from any column name it's given, and `anon` can call it. So `POST /rest/v1/rpc/get_global_suggestions {"search_term":"", "target_column":"notes"}` returns notes from every user's entries. The same works for `user_id`, `share_code` and any other column. `search_global_roasters` similarly leaks roaster names across all users.

The app calls neither function. Roaster suggestions come from the `roasters` table.

**Fix:** revoke `EXECUTE` from `public`, `anon` and `authenticated`. The functions are kept, so the change can be undone. Drop them later once you're sure nothing external uses them.

### 3. Sign-in resets tester flags and screen names (High, bug)

`handle_user_sync` runs on every `UPDATE` of `auth.users`, and Supabase updates that table at every sign-in (`last_sign_in_at`). On each run it overwrites:
- `is_tester` with the metadata value, which is `false` for users made testers in the admin panel
- `screen_name` with the metadata value, which is usually `null`

Production data matches this. All 4 testers who were granted in the admin panel got the flag after their last sign-in, so they will lose tester access the next time they sign in. 10 of 20 profiles have no screen name.

**Fix:** on sign-in, sync only `email`. `screen_name` is filled from metadata only if the profile has none. Privileged flags are never touched.

### 4. The share policy exposes full journals (High, recommendation)

The `coffee_entries` select policy (`Secure Code Discovery`, which is also duplicated as `Sovereignty-Safe Share Code Access`) allows:
```sql
share_code is not null and owner.is_public_archive = true
```
It doesn't require the share code to match anything, so any signed-in user can run `select * from coffee_entries` and get every shared entry. That is 162 of 165 entries today, because all 20 profiles default to `is_public_archive = true`. Those rows include `notes`, `map_data` and `metadata`.

The share-code lookup (`app/actions.ts` around line 455) only needs `coffee_name`, `roaster_name`, `origin_country`, `flavor_notes` and `metadata` for one code.

**Recommendation (separate change: SQL plus app code):**
1. Add `get_shared_entry(code text)`. It is `SECURITY DEFINER` with `search_path` set, and returns only those five columns for a single matching code where the owner's archive is public.
2. Switch the lookup in `app/actions.ts` to `supabase.rpc('get_shared_entry', { code })`.
3. Then remove the `share_code is not null and exists(...)` branch from the `coffee_entries_select` policy.

This isn't in the migrations, because removing the branch before the app change would break share links.

### 5. Email addresses are visible to every user (Medium, recommendation)

The policy `Public archive profiles are viewable` lets any signed-in user read every column of public-archive profiles, including `email`, `is_admin` and `approved`.

**Recommendation:** move the admin user list (`app/actions.ts` around line 780) to `createAdminClient()`. Change `select('*')` in `app/(journal)/settings/page.tsx` to an explicit column list. Then revoke `SELECT (email)` on `profiles` from `authenticated`. Changing the code first keeps both pages working.

### 6. Functions without a fixed `search_path` (Medium)

Affected: `handle_user_sync`, `handle_new_user` and `get_global_suggestions` (all `SECURITY DEFINER`), plus `search_global_roasters`, `slugify`, `update_updated_at_column` and `check_roaster_similarity`.

**Fix:** set `search_path` on each one. It's `''` where the body only uses built-ins or fully qualified names, `public` for functions that query app tables, and `public, extensions` for `check_roaster_similarity`, so `similarity()` still resolves if `pg_trgm` is moved later. Function bodies are unchanged.

[Lint 0011 docs](https://supabase.com/docs/guides/database/database-linter?lint=0011_function_search_path_mutable)

### 7. Functions callable over the API (Low)

- `handle_new_user`, `handle_user_sync` and `rls_auto_enable` are trigger functions. Calling them errors anyway, but they shouldn't be exposed. **Fix:** revoke `EXECUTE`. Postgres doesn't check `EXECUTE` when a trigger fires, and this was tested.
- `delete_user_account`: **fix:** revoke from `anon`. The settings page only calls it for signed-in users.
- `check_is_admin`: **fix:** revoke from `anon` after migration 2. It has to stay callable by signed-in users because RLS policies call it as them, and it only reveals the caller's own flag. The advisor will keep listing it for `authenticated`. That listing is expected.

[Lint 0028 docs](https://supabase.com/docs/guides/database/database-linter?lint=0028_anon_security_definer_function_executable) · [Lint 0029 docs](https://supabase.com/docs/guides/database/database-linter?lint=0029_authenticated_security_definer_function_executable)

### 8. RLS performance (Perf)

- Policies call `auth.uid()` directly, so it runs once per row. Wrapped as `(select auth.uid())`, it runs once per query. [Lint 0003 docs](https://supabase.com/docs/guides/database/database-linter?lint=0003_auth_rls_initplan)
- Several tables have overlapping policies. `coffee_entries` has 9, with 6 of them for `SELECT`. `ai_insights` has 4 that are effectively identical. Many target the `public` role, which includes `anon`, so Postgres evaluates them for every role. [Lint 0006 docs](https://supabase.com/docs/guides/database/database-linter?lint=0006_multiple_permissive_policies)

**Fix (migration 2):** one policy per table and action, targeted at `authenticated`. Each new policy is the logical OR of the ones it replaces. The anon access that was dropped always evaluated to false (`auth.uid()` is null for anon), so anonymous visitors lose nothing.

### 9. Indexes (Perf)

**Fix (migration 3):** add indexes for 8 foreign-key columns on `brewing_comparisons`, `flavor_training_sessions`, `normalization_logs` and `train_sessions`. These speed up the `ON DELETE CASCADE` and `SET NULL` work when an account or entry is deleted. Also drop `idx_coffee_entries_share_code`, which exactly duplicates the unique-constraint index `coffee_entries_share_code_key`.

[Lint 0001 docs](https://supabase.com/docs/guides/database/database-linter?lint=0001_unindexed_foreign_keys)

### 10. Extensions in `public` (Low, recommendation)

- `pg_trgm`: **moved 2026-11-14** with `alter extension pg_trgm set schema extensions;` (`20261114195109`). Supabase allowed the command even though the extension is owned by `supabase_admin`. It was tested first on the replica, together with the drop-and-recreate fallback; both left the trigram index valid and the access matrix identical.
  - Checked on production afterwards:
    - extension is in `extensions`, with no trigram functions left in `public`
    - `roasters_name_trgm_idx` is valid, and the roaster data is unchanged
    - `check_roaster_similarity()` still works, and roaster `ILIKE` search, the share lookup, and user and admin reads are unchanged
  - The lint 0014 warning for `pg_trgm` is gone.
- `pg_net`: it can't be moved with `SET SCHEMA`. Nothing uses it: the queue is empty and no triggers or webhooks reference it. Either leave it, or disable it and re-enable it into `extensions` from Dashboard → Database → Extensions.

[Lint 0014 docs](https://supabase.com/docs/guides/database/database-linter?lint=0014_extension_in_public)

### 11. Leaked-password protection (Low)

**Accepted as off (2026-11-14):** it's only available on Pro plans and above, and this project is on the free plan. Enabling it was attempted and refused. If the project upgrades, turn it on in Dashboard → Authentication → Attack Protection. It checks new passwords against HaveIBeenPwned. [Docs](https://supabase.com/docs/guides/auth/password-security#password-strength-and-leaked-password-protection)

### 12. Unused indexes (Info): no action

With 165 entries, Postgres prefers sequential scans, so these indexes show zero use. `idx_train_sessions_user_id`, `idx_train_sessions_created` and `idx_image_extract_log` back features in progress (train history) and the image-extraction rate limit, and they'll be used as the data grows. Revisit when tables reach thousands of rows.

---

## Triage by implementation risk (lowest first)

"Risk" means the chance the change breaks something that works today. Each tier's risks are listed under the table.

| Rank | Fix | Issue | Risk | Value | Needs app change? |
|---|---|---|---|---|---|
| 1 | Add FK indexes, drop the duplicate share-code index | #9 | **None** | Low | No |
| 2 | Revoke API access to trigger functions; revoke anon on `delete_user_account` | #7 | **None** | Low | No |
| 3 | Pin `search_path` on 7 functions | #6 | **Very low** | Medium | No |
| 4 | Revoke the unused leaky RPCs `get_global_suggestions` and `search_global_roasters` | #2 | **Very low** | **Critical** | No |
| 5 | Turn on leaked-password protection | #11 | Very low | Low | No (dashboard) |
| 6 | Stop the sign-in trigger copying admin/tester flags and wiping screen names | #1b, #3 | Low | **Critical** + bug fix | No |
| 7 | Limit profile updates to the 6 settings columns | #1a | Low | **Critical** | No |
| 8 | Consolidate RLS policies and wrap `auth.uid()` | #8 | Low–medium | Low today | No |
| 9 | Move `pg_trgm` to the `extensions` schema | #10 | Low–medium | Low | No |
| 10 | Hide emails from other users | #5 | Medium | Medium | **Yes** |
| 11 | Replace the share-code policy with a single-code lookup function | #4 | Medium–high | High | **Yes** |
| — | `pg_net` in `public`, unused indexes | #10, #12 | — | — | Leave as is |

**Tier 1, ranks 1–2 (nothing in the app depends on these).**
- Indexes are purely additive. The dropped index has an identical unique index next to it.
- Trigger functions already error if called directly.
- Calling `delete_user_account` without signing in already did nothing.

**Tier 2, ranks 3–5 (the app is unaffected; something outside the app could be).**
- `search_path` only changes how names are looked up. The function bodies are the same, and their outputs were tested identical.
- The two RPCs aren't called anywhere in the app. The only risk is a script or tool outside this repo calling them.
- Leaked-password protection only affects sign-ups and password changes, which could now reject a known-breached password.
- **Rank 4 is the best risk-to-value trade in the whole list:** it closes a critical leak and needs no code.

**Tier 3, ranks 6–7 (intended behavior changes; small, known blast radius).**
- After rank 6, admin and tester access can't be granted through user metadata any more. Use the admin panel for testers, and SQL or the table editor for admins.
- Rank 7 breaks any write to `profiles` with a user's session outside the six settings columns. The code was traced: there are none (the admin actions use the service role).
- Both are in migration 1 and close the critical self-promote-to-admin hole.

**Tier 4, ranks 8–9 (wide surface, little benefit at today's scale).**
- Rank 8 rewrites every RLS policy in the app. It was tested equivalent, but it has the largest blast radius of the SQL-only fixes. With under 200 rows per table, the speed gain isn't noticeable yet. It can wait until after ranks 1–7 have been live for a while.
- Rank 9 moves an extension other code relies on. It's safe in testing, but the payoff is just a cleaner advisor report.

**Tier 5, ranks 10–11 (need a coordinated database + app deploy).** Order matters. Ship the app change first, then the SQL. Doing it the other way round breaks the admin user list (rank 10) or share links (rank 11). Both need their own tested PR.

### Suggested sequence

1. Apply ranks 1–7 together. They are migration 1 plus migration 3, and there is no app deploy.
2. Turn on leaked-password protection (rank 5) in the dashboard.
3. After about a week with no issues, apply migration 2 (rank 8).
4. Plan ranks 10–11 as a separate feature PR. Do rank 9 opportunistically.

## Rollout plan

1. **Migration 1 (security lockdown).** Apply first. It closes #1, #2, #3, #6 and #7.
2. **Migration 2 (RLS consolidation).** Can go in at the same time or after.
3. **Migration 3 (indexes).** Any time.
4. Then the follow-up code change for #4 and #5, the `pg_trgm` move, and the leaked-password setting.

To apply, use one of these. Afterwards, re-run the advisors.
- **Supabase CLI:** `supabase db push`. The migration production already ran on 2026-07-03 (`20260703184345_security_harden_rls_policies.sql`) is now in the repo, and the applied files are named with the versions production recorded. Local and remote history match. As of 2026-11-14 every file is applied, so the CLI has nothing left to apply.
- **SQL editor:** paste each file in order.
- **Supabase connector:** ask Claude to apply them.

Rollout notes:
- Production's `postgres` role owns every table and function these scripts change (checked 2026-10-20), so they run without a superuser.
- Each file runs in a single transaction. If any statement fails, nothing changes.
- All three files can safely be run twice.
- Replacing policies briefly locks each table. With fewer than 200 rows per table, that takes milliseconds.
- Deploy order doesn't matter. No app code changes are needed for these three migrations.

Expected remaining advisor warnings:
- `check_is_admin` executable by `authenticated` (intended)
- `pg_net` in public (until handled)
- leaked-password protection (until enabled)
- the unused-index notes

### Rollback

All changes are grants, policies, function bodies and indexes. No data is changed. To roll back:
- Migration 1: re-grant `insert, update on public.profiles to authenticated`, and restore the old function bodies from `supabase/tests/prod_schema_replica.sql`.
- Migration 2: re-create the old policies from the same file.
- Migration 3: drop the new indexes.

## How this was verified

Run it yourself with `supabase/tests/run_checks.sh`; see `supabase/tests/README.md`.

**Production (read-only):** I inspected the advisors, all RLS policies, function definitions, owners and grants, triggers on `auth.users`, column-level grants, foreign keys and their delete rules, views (`global_coffee_catalog`), index usage, migration history and aggregate data counts.

**App code:** I traced every Supabase call in the app.
- The only RPC call is `delete_user_account`.
- The only profile write made with the user's own session is `updateProfile`. The rest go through the service role.
- The browser client isn't used. Middleware only reads the session, and the auth callback makes no database calls.

**Test copy.** I built a local Postgres 16 copy of the production schema with production's account setup:
- a non-superuser owner runs the migrations
- `supabase_auth_admin` writes sign-ups and sign-ins

Results before and after the migrations:
- **Same:**
  - All 44 read checks: 4 users × 11 tables/views, including the admin catalog view.
  - 41 of the 42 app query and write checks: settings save and the `select('*')` settings page, journal create/edit/delete/search, AI insight upsert, comparisons, training sessions, image-extract log, normalization log and admin undo, the admin user list with entry counts, the admin catalog, roaster upsert and delete, prompts, share-code lookup, and account deletion.
  - The 42nd check, `delete_user_account` without signing in, is now refused; before, it did nothing.
- **Changed (intended):** self-granting `is_admin`, `approved` or `is_tester` → permission denied. Anonymous calls to `get_global_suggestions`, `search_global_roasters`, `handle_user_sync` and `check_is_admin` → permission denied.

**Triggers.** All of these run as the production accounts:
- sign-up with admin or tester metadata now gives `false` (was `true`)
- `updateUser` metadata now gives `false` (was `true`)
- an admin-panel tester keeps tester access after sign-in (was reset)
- the screen name survives sign-in (was wiped)

These are unchanged:
- a plain sign-up still creates a profile
- email changes still sync
- the existing admin keeps admin access
- `approved` flags are untouched
- new tables still get RLS automatically
- account deletion still removes all of the user's rows
- `slugify` and `check_roaster_similarity` return the same results

**Other checks:**
- Every migration can be applied twice without errors.
- The query plan confirms `auth.uid()` and `check_is_admin()` are now evaluated once per query instead of once per row.

**Not covered:** the test copy is Postgres 16 and production is 17; none of the features used differ between them. Supabase's internal roles (`authenticator`, `supabase_admin`) aren't modeled, and these migrations don't change their access.
