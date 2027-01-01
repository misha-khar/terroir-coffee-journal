-- Minimal replica of the production schema (as of 2026-10-20) for migration testing.
\set ON_ERROR_STOP on
set client_min_messages = error;

-- Supabase-like roles
-- Production ownership model:
--   db_owner            = the "postgres" role on Supabase (owns public objects, NOT a superuser)
--   supabase_auth_admin = owns auth.users and performs sign-up / sign-in writes
do $$ begin
  if not exists (select 1 from pg_roles where rolname = 'anon') then
    create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
    create role supabase_auth_admin nologin;
    create role db_owner login nosuperuser;
  end if;
end $$;

create schema auth authorization supabase_auth_admin;
create schema extensions;
grant usage on schema public, extensions, auth to anon, authenticated, service_role, db_owner;
grant create on schema public to db_owner;

create table auth.users (
  id uuid primary key,
  email text,
  raw_user_meta_data jsonb default '{}'::jsonb,
  last_sign_in_at timestamptz,
  email_confirmed_at timestamptz
);
alter table auth.users owner to supabase_auth_admin;
-- Supabase grants the postgres role full access to auth.users.
grant all on auth.users to db_owner;
create function auth.uid() returns uuid language sql stable as
$$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
alter function auth.uid() owner to supabase_auth_admin;
grant execute on function auth.uid() to public;

create extension pg_trgm schema public;

-- Everything in public is created by (and owned by) db_owner, as in production.
set role db_owner;

-- Tables -----------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text, screen_name text,
  is_tester boolean default false, is_admin boolean default false,
  is_public_archive boolean default true, global_roaster_search boolean default true,
  experience_level text default 'Beginner', theme text default 'default',
  approved boolean not null default false, waitlist_ignored boolean not null default false,
  created_at timestamptz not null default now(), updated_at timestamptz default now()
);
create table public.coffee_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  roaster_name text not null default 'r', origin_country text not null default 'o',
  coffee_name text, notes text, share_code text unique, canonical_slug text,
  metadata jsonb default '{}', updated_at timestamptz default now(),
  rating numeric check (rating >= 1 and rating <= 10), buy_again text, flavor_notes jsonb default '[]'::jsonb,
  entry_type text, brew_method text, brewing_type text, cafe_name text, logged_at date, map_data jsonb, created_at timestamptz default now(),
  constraint fk_coffee_entries_profile foreign key (user_id) references public.profiles(id) on delete cascade
);
create index idx_coffee_entries_user_id on public.coffee_entries(user_id);
create index idx_coffee_entries_share_code on public.coffee_entries(share_code);
create table public.ai_insights (
  user_id uuid not null references auth.users(id) on delete cascade,
  request_type text not null default 'palate-analysis', content text not null,
  primary key (user_id, request_type)
);
create table public.brewing_comparisons (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  coffee_a_id uuid references public.coffee_entries(id) on delete set null,
  coffee_b_id uuid references public.coffee_entries(id) on delete set null,
  comparison_data jsonb not null default '{}'
);
create table public.flavor_training_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  coffee_id uuid references public.coffee_entries(id) on delete set null,
  flavors text[] not null default '{}'
);
create table public.image_extract_log (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);
create table public.normalization_logs (
  id uuid primary key default gen_random_uuid(),
  entry_id uuid references public.coffee_entries(id) on delete set null,
  original_name text not null, normalized_name text not null, was_changed boolean not null
);
create table public.roasters (
  id uuid primary key default gen_random_uuid(), name text not null unique
);
create table public.train_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  coffee_a_id uuid references public.coffee_entries(id) on delete set null,
  coffee_b_id uuid references public.coffee_entries(id) on delete set null
);
create table public.prompts (id uuid primary key default gen_random_uuid(), slug text unique, content text);

-- Columns production also has (checked 2026-12-30).
alter table public.ai_insights add column generated_at timestamptz default now(), add column experience_level text;
alter table public.brewing_comparisons add column created_at timestamptz default now(), add column updated_at timestamptz default now();
alter table public.flavor_training_sessions add column brew_notes text, add column created_at timestamptz default now();
alter table public.normalization_logs add column created_at timestamptz default timezone('utc', now());
alter table public.roasters add column created_at timestamptz default now(), add column is_verified boolean default false;
alter table public.train_sessions add column entry_mode text, add column multi_type text, add column scoring_mode text,
  add column session_data jsonb default '{}', add column created_at timestamptz default now();

grant all on all tables in schema public to anon, authenticated, service_role;

