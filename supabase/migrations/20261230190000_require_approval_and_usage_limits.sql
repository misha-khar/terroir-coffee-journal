-- Status: APPLIED to production 2026-12-30. Step 1 of 2: applied before deploying
-- the matching app code. Works with the previous app version too.
--
-- 1. Accounts waiting for approval can no longer write through the data API.
--    The app already blocks them; until now the database didn't.
-- 2. Upper size limits on what users can store (far above any real value).
-- 3. One place that counts AI calls and support messages, with limits per
--    person and a daily limit for everyone together.
--
-- To undo: drop the "..._approved_only" policies and "..._size" constraints,
-- then (after rolling the app back) drop function public.claim_usage and
-- table public.usage_log.

begin;

-- ------------------------------------------------------------- 1. approval
-- Runs as the caller, who can always read their own profile.
create or replace function public.is_approved()
returns boolean language sql stable set search_path = '' as $$
  select exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.approved)
$$;
revoke all on function public.is_approved() from public, anon;
grant execute on function public.is_approved() to authenticated, service_role;

-- Restrictive policies are ANDed with the existing ones, so they only ever
-- take access away. Reading and deleting your own rows still works.
do $$
declare t text;
begin
  foreach t in array array['coffee_entries', 'ai_insights', 'brewing_comparisons', 'flavor_training_sessions',
                           'train_sessions', 'image_extract_log', 'normalization_logs', 'roasters'] loop
    execute format('drop policy if exists %I on public.%I', t || '_insert_approved_only', t);
    execute format('create policy %I on public.%I as restrictive for insert to authenticated
                      with check ((select public.is_approved()))', t || '_insert_approved_only', t);
  end loop;
  foreach t in array array['coffee_entries', 'ai_insights', 'brewing_comparisons'] loop
    execute format('drop policy if exists %I on public.%I', t || '_update_approved_only', t);
    execute format('create policy %I on public.%I as restrictive for update to authenticated
                      using ((select public.is_approved())) with check ((select public.is_approved()))',
                   t || '_update_approved_only', t);
  end loop;
end $$;

-- The AI instructions are only needed by accounts that can use the app.
drop policy if exists prompts_select_approved_only on public.prompts;
create policy prompts_select_approved_only on public.prompts as restrictive
  for select to authenticated using ((select public.is_approved()));

-- ---------------------------------------------------------------- 2. sizes
-- Keep in step with lib/coffee-limits.ts, which gives the friendly message.
alter table public.coffee_entries
  drop constraint if exists coffee_entries_text_size,
  drop constraint if exists coffee_entries_json_size,
  add constraint coffee_entries_text_size check (
    char_length(coalesce(coffee_name, '')) <= 200
    and char_length(coalesce(roaster_name, '')) <= 200
    and char_length(coalesce(cafe_name, '')) <= 200
    and char_length(coalesce(origin_country, '')) <= 1000
    and char_length(coalesce(brewing_type, '')) <= 100
    and char_length(coalesce(brew_method, '')) <= 100
    and char_length(coalesce(notes, '')) <= 10000
    and char_length(coalesce(canonical_slug, '')) <= 5000
    and char_length(coalesce(share_code, '')) <= 20),
  add constraint coffee_entries_json_size check (
    octet_length(coalesce(flavor_notes::text, '')) <= 20000
    and octet_length(coalesce(metadata::text, '')) <= 20000
    and octet_length(coalesce(map_data::text, '')) <= 20000);

alter table public.roasters
  drop constraint if exists roasters_name_size,
  add constraint roasters_name_size check (char_length(name) <= 200);

alter table public.normalization_logs
  drop constraint if exists normalization_logs_name_size,
  add constraint normalization_logs_name_size check (
    char_length(coalesce(original_name, '')) <= 200 and char_length(coalesce(normalized_name, '')) <= 200);

alter table public.ai_insights
  drop constraint if exists ai_insights_size,
  add constraint ai_insights_size check (
    char_length(coalesce(content, '')) <= 100000 and char_length(coalesce(request_type, '')) <= 100
    and char_length(coalesce(experience_level, '')) <= 100);

alter table public.brewing_comparisons
  drop constraint if exists brewing_comparisons_size,
  add constraint brewing_comparisons_size check (octet_length(coalesce(comparison_data::text, '')) <= 100000);

alter table public.train_sessions
  drop constraint if exists train_sessions_size,
  add constraint train_sessions_size check (
    octet_length(coalesce(session_data::text, '')) <= 100000 and char_length(coalesce(entry_mode, '')) <= 100
    and char_length(coalesce(multi_type, '')) <= 100 and char_length(coalesce(scoring_mode, '')) <= 100);

alter table public.flavor_training_sessions
  drop constraint if exists flavor_training_sessions_size,
  add constraint flavor_training_sessions_size check (
    char_length(coalesce(brew_notes, '')) <= 10000 and pg_column_size(flavors) <= 100000);

-- --------------------------------------------------------- 3. usage limits
create table if not exists public.usage_log (
  id       bigint generated always as identity primary key,
  -- Kept (without the person) if the account is deleted, so the shared daily
  -- total can't be reset that way.
  user_id  uuid references public.profiles(id) on delete set null,
  bucket   text not null,                          -- which limit it counts towards
  kind     text not null,                          -- which feature, for reading later
  ai_calls integer not null check (ai_calls >= 0), -- most AI calls this attempt can make
  used_at  timestamptz not null default now()
);
create index if not exists usage_log_user_idx on public.usage_log (user_id, bucket, used_at desc);
create index if not exists usage_log_used_at_idx on public.usage_log (used_at);
alter table public.usage_log enable row level security;
revoke all on public.usage_log from anon, authenticated;
comment on table public.usage_log is 'Attempts at limited features (AI, support messages). Server only, via claim_usage().';

-- Checks every limit and records the attempt in one step, so requests sent at
-- the same moment can't all slip under a limit. Returns 'ok', or which limit
-- was reached (nothing is recorded then).
create or replace function public.claim_usage(
  p_user uuid, p_bucket text, p_kind text, p_ai_calls integer,
  p_per_minute integer, p_per_hour integer, p_ai_calls_per_day integer, p_ai_calls_per_day_everyone integer
) returns text language plpgsql set search_path = '' as $$
declare m bigint; h bigint; d bigint; everyone bigint;
begin
  -- One at a time. Each check takes milliseconds and use is light.
  perform pg_advisory_xact_lock(hashtextextended('usage_log', 0));
  delete from public.usage_log where used_at < now() - interval '90 days';

  select count(*) filter (where used_at > now() - interval '1 minute'),
         count(*) filter (where used_at > now() - interval '1 hour'),
         coalesce(sum(ai_calls), 0)
    into m, h, d
    from public.usage_log
   where user_id = p_user and bucket = p_bucket and used_at > now() - interval '1 day';
  if m >= p_per_minute then return 'minute'; end if;
  if h >= p_per_hour then return 'hour'; end if;
  if p_ai_calls > 0 then
    if d + p_ai_calls > p_ai_calls_per_day then return 'day'; end if;
    select coalesce(sum(ai_calls), 0) into everyone from public.usage_log where used_at > now() - interval '1 day';
    if everyone + p_ai_calls > p_ai_calls_per_day_everyone then return 'everyone'; end if;
  end if;

  insert into public.usage_log (user_id, bucket, kind, ai_calls, used_at)
  values (p_user, p_bucket, p_kind, p_ai_calls, clock_timestamp());
  return 'ok';
end $$;
revoke all on function public.claim_usage(uuid, text, text, integer, integer, integer, integer, integer) from public, anon, authenticated;
grant execute on function public.claim_usage(uuid, text, text, integer, integer, integer, integer, integer) to service_role;
grant select, insert, delete on public.usage_log to service_role;

commit;
