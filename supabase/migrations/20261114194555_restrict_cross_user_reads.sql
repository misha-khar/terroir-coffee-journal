-- =============================================================================
-- Stop signed-in users reading other users' journals and profiles
-- (audit #4 step 2 of 2, and #5).
-- Status: APPLIED to production 2026-11-14 (version 20261114194555), after the
-- app deploy that uses get_shared_entry() went live. See docs/supabase-audit-2026-10-20.md
--
-- Before: any signed-in user could `select *` from coffee_entries and get every
-- shared entry of every public-archive user (notes, map_data, metadata), and
-- read every public-archive profile in full, including email and is_admin.
-- After: users read only their own rows; admins keep full access.
--
-- !! Apply ONLY AFTER the app version that uses get_shared_entry() is live in
-- production. Older app versions read shared entries directly and their
-- share-code import would stop finding coffees.
--
-- Nothing else in the app reads another user's entries or profile:
--   * every coffee_entries/profiles query filters to the caller's own id,
--     except the admin tools, which are covered by check_is_admin();
--   * global_coffee_catalog (security_invoker) only reads the caller's own
--     profile row and relies on the admin branch for entries.
-- Safe to re-run.
-- =============================================================================

begin;

drop policy if exists coffee_entries_select on public.coffee_entries;
create policy coffee_entries_select on public.coffee_entries
  for select to authenticated
  using ((select public.check_is_admin()) is true or (select auth.uid()) = user_id);

drop policy if exists profiles_select on public.profiles;
create policy profiles_select on public.profiles
  for select to authenticated
  using ((select public.check_is_admin()) is true or (select auth.uid()) = id);

commit;