do $$ declare t text; begin
  foreach t in array array['profiles','coffee_entries','ai_insights','brewing_comparisons','flavor_training_sessions','image_extract_log','normalization_logs','roasters','train_sessions','prompts'] loop
    execute format('alter table public.%I enable row level security', t);
  end loop;
end $$;

-- Functions (production definitions) -----------------------------------------
CREATE OR REPLACE FUNCTION public.check_is_admin() RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $f$
BEGIN RETURN (SELECT is_admin FROM public.profiles WHERE id = auth.uid()); END; $f$;

CREATE OR REPLACE FUNCTION public.check_roaster_similarity(input_name text, threshold double precision DEFAULT 0.6) RETURNS boolean LANGUAGE plpgsql AS $f$
BEGIN RETURN EXISTS (SELECT 1 FROM roasters WHERE similarity(name, input_name) > threshold); END; $f$;

CREATE OR REPLACE FUNCTION public.delete_user_account() RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $f$
BEGIN DELETE FROM auth.users WHERE id = auth.uid(); END; $f$;

CREATE OR REPLACE FUNCTION public.get_global_suggestions(search_term text, target_column text) RETURNS TABLE(suggestion text) LANGUAGE plpgsql SECURITY DEFINER AS $f$
BEGIN
  RETURN QUERY EXECUTE format('SELECT DISTINCT %I FROM coffee_entries WHERE %I ILIKE $1 ORDER BY %I ASC LIMIT 10', target_column, target_column, target_column)
  USING '%' || search_term || '%';
END; $f$;

CREATE OR REPLACE FUNCTION public.handle_new_user() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER AS $f$
BEGIN
  INSERT INTO public.profiles (id, email, screen_name, is_tester, is_admin)
  VALUES (NEW.id, NEW.email, NEW.raw_user_meta_data->>'screen_name',
    (NEW.raw_user_meta_data->>'is_tester')::boolean, (NEW.raw_user_meta_data->>'is_admin')::boolean);
  RETURN NEW;
END; $f$;

CREATE OR REPLACE FUNCTION public.handle_user_sync() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER AS $f$
BEGIN
  INSERT INTO public.profiles (id, email, screen_name, is_tester, is_admin)
  VALUES (NEW.id, NEW.email, NEW.raw_user_meta_data->>'screen_name',
    COALESCE((NEW.raw_user_meta_data->>'is_tester')::boolean, false),
    COALESCE((NEW.raw_user_meta_data->>'is_admin')::boolean, false))
  ON CONFLICT (id) DO UPDATE SET email = EXCLUDED.email, screen_name = EXCLUDED.screen_name,
    is_tester = EXCLUDED.is_tester, is_admin = EXCLUDED.is_admin;
  RETURN NEW;
END; $f$;

CREATE OR REPLACE FUNCTION public.rls_auto_enable() RETURNS event_trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'pg_catalog' AS $f$
DECLARE cmd record;
BEGIN
  FOR cmd IN SELECT * FROM pg_event_trigger_ddl_commands() WHERE command_tag IN ('CREATE TABLE','CREATE TABLE AS','SELECT INTO') AND object_type IN ('table','partitioned table') LOOP
    IF cmd.schema_name = 'public' THEN EXECUTE format('alter table if exists %s enable row level security', cmd.object_identity); END IF;
  END LOOP;
END; $f$;

CREATE OR REPLACE FUNCTION public.search_global_roasters(search_term text) RETURNS TABLE(roaster_name text) LANGUAGE plpgsql SECURITY DEFINER AS $f$
BEGIN
  RETURN QUERY SELECT DISTINCT coffee_entries.roaster_name FROM coffee_entries
  WHERE coffee_entries.roaster_name ILIKE '%' || search_term || '%' ORDER BY coffee_entries.roaster_name ASC LIMIT 10;
END; $f$;

CREATE OR REPLACE FUNCTION public.slugify(text) RETURNS text LANGUAGE plpgsql AS $f$
BEGIN RETURN LOWER(TRIM(REGEXP_REPLACE(REGEXP_REPLACE($1, '[^a-zA-Z0-9]+', '-', 'g'), '^-+|-+$', '', 'g'))); END; $f$;

CREATE OR REPLACE FUNCTION public.update_updated_at_column() RETURNS trigger LANGUAGE plpgsql AS $f$
BEGIN NEW.updated_at = now(); RETURN NEW; END; $f$;

