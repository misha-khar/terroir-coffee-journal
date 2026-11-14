-- =============================================================================
-- RLS performance cleanup: one policy per table/action, auth calls wrapped in
-- (select ...) so they run once per query instead of once per row.
-- Status: APPLIED to production 2026-11-14 (version 20261114192733). See docs/supabase-audit-2026-10-20.md
--
-- Backwards compatibility:
--   Each new policy is the OR of the policies it replaces, so every signed-in
--   user can read and write exactly the same rows as before.
--   Policies move from role "public" to "authenticated". The removed anon
--   access always evaluated to false (auth.uid() is null and check_is_admin()
--   returns null), so anonymous visitors lose nothing they had.
--   Runs in one transaction, so there is no moment without policies.
--   Safe to re-run: every policy is dropped (if present) before it is created.
-- =============================================================================

begin;

-- ---------------------------------------------------------------- ai_insights
drop policy if exists "Users can manage own insight"        on public.ai_insights;
drop policy if exists "Users can manage their own insights" on public.ai_insights;
drop policy if exists "Users can upsert own insight"        on public.ai_insights;
drop policy if exists "Users can view own insight"          on public.ai_insights;

drop policy if exists ai_insights_owner_all on public.ai_insights;
create policy ai_insights_owner_all on public.ai_insights
  for all to authenticated
  using      ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- -------------------------------------------------------- brewing_comparisons
drop policy if exists "Users can manage their own comparisons" on public.brewing_comparisons;

drop policy if exists brewing_comparisons_owner_all on public.brewing_comparisons;
create policy brewing_comparisons_owner_all on public.brewing_comparisons
  for all to authenticated
  using      ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- ------------------------------------------------------------- coffee_entries
drop policy if exists "Admins can manage all entries"               on public.coffee_entries;
drop policy if exists "Individuals can access their own entries"    on public.coffee_entries;
drop policy if exists "Users can only delete their own coffee logs" on public.coffee_entries;
drop policy if exists "Users can only create logs for themselves"   on public.coffee_entries;
drop policy if exists "Secure Code Discovery"                       on public.coffee_entries;
drop policy if exists "Sovereignty-Safe Share Code Access"          on public.coffee_entries;
drop policy if exists "Users can only see their own coffee logs"    on public.coffee_entries;
drop policy if exists "Users can view their own entries"            on public.coffee_entries;
drop policy if exists "Users can only edit their own coffee logs"   on public.coffee_entries;

drop policy if exists coffee_entries_select on public.coffee_entries;
create policy coffee_entries_select on public.coffee_entries
  for select to authenticated
  using (
    (select public.check_is_admin()) is true
    or (select auth.uid()) = user_id
    or (
      share_code is not null
      and exists (
        select 1 from public.profiles p
        where p.id = coffee_entries.user_id
          and p.is_public_archive = true
      )
    )
  );

drop policy if exists coffee_entries_insert on public.coffee_entries;
create policy coffee_entries_insert on public.coffee_entries
  for insert to authenticated
  with check ((select public.check_is_admin()) is true or (select auth.uid()) = user_id);

drop policy if exists coffee_entries_update on public.coffee_entries;
create policy coffee_entries_update on public.coffee_entries
  for update to authenticated
  using      ((select public.check_is_admin()) is true or (select auth.uid()) = user_id)
  with check ((select public.check_is_admin()) is true or (select auth.uid()) = user_id);

drop policy if exists coffee_entries_delete on public.coffee_entries;
create policy coffee_entries_delete on public.coffee_entries
  for delete to authenticated
  using ((select public.check_is_admin()) is true or (select auth.uid()) = user_id);

-- --------------------------------------------------- flavor_training_sessions

drop policy if exists flavor_training_sessions_select on public.flavor_training_sessions;
create policy flavor_training_sessions_select on public.flavor_training_sessions
  for select to authenticated using ((select auth.uid()) = user_id);
drop policy if exists flavor_training_sessions_insert on public.flavor_training_sessions;
create policy flavor_training_sessions_insert on public.flavor_training_sessions
  for insert to authenticated with check ((select auth.uid()) = user_id);
drop policy if exists flavor_training_sessions_delete on public.flavor_training_sessions;
create policy flavor_training_sessions_delete on public.flavor_training_sessions
  for delete to authenticated using ((select auth.uid()) = user_id);

-- ---------------------------------------------------------- image_extract_log
drop policy if exists "Users can insert own extract logs" on public.image_extract_log;
drop policy if exists "Users can read own extract logs"   on public.image_extract_log;

drop policy if exists image_extract_log_insert on public.image_extract_log;
create policy image_extract_log_insert on public.image_extract_log
  for insert to authenticated with check ((select auth.uid()) = user_id);
drop policy if exists image_extract_log_select on public.image_extract_log;
create policy image_extract_log_select on public.image_extract_log
  for select to authenticated using ((select auth.uid()) = user_id);

-- --------------------------------------------------------- normalization_logs
drop policy if exists "Admins can manage logs"                      on public.normalization_logs;
drop policy if exists "Users can log normalization for own entries" on public.normalization_logs;

drop policy if exists normalization_logs_admin_select on public.normalization_logs;
create policy normalization_logs_admin_select on public.normalization_logs
  for select to authenticated using ((select public.check_is_admin()) is true);
drop policy if exists normalization_logs_admin_update on public.normalization_logs;
create policy normalization_logs_admin_update on public.normalization_logs
  for update to authenticated
  using      ((select public.check_is_admin()) is true)
  with check ((select public.check_is_admin()) is true);
drop policy if exists normalization_logs_admin_delete on public.normalization_logs;
create policy normalization_logs_admin_delete on public.normalization_logs
  for delete to authenticated using ((select public.check_is_admin()) is true);
drop policy if exists normalization_logs_insert on public.normalization_logs;
create policy normalization_logs_insert on public.normalization_logs
  for insert to authenticated
  with check (
    (select public.check_is_admin()) is true
    or exists (
      select 1 from public.coffee_entries ce
      where ce.id = normalization_logs.entry_id
        and ce.user_id = (select auth.uid())
    )
  );

-- ------------------------------------------------------------------- profiles
drop policy if exists "Users can insert own profile"         on public.profiles;
drop policy if exists "Admins can view all profiles"         on public.profiles;
drop policy if exists "Public archive profiles are viewable" on public.profiles;
drop policy if exists "Users can view own profile"           on public.profiles;
drop policy if exists "Users can update own profile"         on public.profiles;

drop policy if exists profiles_select on public.profiles;
create policy profiles_select on public.profiles
  for select to authenticated
  using (
    (select public.check_is_admin()) is true
    or (select auth.uid()) = id
    or is_public_archive = true
  );

drop policy if exists profiles_insert_own on public.profiles;
create policy profiles_insert_own on public.profiles
  for insert to authenticated with check ((select auth.uid()) = id);

drop policy if exists profiles_update_own on public.profiles;
create policy profiles_update_own on public.profiles
  for update to authenticated
  using      ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

-- ------------------------------------------------------------------- roasters
drop policy if exists "Admins can delete roasters" on public.roasters;

drop policy if exists roasters_admin_delete on public.roasters;
create policy roasters_admin_delete on public.roasters
  for delete to authenticated
  using ((select auth.uid()) in (select p.id from public.profiles p where p.is_admin = true));

-- No policy for anonymous users calls check_is_admin() any more, so it no longer
-- needs to be callable without signing in. Signed-in users still need it,
-- because the policies above call it as them.
revoke execute on function public.check_is_admin() from public, anon;
grant  execute on function public.check_is_admin() to authenticated;

commit;
