-- Status: APPLIED to production 2026-12-01 (version 20261201004313). Additive; applied before the app deploy.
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

-- Defence in depth: a stored recipe is a small, server-sanitised object.
alter table public.saved_recipes
  drop constraint if exists saved_recipes_recipe_size,
  add constraint saved_recipes_recipe_size check (pg_column_size(recipe) <= 16384);

-- Enforce the limits atomically. The server checks them first for a friendly
-- message, but parallel requests could otherwise all pass that check. The
-- advisory lock serialises inserts per user for the rest of the transaction.
create or replace function public.enforce_saved_recipe_limits()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  total int;
  same_coffee int;
  k text := lower(btrim(regexp_replace(coalesce(new.roaster_name, ''), '\s+', ' ', 'g'))) || '|' ||
            lower(btrim(regexp_replace(coalesce(new.coffee_name, ''), '\s+', ' ', 'g')));
begin
  perform pg_advisory_xact_lock(hashtextextended('saved_recipes:' || new.user_id::text, 0));
  select count(*) into total from public.saved_recipes where user_id = new.user_id;
  if total >= 100 then
    raise exception 'saved_recipes_limit_total' using errcode = 'check_violation';
  end if;
  select count(*) into same_coffee from public.saved_recipes s
   where s.user_id = new.user_id
     and lower(btrim(regexp_replace(coalesce(s.roaster_name, ''), '\s+', ' ', 'g'))) || '|' ||
         lower(btrim(regexp_replace(coalesce(s.coffee_name, ''), '\s+', ' ', 'g'))) = k;
  if same_coffee >= 5 then
    raise exception 'saved_recipes_limit_per_coffee' using errcode = 'check_violation';
  end if;
  return new;
end $$;

revoke all on function public.enforce_saved_recipe_limits() from public, anon, authenticated;

drop trigger if exists saved_recipes_limits on public.saved_recipes;
create trigger saved_recipes_limits before insert on public.saved_recipes
  for each row execute function public.enforce_saved_recipe_limits();
