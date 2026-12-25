-- Status: APPLIED to production 2026-12-25.
-- Brew history: one row per brew of a coffee in the journal.
-- Users can read their own; only the server (service role) writes, after
-- validating the values. Additive; apply before the app deploy.

-- Lets brews reference (entry, owner) together, so the database itself refuses
-- a brew attached to someone else's coffee.
create unique index if not exists coffee_entries_id_user_key on public.coffee_entries (id, user_id);

create table if not exists public.brews (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null references public.profiles(id) on delete cascade,
  entry_id       uuid not null,
  brewed_on      date not null,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  method         text constraint brews_method_len check (char_length(method) <= 60),
  grinder        text constraint brews_grinder_len check (char_length(grinder) <= 60),
  grind_setting  text constraint brews_grind_setting_len check (char_length(grind_setting) <= 40),
  dose_g         numeric(6,2) constraint brews_dose_range check (dose_g > 0 and dose_g <= 500),
  water_g        numeric(7,2) constraint brews_water_range check (water_g > 0 and water_g <= 5000),
  yield_g        numeric(7,2) constraint brews_yield_range check (yield_g > 0 and yield_g <= 5000),
  temp_c         numeric(4,1) constraint brews_temp_range check (temp_c >= 0 and temp_c <= 100),
  time_s         integer constraint brews_time_range check (time_s > 0 and time_s <= 172800),
  tds            numeric(5,2) constraint brews_tds_range check (tds > 0 and tds <= 30),
  extraction     numeric(5,2) constraint brews_extraction_range check (extraction > 0 and extraction <= 40),
  rating         numeric(3,1) constraint brews_rating_range check (rating >= 1 and rating <= 10),
  taste          text constraint brews_taste_len check (char_length(taste) <= 500),
  next_try       text constraint brews_next_try_len check (char_length(next_try) <= 300),
  notes          text constraint brews_notes_len check (char_length(notes) <= 1000),
  source         text not null default 'app' constraint brews_source_known check (source in ('app', 'claude')),
  constraint brews_entry_owner_fkey foreign key (entry_id, user_id)
    references public.coffee_entries (id, user_id) on delete cascade
);

create index if not exists brews_entry_idx on public.brews (entry_id, user_id);
create index if not exists brews_user_date_idx on public.brews (user_id, brewed_on desc, created_at desc);

alter table public.brews enable row level security;

drop policy if exists "Users read own brews" on public.brews;
create policy "Users read own brews" on public.brews
  for select to authenticated using ((select auth.uid()) = user_id);

revoke all on public.brews from anon, authenticated;
grant select on public.brews to authenticated;

comment on table public.brews is
  'Brew history, per journal entry (max 5000 per user). Written only by the service role.';

drop trigger if exists set_updated_at_brews on public.brews;
create trigger set_updated_at_brews before update on public.brews
  for each row execute function public.update_updated_at_column();

-- The limit, enforced atomically (parallel inserts are serialised per user).
create or replace function public.enforce_brew_limit()
returns trigger language plpgsql set search_path = '' as $$
begin
  perform pg_advisory_xact_lock(hashtextextended('brews:' || new.user_id::text, 0));
  if (select count(*) from public.brews where user_id = new.user_id) >= 5000 then
    raise exception 'brews_limit_total' using errcode = 'check_violation';
  end if;
  return new;
end $$;
revoke all on function public.enforce_brew_limit() from public, anon, authenticated;

drop trigger if exists brews_limit on public.brews;
create trigger brews_limit before insert on public.brews
  for each row execute function public.enforce_brew_limit();

-- A coffee logged more than once has several entries that share one history.
-- Deleting one of them moves its brews to another entry of the same coffee, so
-- tidying up a duplicate doesn't lose them. With no other entry they go too.
-- Security definer because the user deleting the entry can't write to brews.
create or replace function public.keep_brews_of_deleted_entry()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  coffee text := lower(btrim(regexp_replace(coalesce(old.coffee_name, ''), '\s+', ' ', 'g')));
  roaster text := lower(btrim(regexp_replace(coalesce(old.roaster_name, ''), '\s+', ' ', 'g')));
  other uuid;
begin
  if coffee in ('', 'unknown') or not exists (select 1 from public.brews where entry_id = old.id) then
    return old;
  end if;
  -- The whole account is being deleted: nothing to keep.
  if not exists (select 1 from public.profiles where id = old.user_id)
     or not exists (select 1 from auth.users where id = old.user_id) then
    return old;
  end if;
  select e.id into other from public.coffee_entries e
   where e.user_id = old.user_id and e.id <> old.id
     and lower(btrim(regexp_replace(coalesce(e.coffee_name, ''), '\s+', ' ', 'g'))) = coffee
     and lower(btrim(regexp_replace(coalesce(e.roaster_name, ''), '\s+', ' ', 'g'))) = roaster
   order by e.created_at desc nulls last limit 1;
  if other is not null then
    update public.brews set entry_id = other where entry_id = old.id;
  end if;
  return old;
end $$;
revoke all on function public.keep_brews_of_deleted_entry() from public, anon, authenticated;

drop trigger if exists keep_brews on public.coffee_entries;
create trigger keep_brews before delete on public.coffee_entries
  for each row execute function public.keep_brews_of_deleted_entry();