create view public.global_coffee_catalog with (security_invoker = on) as
 SELECT canonical_slug,
    split_part(split_part(canonical_slug, '|'::text, 1), 'r:'::text, 2) AS roaster,
    split_part(split_part(canonical_slug, '|'::text, 2), 'c:'::text, 2) AS coffee_name,
    split_part(split_part(canonical_slug, '|'::text, 3), 'o:'::text, 2) AS origin,
    count(id) AS total_logs,
    round(avg(rating), 2) AS avg_rating,
    round((count(id) FILTER (WHERE buy_again = ANY (ARRAY['Yes'::text, 'Maybe'::text]))::double precision / NULLIF(count(id), 0)::double precision * 100::double precision)::numeric, 1) AS repurchase_rate,
    ( SELECT array_agg(DISTINCT note.value) AS array_agg
           FROM coffee_entries sub_ce,
            LATERAL jsonb_array_elements_text(sub_ce.flavor_notes) note(value)
          WHERE sub_ce.canonical_slug = ce.canonical_slug) AS community_flavor_palette
   FROM coffee_entries ce
  WHERE (EXISTS ( SELECT 1
           FROM profiles
          WHERE profiles.id = auth.uid() AND profiles.is_admin = true))
  GROUP BY canonical_slug;
grant all on public.global_coffee_catalog to anon, authenticated, service_role;

grant execute on all functions in schema public to public, anon, authenticated, service_role;
reset role;

create trigger on_auth_user_created after insert on auth.users for each row execute function handle_new_user();
create trigger on_auth_user_sync after insert or update on auth.users for each row execute function handle_user_sync();
create trigger set_updated_at before update on public.profiles for each row execute function update_updated_at_column();
create trigger set_updated_at_coffee before update on public.coffee_entries for each row execute function update_updated_at_column();
create event trigger ensure_rls on ddl_command_end when tag in ('CREATE TABLE','CREATE TABLE AS','SELECT INTO') execute function public.rls_auto_enable();

-- Policies (production definitions) ------------------------------------------
create policy "Users can manage own insight" on public.ai_insights for all to public using (auth.uid() = user_id);
create policy "Users can manage their own insights" on public.ai_insights for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "Users can upsert own insight" on public.ai_insights for all to public using (auth.uid() = user_id);
create policy "Users can view own insight" on public.ai_insights for select to public using (auth.uid() = user_id);
create policy "Users can manage their own comparisons" on public.brewing_comparisons for all to public using (auth.uid() = user_id);
create policy "Admins can manage all entries" on public.coffee_entries for all to public using (check_is_admin());
create policy "Individuals can access their own entries" on public.coffee_entries for all to public using (auth.uid() = user_id);
create policy "Users can only delete their own coffee logs" on public.coffee_entries for delete to public using (auth.uid() = user_id);
create policy "Users can only create logs for themselves" on public.coffee_entries for insert to public with check (auth.uid() = user_id);
create policy "Secure Code Discovery" on public.coffee_entries for select to authenticated using ((auth.uid() = user_id) OR ((share_code IS NOT NULL) AND (EXISTS (SELECT 1 FROM profiles WHERE ((profiles.id = coffee_entries.user_id) AND (profiles.is_public_archive = true))))));
create policy "Sovereignty-Safe Share Code Access" on public.coffee_entries for select to authenticated using ((auth.uid() = user_id) OR ((share_code IS NOT NULL) AND (EXISTS (SELECT 1 FROM profiles WHERE ((profiles.id = coffee_entries.user_id) AND (profiles.is_public_archive = true))))));
create policy "Users can only see their own coffee logs" on public.coffee_entries for select to authenticated using (auth.uid() = user_id);
create policy "Users can view their own entries" on public.coffee_entries for select to authenticated using (auth.uid() = user_id);
create policy "Users can only edit their own coffee logs" on public.coffee_entries for update to public using (auth.uid() = user_id);
create policy flavor_training_sessions_delete on public.flavor_training_sessions for delete to public using (auth.uid() = user_id);
create policy flavor_training_sessions_insert on public.flavor_training_sessions for insert to public with check (auth.uid() = user_id);
create policy flavor_training_sessions_select on public.flavor_training_sessions for select to public using (auth.uid() = user_id);
create policy "Users can insert own extract logs" on public.image_extract_log for insert to public with check (auth.uid() = user_id);
create policy "Users can read own extract logs" on public.image_extract_log for select to public using (auth.uid() = user_id);
create policy "Admins can manage logs" on public.normalization_logs for all to public using (check_is_admin());
create policy "Users can log normalization for own entries" on public.normalization_logs for insert to authenticated with check (EXISTS (SELECT 1 FROM coffee_entries ce WHERE ((ce.id = normalization_logs.entry_id) AND (ce.user_id = auth.uid()))));
create policy "Users can insert own profile" on public.profiles for insert to public with check (auth.uid() = id);
create policy "Admins can view all profiles" on public.profiles for select to public using (check_is_admin());
create policy "Public archive profiles are viewable" on public.profiles for select to authenticated using (is_public_archive = true);
create policy "Users can view own profile" on public.profiles for select to public using (auth.uid() = id);
create policy "Users can update own profile" on public.profiles for update to public using (auth.uid() = id) with check (auth.uid() = id);
create policy "Allow authenticated read" on public.prompts for select to authenticated using (true);
create policy "Admins can delete roasters" on public.roasters for delete to public using (auth.uid() IN (SELECT profiles.id FROM profiles WHERE (profiles.is_admin = true)));
create policy "Allow authenticated inserts" on public.roasters for insert to authenticated with check (true);
create policy "Public roasters are viewable by everyone" on public.roasters for select to public using (true);
create policy "Users can insert own train sessions" on public.train_sessions for insert to public with check (auth.uid() = user_id);
create policy "Users can read own train sessions" on public.train_sessions for select to public using (auth.uid() = user_id);

