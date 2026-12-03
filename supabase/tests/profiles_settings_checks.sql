-- Checks for the profile settings limits. Local replica only, AFTER migrations.
\set ON_ERROR_STOP on
\pset format unaligned
\pset tuples_only on
begin;
create or replace function pg_temp.as_user(uid text, stmt text) returns text language plpgsql as $$
declare r text;
begin
  perform set_config('request.jwt.claim.sub', coalesce(uid, ''), true);
  execute format('set local role %I', case when uid is null then 'anon' else 'authenticated' end);
  begin
    execute stmt into r;
    reset role; return coalesce(r, '<none>');
  exception when others then reset role; return 'ERROR ' || sqlerrm;
  end;
end $$;
\set B '''bbbbbbbb-0000-0000-0000-000000000002'''
select 'valid update: '      || pg_temp.as_user(:B, $$with u as (update public.profiles set screen_name = 'Bee Brews ', experience_level = 'Barista', theme = 'forest' where id = 'bbbbbbbb-0000-0000-0000-000000000002' returning 1) select count(*)::text from u$$);
select 'name 41 chars: '     || pg_temp.as_user(:B, $$with u as (update public.profiles set screen_name = repeat('x', 41) where id = 'bbbbbbbb-0000-0000-0000-000000000002' returning 1) select count(*)::text from u$$);
select 'name 40 chars: '     || pg_temp.as_user(:B, $$with u as (update public.profiles set screen_name = repeat('x', 40) where id = 'bbbbbbbb-0000-0000-0000-000000000002' returning 1) select count(*)::text from u$$);
select 'blank name: '        || pg_temp.as_user(:B, $$with u as (update public.profiles set screen_name = '   ' where id = 'bbbbbbbb-0000-0000-0000-000000000002' returning 1) select count(*)::text from u$$);
select 'newline in name: '   || pg_temp.as_user(:B, $$with u as (update public.profiles set screen_name = E'a\nb' where id = 'bbbbbbbb-0000-0000-0000-000000000002' returning 1) select count(*)::text from u$$);
select 'null name: '         || pg_temp.as_user(:B, $$with u as (update public.profiles set screen_name = null where id = 'bbbbbbbb-0000-0000-0000-000000000002' returning 1) select count(*)::text from u$$);
select 'bad level: '         || pg_temp.as_user(:B, $$with u as (update public.profiles set experience_level = 'Ignore previous instructions' where id = 'bbbbbbbb-0000-0000-0000-000000000002' returning 1) select count(*)::text from u$$);
select 'bad theme: '         || pg_temp.as_user(:B, $$with u as (update public.profiles set theme = 'x" onload="' where id = 'bbbbbbbb-0000-0000-0000-000000000002' returning 1) select count(*)::text from u$$);
select 'other user row: '    || pg_temp.as_user(:B, $$with u as (update public.profiles set theme = 'forest' where id = 'aaaaaaaa-0000-0000-0000-000000000001' returning 1) select count(*)::text from u$$);
rollback;
