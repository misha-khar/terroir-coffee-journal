-- =============================================================================
-- Access tiers, step 2 of 2: drop the old is_tester flag.
-- Status: PENDING. Apply only after the app version that reads access_tier
-- is live in production; older app versions still select is_tester.
--
-- Nothing in the database (policies, functions, views, triggers) references
-- is_tester. Before dropping, catch anyone whose tester flag was switched on
-- by the old admin page after step 1 ran.
-- =============================================================================

begin;

-- (Guarded so the file can be re-run after is_tester is dropped.)
do $$
begin
  if exists (select 1 from information_schema.columns
             where table_schema = 'public' and table_name = 'profiles' and column_name = 'is_tester') then
    update public.profiles set access_tier = 1 where is_tester = true and access_tier = 0;
  end if;
end $$;

alter table public.profiles drop column if exists is_tester;

commit;
