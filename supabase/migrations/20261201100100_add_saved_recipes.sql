-- Status: NOT YET APPLIED. Additive; apply before the app deploy.
-- Brew Buddy recipes a user starred, attached to one of their journal entries.
-- Kept until the user removes them (or deletes that entry). Users can read
-- their own; only the server (service role) writes, after checking the entry
-- is theirs and the limits (5 per coffee, 100 total).
create table if not exists public.saved_recipes (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references public.profiles(id) on delete cascade,
  entry_id     uuid not null references public.coffee_entries(id) on delete cascade,
  created_at   timestamptz not null default now(),
  coffee_name  text,
  roaster_name text,
  note         text constraint saved_recipes_note_len check (note is null or char_length(note) <= 200),
  conditions   text constraint saved_recipes_conditions_len check (conditions is null or char_length(conditions) <= 500),
  recipe       jsonb not null
);

create index if not exists saved_recipes_user_created_idx on public.saved_recipes (user_id, created_at desc);
create index if not exists saved_recipes_entry_idx on public.saved_recipes (entry_id);

alter table public.saved_recipes enable row level security;

drop policy if exists "Users read own saved recipes" on public.saved_recipes;
create policy "Users read own saved recipes" on public.saved_recipes
  for select to authenticated using ((select auth.uid()) = user_id);

revoke all on public.saved_recipes from anon, authenticated;
grant select on public.saved_recipes to authenticated;

comment on table public.saved_recipes is
  'Starred Brew Buddy recipes, per journal entry (max 5 per coffee, 100 per user). Written only by the service role.';
