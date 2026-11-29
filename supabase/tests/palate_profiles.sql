-- Access checks for public.palate_profiles. Run against a local replica AFTER
-- migrations (not production). Everything runs in one transaction, rolled back.
\set ON_ERROR_STOP on
\pset format unaligned
\pset tuples_only on
begin;
insert into public.palate_profiles (user_id, summary, fingerprint)
values ('bbbbbbbb-0000-0000-0000-000000000002', 'B summary', 'fb'),
       ('cccccccc-0000-0000-0000-000000000003', 'C summary', 'fc');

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

select 'B reads: '        || pg_temp.as_user('bbbbbbbb-0000-0000-0000-000000000002', $$select string_agg(summary, ',') from public.palate_profiles$$);
select 'C reads: '        || pg_temp.as_user('cccccccc-0000-0000-0000-000000000003', $$select string_agg(summary, ',') from public.palate_profiles$$);
select 'anon reads: '     || pg_temp.as_user(null, $$select string_agg(summary, ',') from public.palate_profiles$$);
select 'B inserts: '      || pg_temp.as_user('bbbbbbbb-0000-0000-0000-000000000002', $$insert into public.palate_profiles (user_id, summary, fingerprint) values ('bbbbbbbb-0000-0000-0000-000000000002','x','x') returning 'inserted'$$);
select 'B updates own: '  || pg_temp.as_user('bbbbbbbb-0000-0000-0000-000000000002', $$update public.palate_profiles set summary='hacked' where user_id='bbbbbbbb-0000-0000-0000-000000000002' returning 'updated'$$);
select 'B deletes own: '  || pg_temp.as_user('bbbbbbbb-0000-0000-0000-000000000002', $$delete from public.palate_profiles where user_id='bbbbbbbb-0000-0000-0000-000000000002' returning 'deleted'$$);
select 'after: '          || string_agg(summary, ',' order by summary) from public.palate_profiles;
rollback;
