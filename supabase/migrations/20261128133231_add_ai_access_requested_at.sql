-- =============================================================================
-- Record AI-access requests from the locked AI Insights page.
-- Status: APPLIED to production 2026-11-28 (version 20261128133231).
--
-- Standard users who have logged 5+ coffees can ask for AI & Advanced Logging.
-- The request is stored here (and a Discord notification is sent) so the admin
-- page can show who is waiting. Granting a tier clears it.
--
-- Purely additive. Users can't write it: signed-in users only have UPDATE on
-- six settings columns (20261020190856). The server action writes it with the
-- service role after checking eligibility.
-- =============================================================================

begin;

alter table public.profiles
  add column if not exists ai_access_requested_at timestamptz;

comment on column public.profiles.ai_access_requested_at is
  'When the user requested AI & Advanced Logging access from the locked AI page; cleared when a tier is granted.';

commit;
