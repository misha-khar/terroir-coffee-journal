-- Status: APPLIED to production 2026-12-01 (version 20261201000510). Additive; applied before the app deploy.
-- Brew Buddy's recent recipes. The server keeps only each user's 2 newest
-- (older rows are deleted right after each insert). Users can read their
-- own; only the server (service role) writes.
create table if not exists public.brew_recipes (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  conditions text constraint brew_recipes_conditions_len check (conditions is null or char_length(conditions) <= 500),
  recipe     jsonb not null
);

create index if not exists brew_recipes_user_created_idx on public.brew_recipes (user_id, created_at desc);

alter table public.brew_recipes enable row level security;

drop policy if exists "Users read own brew recipes" on public.brew_recipes;
create policy "Users read own brew recipes" on public.brew_recipes
  for select to authenticated using ((select auth.uid()) = user_id);

revoke all on public.brew_recipes from anon, authenticated;
grant select on public.brew_recipes to authenticated;

comment on table public.brew_recipes is
  'Brew Buddy recent recipes; at most 2 per user (pruned by the server). Written only by the service role.';
