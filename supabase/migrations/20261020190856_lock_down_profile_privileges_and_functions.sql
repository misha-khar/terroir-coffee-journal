-- =============================================================================
-- Security lockdown: privileged profile flags + exposed database functions
-- Status: APPLIED to production 2026-10-20 (version 20261020190856). See docs/supabase-audit-2026-10-20.md
--
-- Backwards compatibility:
--   * Existing profile rows are not modified (current admins/testers keep their flags).
--   * The app only writes screen_name, experience_level, theme,
--     global_roaster_search, is_public_archive and updated_at with the user's
--     own session (app/actions.ts updateProfile). Those stay writable.
--   * approved / is_tester / waitlist_ignored are written with the service-role
--     client (createAdminClient), which ignores these grants.
--   * Trigger and event-trigger functions do not need EXECUTE for the caller;
--     Postgres only checks that when the trigger is created.
-- =============================================================================

begin;

-- -----------------------------------------------------------------------------
-- 1. Users could grant themselves is_admin / approved / is_tester.
--    The UPDATE policy allows a user to update their own row, and every column
--    was writable, so `PATCH /rest/v1/profiles?id=eq.<me> {"is_admin": true}`
--    worked from the browser. Limit writes to the settings columns.
-- -----------------------------------------------------------------------------
revoke insert, update on public.profiles from anon, authenticated;

grant update (
  screen_name,
  experience_level,
  theme,
  global_roaster_search,
  is_public_archive,
  updated_at
) on public.profiles to authenticated;

-- -----------------------------------------------------------------------------
-- 2. Auth triggers copied is_admin / is_tester from raw_user_meta_data, which
--    the user controls (signUp options.data or auth.updateUser({ data })).
--    That was a second way to become admin.
--    handle_user_sync also ran on every auth.users UPDATE (each sign-in) and:
--      - reset is_tester to false for testers granted from the admin panel
--      - overwrote screen_name with the metadata value (usually null)
--    New behaviour: privileged flags are never read from metadata. On sign-in
--    only the email is synced, and a screen name is only filled in if empty.
-- -----------------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, email, screen_name)
  values (new.id, new.email, new.raw_user_meta_data->>'screen_name')
  on conflict (id) do nothing;
  return new;
end;
$$;

create or replace function public.handle_user_sync()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, email, screen_name)
  values (new.id, new.email, new.raw_user_meta_data->>'screen_name')
  on conflict (id) do update set
    email       = excluded.email,
    screen_name = coalesce(public.profiles.screen_name, excluded.screen_name);
  return new;
end;
$$;

-- -----------------------------------------------------------------------------
-- 3. Unused SECURITY DEFINER search functions bypass RLS and are callable
--    without signing in. get_global_suggestions takes any column name, so
--    /rest/v1/rpc/get_global_suggestions could read notes, user_id, etc. from
--    every user's coffee_entries. The app does not call either function.
--    Revoking keeps the functions in place, so this is easy to undo.
-- -----------------------------------------------------------------------------
revoke execute on function public.get_global_suggestions(text, text) from public, anon, authenticated;
revoke execute on function public.search_global_roasters(text)      from public, anon, authenticated;

-- -----------------------------------------------------------------------------
-- 4. Trigger / event-trigger functions should not be callable over the API.
-- -----------------------------------------------------------------------------
revoke execute on function public.handle_new_user()  from public, anon, authenticated;
revoke execute on function public.handle_user_sync() from public, anon, authenticated;
revoke execute on function public.rls_auto_enable()  from public, anon, authenticated;

-- delete_user_account is used by signed-in users only (app/actions.ts deleteAccount).
revoke execute on function public.delete_user_account() from public, anon;
grant  execute on function public.delete_user_account() to authenticated;

-- -----------------------------------------------------------------------------
-- 5. Pin search_path on the remaining functions (lint 0011).
-- -----------------------------------------------------------------------------
alter function public.get_global_suggestions(text, text)               set search_path = public;
alter function public.search_global_roasters(text)                     set search_path = public;
alter function public.slugify(text)                                    set search_path = '';
alter function public.update_updated_at_column()                       set search_path = '';
alter function public.check_roaster_similarity(text, double precision) set search_path = public, extensions;

commit;
