-- =============================================================================
-- RLS performance cleanup for train_sessions (missed by 20261114192733).
-- Status: APPLIED to production 2026-11-14 (version 20261114192908).
-- Same pattern as flavor_training_sessions: wrap auth.uid() in (select ...) so
-- it runs once per query, and target authenticated instead of public.
--
-- Backwards compatibility: identical access. The dropped anon access always
-- evaluated to false (auth.uid() is null for anon). Safe to re-run.
-- =============================================================================

begin;

drop policy if exists "Users can insert own train sessions" on public.train_sessions;
drop policy if exists "Users can read own train sessions"   on public.train_sessions;

drop policy if exists train_sessions_insert on public.train_sessions;
create policy train_sessions_insert on public.train_sessions
  for insert to authenticated with check ((select auth.uid()) = user_id);

drop policy if exists train_sessions_select on public.train_sessions;
create policy train_sessions_select on public.train_sessions
  for select to authenticated using ((select auth.uid()) = user_id);

commit;
