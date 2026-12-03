-- Checks for profiles.pinned_features. Local replica only, AFTER migrations.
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
update public.profiles set pinned_features = '{brew,stats}' where id = 'bbbbbbbb-0000-0000-0000-000000000002';
select 'B select * own row: ' || pg_temp.as_user('bbbbbbbb-0000-0000-0000-000000000002', $$select count(*)::text from (select * from public.profiles where id = 'bbbbbbbb-0000-0000-0000-000000000002') x$$);
select 'B reads own pins: '   || pg_temp.as_user('bbbbbbbb-0000-0000-0000-000000000002', $$select array_to_string(pinned_features, ',') from public.profiles where id = 'bbbbbbbb-0000-0000-0000-000000000002'$$);
select 'B writes own pins: '  || pg_temp.as_user('bbbbbbbb-0000-0000-0000-000000000002', $$with u as (update public.profiles set pinned_features = '{admin}' where id = 'bbbbbbbb-0000-0000-0000-000000000002' returning 1) select count(*)::text from u$$);
select 'anon reads pins: '    || pg_temp.as_user(null, $$select count(*)::text from public.profiles where pinned_features is not null$$);
\set ON_ERROR_STOP off
savepoint s1; update public.profiles set pinned_features = '{a,b,c,d}' where id = 'bbbbbbbb-0000-0000-0000-000000000002'; rollback to savepoint s1;
savepoint s2; update public.profiles set pinned_features = '{"Bad Id"}' where id = 'bbbbbbbb-0000-0000-0000-000000000002'; rollback to savepoint s2;
\set ON_ERROR_STOP on
update public.profiles set pinned_features = '{}' where id = 'bbbbbbbb-0000-0000-0000-000000000002';
select 'empty list allowed: ' || coalesce(array_to_string(pinned_features, ','), 'null') || ' (cardinality ' || cardinality(pinned_features) || ')' from public.profiles where id = 'bbbbbbbb-0000-0000-0000-000000000002';
update public.profiles set pinned_features = null where id = 'bbbbbbbb-0000-0000-0000-000000000002';
select 'null allowed: ' || (pinned_features is null)::text from public.profiles where id = 'bbbbbbbb-0000-0000-0000-000000000002';
rollback;
