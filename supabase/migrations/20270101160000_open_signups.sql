-- Lets new people in without waiting for approval, with the limits that makes
-- necessary. Nothing opens until an admin turns it on (app_settings.open_signups).
--
-- 1. Accounts are let in once their email is confirmed, up to a daily number.
--    After that they wait in the Admin list as before.
-- 2. Admins can block an account, and that address can't simply sign up again.
-- 3. Limits on how much each person can store.
-- 4. Standard accounts share a part of the daily AI allowance, so they can't
--    use up everyone's.
--
-- Safe to run before the app is updated, and to run twice.
-- To turn off: set open_signups to false (Admin has a switch).

begin;

-- ------------------------------------------------------------- 1. settings
create table if not exists public.app_settings (
  id                   boolean primary key default true check (id),   -- only ever one row
  open_signups         boolean not null default false,
  open_signups_per_day integer not null default 50 check (open_signups_per_day between 0 and 1000),
  updated_at           timestamptz not null default now()
);
insert into public.app_settings (id) values (true) on conflict do nothing;
alter table public.app_settings enable row level security;
revoke all on public.app_settings from anon, authenticated;
grant select, update on public.app_settings to service_role;
comment on table public.app_settings is 'Settings for the whole app. Server only.';

-- ------------------------------------------------------------- 2. blocking
alter table public.profiles add column if not exists blocked_at timestamptz;

create table if not exists public.blocked_emails (
  email_hash text primary key,
  blocked_at timestamptz not null default now()
);
alter table public.blocked_emails enable row level security;
revoke all on public.blocked_emails from anon, authenticated;
grant select, insert, delete on public.blocked_emails to service_role;
comment on table public.blocked_emails is 'Hashes of blocked addresses, kept if the account is deleted. Server only.';

-- The same inbox always gives the same hash: "+tags" are dropped, and dots too for Gmail.
create or replace function public.email_fingerprint(p_email text) returns text
language sql immutable set search_path = '' as $$
  with parts as (
    select split_part(split_part(lower(btrim(p_email)), '@', 1), '+', 1) as name,
           replace(split_part(lower(btrim(p_email)), '@', 2), 'googlemail.com', 'gmail.com') as host)
  select encode(sha256(convert_to(
    case when host = 'gmail.com' then replace(name, '.', '') else name end || '@' || host, 'UTF8')), 'hex')
  from parts
$$;
revoke all on function public.email_fingerprint(text) from public, anon, authenticated;
grant execute on function public.email_fingerprint(text) to service_role;

