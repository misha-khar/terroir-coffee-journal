-- Planned for 2026-12-30 (the project's migration list shows whether it has run).
-- Step 2 of 2: apply AFTER the matching app code is
-- live. The previous app version writes these tables as the signed-in user,
-- so applying this first would stop its voice, link and roaster clean-up.
--
-- The shared roaster list, the clean-up log and the old AI attempt log are now
-- written only by the server.
--
-- To undo (before rolling the app back), re-create the three policies:
--   create policy "Allow authenticated inserts" on public.roasters for insert to authenticated with check (true);
--   create policy image_extract_log_insert on public.image_extract_log for insert to authenticated
--     with check ((select auth.uid()) = user_id);
--   normalization_logs_insert: copy from 20261114192733_consolidate_rls_policies.sql

begin;
drop policy if exists "Allow authenticated inserts" on public.roasters;
drop policy if exists normalization_logs_insert     on public.normalization_logs;
drop policy if exists image_extract_log_insert      on public.image_extract_log;
commit;