-- Seed data --------------------------------------------------------------------
-- A = admin (via metadata), B = public archive user, C = private archive, tester granted in admin panel
set role supabase_auth_admin;
insert into auth.users (id, email, raw_user_meta_data) values
 ('aaaaaaaa-0000-0000-0000-000000000001', 'a@x.test', '{"is_admin": true, "screen_name": "Admin"}'),
 ('bbbbbbbb-0000-0000-0000-000000000002', 'b@x.test', '{}'),
 ('cccccccc-0000-0000-0000-000000000003', 'c@x.test', '{}');
reset role;
set role db_owner;
update public.profiles set approved = true;
update public.profiles set screen_name = 'Bee' where id = 'bbbbbbbb-0000-0000-0000-000000000002';
update public.profiles set is_public_archive = false, is_tester = true where id = 'cccccccc-0000-0000-0000-000000000003';

insert into public.coffee_entries (id, user_id, coffee_name, notes, share_code) values
 ('e0000000-0000-0000-0000-00000000000a', 'aaaaaaaa-0000-0000-0000-000000000001', 'A1', 'a private note', 'SHAREA'),
 ('e0000000-0000-0000-0000-00000000000b', 'bbbbbbbb-0000-0000-0000-000000000002', 'B1', 'b private note', 'SHAREB'),
 ('e0000000-0000-0000-0000-00000000000c', 'bbbbbbbb-0000-0000-0000-000000000002', 'B2', 'b no share', null),
 ('e0000000-0000-0000-0000-00000000000d', 'cccccccc-0000-0000-0000-000000000003', 'C1', 'c private note', 'SHAREC');
insert into public.ai_insights values ('bbbbbbbb-0000-0000-0000-000000000002', 'palate-analysis', 'b insight'), ('cccccccc-0000-0000-0000-000000000003', 'palate-analysis', 'c insight');
insert into public.brewing_comparisons (user_id, coffee_a_id) values ('bbbbbbbb-0000-0000-0000-000000000002', 'e0000000-0000-0000-0000-00000000000b'), ('cccccccc-0000-0000-0000-000000000003', 'e0000000-0000-0000-0000-00000000000d');
insert into public.flavor_training_sessions (user_id) values ('bbbbbbbb-0000-0000-0000-000000000002'), ('cccccccc-0000-0000-0000-000000000003');
insert into public.image_extract_log (user_id) values ('bbbbbbbb-0000-0000-0000-000000000002'), ('cccccccc-0000-0000-0000-000000000003');
insert into public.train_sessions (user_id) values ('bbbbbbbb-0000-0000-0000-000000000002'), ('cccccccc-0000-0000-0000-000000000003');
insert into public.normalization_logs (entry_id, original_name, normalized_name, was_changed) values ('e0000000-0000-0000-0000-00000000000b', 'x', 'X', true);
insert into public.roasters (name) values ('Onyx'), ('Sey');
insert into public.prompts (slug, content) values ('general-instructions', 'p');
update public.coffee_entries set canonical_slug = 'r:onyx|c:' || lower(coffee_name) || '|o:x', rating = 8, flavor_notes = '["cherry"]';
-- Metadata with a key the share lookup must not expose.
update public.coffee_entries set metadata = '{"process":"Washed","variety":"Gesha","elevation":"1900","private_field":"do-not-share"}' where id = 'e0000000-0000-0000-0000-00000000000b';
reset role;