-- Returns 'ok', 'missing' or 'admin' (admins can't be blocked).
create or replace function public.set_user_blocked(p_user uuid, p_blocked boolean) returns text
language plpgsql set search_path = '' as $$
declare who record;
begin
  select email, is_admin into who from public.profiles where id = p_user for update;
  if not found then return 'missing'; end if;
  if p_blocked then
    if who.is_admin then return 'admin'; end if;
    update public.profiles set approved = false, blocked_at = now() where id = p_user;
    if who.email is not null then
      insert into public.blocked_emails (email_hash) values (public.email_fingerprint(who.email)) on conflict do nothing;
    end if;
  else
    update public.profiles set approved = true, blocked_at = null where id = p_user and blocked_at is not null;
    if who.email is not null then
      delete from public.blocked_emails where email_hash = public.email_fingerprint(who.email);
    end if;
  end if;
  return 'ok';
end $$;
revoke all on function public.set_user_blocked(uuid, boolean) from public, anon, authenticated;
grant execute on function public.set_user_blocked(uuid, boolean) to service_role;

-- ------------------------------------------------------ 3. letting people in
-- Waits for a confirmed email, so made-up addresses can't use the daily places.
-- Places are counted in usage_log, which outlives the account: deleting one
-- doesn't free its place.
create or replace function public.admit_confirmed_user() returns trigger
language plpgsql security definer set search_path = '' as $$
declare s record;
begin
  if new.email_confirmed_at is null then return new; end if;
  if tg_op = 'UPDATE' and old.email_confirmed_at is not null then return new; end if;
  begin
    if exists (select 1 from public.blocked_emails b where b.email_hash = public.email_fingerprint(new.email)) then
      update public.profiles set blocked_at = now() where id = new.id and not approved;
      return new;
    end if;
    select open_signups, open_signups_per_day into s from public.app_settings where id;
    if s.open_signups is not true then return new; end if;
    -- One at a time, so sign-ups at the same moment can't share the last place.
    perform pg_advisory_xact_lock(hashtextextended('open_signups', 0));
    if (select count(*) from public.usage_log
         where bucket = 'signup' and used_at > now() - interval '1 day') >= s.open_signups_per_day then
      return new;
    end if;
    update public.profiles set approved = true
     where id = new.id and not approved and blocked_at is null and not waitlist_ignored;
    if found then
      insert into public.usage_log (user_id, bucket, kind, ai_calls) values (new.id, 'signup', 'signup', 0);
    end if;
  exception when others then
    -- Never stop someone from confirming their email: they wait for approval instead.
    raise warning 'admit_confirmed_user failed: %', sqlerrm;
  end;
  return new;
end $$;
revoke all on function public.admit_confirmed_user() from public, anon, authenticated;

-- Triggers run in name order: this must come after on_auth_user_*, which make the profile.
create or replace trigger zz_admit_confirmed_user after insert or update of email_confirmed_at on auth.users
  for each row execute function public.admit_confirmed_user();

-- ------------------------------------------------------- 4. storage limits
-- Arguments: most rows, most bytes, columns to measure, new rows a day for
-- Standard accounts, and for everyone else (0 = no daily limit).
-- Runs after the statement, so editing a row doesn't count as adding one.
create or replace function public.enforce_storage_limits() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  u uuid; n bigint; today bigint; bytes bigint; per_day integer;
  size_sql text := (select string_agg(format('coalesce(pg_column_size(%I), 0)', c), ' + ')
                      from unnest(string_to_array(tg_argv[2], ',')) c);
begin
  for u in select distinct user_id from changed where user_id is not null loop
    -- So rows added at the same moment are all counted. Edits skip it: deleting a
    -- coffee edits several tables, and locking them all could deadlock.
    if tg_op = 'INSERT' then
      perform pg_advisory_xact_lock(hashtextextended(tg_table_name || ':' || u::text, 0));
    end if;
    execute format('select count(*), coalesce(sum(%s), 0) from public.%I where user_id = $1', size_sql, tg_table_name)
      into n, bytes using u;
    if bytes > tg_argv[1]::bigint then
      raise exception 'storage_limit_size' using errcode = 'check_violation';
    end if;
    if tg_op = 'INSERT' then
      if n > tg_argv[0]::bigint then
        raise exception 'storage_limit_total' using errcode = 'check_violation';
      end if;
      select case when p.is_admin is true or p.access_tier > 0 then tg_argv[4]::integer else tg_argv[3]::integer end
        into per_day from public.profiles p where p.id = u;
      if per_day > 0 then
        execute format('select count(*) from public.%I where user_id = $1 and created_at > now() - interval ''1 day''', tg_table_name)
          into today using u;
        if today > per_day then
          raise exception 'storage_limit_day' using errcode = 'check_violation';
        end if;
      end if;
    end if;
  end loop;
  return null;
end $$;
revoke all on function public.enforce_storage_limits() from public, anon, authenticated;

-- The biggest journal today holds under 40 kB in 147 coffees.
do $$
declare t record;
begin
  for t in select * from (values
    ('coffee_entries',           5000, 5000000, 'coffee_name,roaster_name,origin_country,notes,flavor_notes,metadata,map_data,canonical_slug', 100, 500),
    ('ai_insights',                50, 2000000, 'content',           0, 0),
    ('brewing_comparisons',      2000, 2000000, 'comparison_data',   0, 0),
    ('train_sessions',           2000, 2000000, 'session_data',      0, 0),
    ('flavor_training_sessions', 2000, 2000000, 'brew_notes,flavors', 0, 0)
  ) v(name, most_rows, most_bytes, cols, day_standard, day_other) loop
    execute format('drop trigger if exists storage_limits_insert on public.%I', t.name);
    execute format('drop trigger if exists storage_limits_update on public.%I', t.name);
    execute format('create trigger storage_limits_insert after insert on public.%I referencing new table as changed
      for each statement execute function public.enforce_storage_limits(%L, %L, %L, %L, %L)',
      t.name, t.most_rows, t.most_bytes, t.cols, t.day_standard, t.day_other);
    execute format('create trigger storage_limits_update after update on public.%I referencing new table as changed
      for each statement execute function public.enforce_storage_limits(%L, %L, %L, %L, %L)',
      t.name, t.most_rows, t.most_bytes, t.cols, t.day_standard, t.day_other);
  end loop;
end $$;

-- ------------------------------------------------ 5. AI allowance for Standard
alter table public.usage_log add column if not exists standard boolean not null default false;
comment on column public.usage_log.standard is 'Used by a Standard account (counts towards their shared part of the AI allowance).';

-- The two new limits are optional, so the app's current calls keep working.
drop function if exists public.claim_usage(uuid, text, text, integer, integer, integer, integer, integer);
create or replace function public.claim_usage(
  p_user uuid, p_bucket text, p_kind text, p_ai_calls integer,
  p_per_minute integer, p_per_hour integer, p_ai_calls_per_day integer, p_ai_calls_per_day_everyone integer,
  p_ai_calls_per_day_standard integer default null, p_ai_calls_per_day_all_standard integer default null
) returns text language plpgsql set search_path = '' as $$
declare m bigint; h bigint; d bigint; everyone bigint; all_standard bigint; is_standard boolean;
begin
  -- One at a time. Each check takes milliseconds and use is light.
  perform pg_advisory_xact_lock(hashtextextended('usage_log', 0));
  delete from public.usage_log where used_at < now() - interval '90 days';

  select not (p.is_admin is true or p.access_tier > 0) into is_standard from public.profiles p where p.id = p_user;
  is_standard := coalesce(is_standard, true);

  select count(*) filter (where used_at > now() - interval '1 minute'),
         count(*) filter (where used_at > now() - interval '1 hour'),
         coalesce(sum(ai_calls), 0)
    into m, h, d
    from public.usage_log
   where user_id = p_user and bucket = p_bucket and used_at > now() - interval '1 day';
  if m >= p_per_minute then return 'minute'; end if;
  if h >= p_per_hour then return 'hour'; end if;
  if p_ai_calls > 0 then
    if d + p_ai_calls > p_ai_calls_per_day
       or (is_standard and d + p_ai_calls > p_ai_calls_per_day_standard) then return 'day'; end if;
    select coalesce(sum(ai_calls), 0), coalesce(sum(ai_calls) filter (where standard), 0)
      into everyone, all_standard from public.usage_log where used_at > now() - interval '1 day';
    if everyone + p_ai_calls > p_ai_calls_per_day_everyone then return 'everyone'; end if;
    if is_standard and all_standard + p_ai_calls > p_ai_calls_per_day_all_standard then return 'standard'; end if;
  end if;

  insert into public.usage_log (user_id, bucket, kind, ai_calls, used_at, standard)
  values (p_user, p_bucket, p_kind, p_ai_calls, clock_timestamp(), is_standard);
  return 'ok';
end $$;
revoke all on function public.claim_usage(uuid, text, text, integer, integer, integer, integer, integer, integer, integer) from public, anon, authenticated;
grant execute on function public.claim_usage(uuid, text, text, integer, integer, integer, integer, integer, integer, integer) to service_role;

commit;
