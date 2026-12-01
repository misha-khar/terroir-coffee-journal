-- Checks for profiles.brew_equipment. Run against a local replica AFTER
-- migrations (never production). One transaction, rolled back.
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
update public.profiles set brew_equipment = 'C gear' where id = 'cccccccc-0000-0000-0000-000000000003';

select 'B select * own row: ' || pg_temp.as_user('bbbbbbbb-0000-0000-0000-000000000002', $$select count(*)::text from (select * from public.profiles where id = 'bbbbbbbb-0000-0000-0000-000000000002') x$$);
select 'B sets own gear: '    || pg_temp.as_user('bbbbbbbb-0000-0000-0000-000000000002', $$with u as (update public.profiles set brew_equipment = 'K-Ultra' where id = 'bbbbbbbb-0000-0000-0000-000000000002' returning 1) select count(*)::text from u$$);
select 'B reads own gear: '   || pg_temp.as_user('bbbbbbbb-0000-0000-0000-000000000002', $$select brew_equipment from public.profiles where id = 'bbbbbbbb-0000-0000-0000-000000000002'$$);
select 'B sets C gear: '      || pg_temp.as_user('bbbbbbbb-0000-0000-0000-000000000002', $$with u as (update public.profiles set brew_equipment = 'hacked' where id = 'cccccccc-0000-0000-0000-000000000003' returning 1) select count(*)::text from u$$);
select 'B reads C gear: '     || pg_temp.as_user('bbbbbbbb-0000-0000-0000-000000000002', $$select coalesce(string_agg(brew_equipment, ','), '<none>') from public.profiles where id = 'cccccccc-0000-0000-0000-000000000003'$$);
select 'B 2001 chars: '       || pg_temp.as_user('bbbbbbbb-0000-0000-0000-000000000002', $$with u as (update public.profiles set brew_equipment = repeat('x', 2001) where id = 'bbbbbbbb-0000-0000-0000-000000000002' returning 1) select count(*)::text from u$$);
select 'anon reads gear: '    || pg_temp.as_user(null, $$select coalesce(string_agg(brew_equipment, ','), '<none>') from public.profiles$$);
select 'C gear after: '       || brew_equipment from public.profiles where id = 'cccccccc-0000-0000-0000-000000000003';
rollback;
