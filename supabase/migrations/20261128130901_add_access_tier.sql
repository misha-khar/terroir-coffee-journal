-- =============================================================================
-- Access tiers: replace the is_tester flag with an ordered access level.
-- Status: APPLIED to production 2026-11-28 (version 20261128130901).
--
--   0 = Standard              basic logging, past entries, stats, settings
--   1 = AI & Advanced Logging + AI insights & recs, Train
--   2 = Beta Tester           + features in testing (voice logging, …)
--   Admins (is_admin) get every feature regardless of tier.
--
-- Step 1 of 2: purely additive. Existing testers become tier 1, which keeps
-- exactly the access they have today. is_tester stays until the app no longer
-- reads it; a later migration drops it.
--
-- Security: users can't raise their own tier. Signed-in users only have
-- UPDATE on six settings columns (20261020190856), so this new column isn't
-- writable by them; the admin page writes it with the service role.
-- =============================================================================

begin;

alter table public.profiles
  add column if not exists access_tier smallint not null default 0;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.profiles'::regclass and conname = 'profiles_access_tier_check'
  ) then
    alter table public.profiles
      add constraint profiles_access_tier_check check (access_tier between 0 and 2);
  end if;
end $$;

comment on column public.profiles.access_tier is
  'Feature access level: 0 Standard, 1 AI & Advanced Logging, 2 Beta Tester. Admins (is_admin) get everything.';

-- Current testers keep the same features under the new model.
-- (Guarded so the file can be re-run after is_tester is dropped.)
do $$
begin
  if exists (select 1 from information_schema.columns
             where table_schema = 'public' and table_name = 'profiles' and column_name = 'is_tester') then
    update public.profiles set access_tier = 1 where is_tester = true and access_tier = 0;
  end if;
end $$;

commit;
