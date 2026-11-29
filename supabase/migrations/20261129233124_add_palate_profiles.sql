-- Status: APPLIED to production 2026-11-29 (version 20261129233124). Additive; applied before the app deploy.
-- One saved palate profile per user. Built on the server from the user's own
-- journal; users can read their own row, only the service role writes it.
create table if not exists public.palate_profiles (
  user_id          uuid primary key references public.profiles(id) on delete cascade,
  summary          text  not null,              -- markdown shown as Palate Analysis
  profile          jsonb not null default '{}', -- structured points the other AI features use
  stats            jsonb not null default '{}', -- numbers computed in code at build time
  note_tags        jsonb not null default '{}', -- per-entry recipe-issue tags, keyed by entry id
  fingerprint      text  not null,              -- hash of the entries + level it was built from
  entry_count      integer not null default 0,
  experience_level text,
  generated_at     timestamptz not null default now()
);

alter table public.palate_profiles enable row level security;

drop policy if exists "Users read own palate profile" on public.palate_profiles;
create policy "Users read own palate profile" on public.palate_profiles
  for select to authenticated using ((select auth.uid()) = user_id);

revoke all on public.palate_profiles from anon, authenticated;
grant select on public.palate_profiles to authenticated;

comment on table public.palate_profiles is
  'Cached palate profile per user (AI-written summary + code-computed stats). Written only by the server (service role).';
