-- Checks for brews. Local replica only, AFTER migrations. One transaction, rolled back.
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
create or replace function pg_temp.try(stmt text) returns text language plpgsql as $$
declare r text;
begin execute stmt into r; return coalesce(r, '<none>'); exception when others then return 'ERROR ' || sqlerrm; end $$;

\set B '''bbbbbbbb-0000-0000-0000-000000000002'''
\set C '''cccccccc-0000-0000-0000-000000000003'''
insert into public.coffee_entries (id, user_id, coffee_name, roaster_name, rating) values
  ('e1111111-0000-0000-0000-000000000001', :B, 'Pink  Bourbon', 'Onyx', 8),
  ('e1111111-0000-0000-0000-000000000002', :B, 'pink bourbon ', 'ONYX', 7),
  ('e1111111-0000-0000-0000-000000000003', :B, 'unknown', 'Onyx', 7),
  ('e1111111-0000-0000-0000-000000000004', :B, 'unknown', 'Onyx', 7),
  ('e1111111-0000-0000-0000-000000000005', :C, 'Pink Bourbon', 'Onyx', 4);
insert into public.brews (user_id, entry_id, brewed_on, method) values
  (:B, 'e1111111-0000-0000-0000-000000000001', '2026-12-01', 'B1'),
  (:B, 'e1111111-0000-0000-0000-000000000003', '2026-12-01', 'Bunknown'),
  (:C, 'e1111111-0000-0000-0000-000000000005', '2026-12-01', 'C1');

select 'B reads: '    || pg_temp.as_user(:B, $$select string_agg(method, ',' order by method) from public.brews$$);
select 'anon reads: ' || pg_temp.as_user(null, $$select count(*)::text from public.brews$$);
select 'B inserts: '  || pg_temp.as_user(:B, $$insert into public.brews (user_id, entry_id, brewed_on) values ('bbbbbbbb-0000-0000-0000-000000000002', 'e1111111-0000-0000-0000-000000000001', '2026-12-01') returning 'inserted'$$);
select 'B updates: '  || pg_temp.as_user(:B, $$update public.brews set method = 'x' returning 'updated'$$);
select 'B deletes: '  || pg_temp.as_user(:B, $$delete from public.brews returning 'deleted'$$);
select 'B calls trigger fn: ' || pg_temp.as_user(:B, $$select public.keep_brews_of_deleted_entry()::text$$);
-- even the server can't attach a brew to someone else's coffee
select 'server, B brew on C coffee: ' || split_part(pg_temp.try($$insert into public.brews (user_id, entry_id, brewed_on) values ('bbbbbbbb-0000-0000-0000-000000000002', 'e1111111-0000-0000-0000-000000000005', '2026-12-01') returning 'inserted'$$), 'constraint', 2);
select 'server, move B brew to C coffee: ' || split_part(pg_temp.try($$update public.brews set entry_id = 'e1111111-0000-0000-0000-000000000005' where method = 'B1' returning 'moved'$$), 'constraint', 2);
select v || ': ' || (pg_temp.try(format($$update public.brews set %s where method = 'B1' returning 'stored'$$, v)) like 'ERROR%')::text
  from unnest(array['dose_g = 0','dose_g = 501','water_g = -1','temp_c = 101','time_s = 0','tds = 31','extraction = 41','rating = 0.5','rating = 10.5','source = ''x''','taste = repeat(''a'',501)','dose_g = ''NaN''']) v;
-- the owner deletes one entry of a coffee logged twice: brews move to the other
select 'B deletes entry 1: ' || pg_temp.as_user(:B, $$delete from public.coffee_entries where id = 'e1111111-0000-0000-0000-000000000001' returning 'deleted'$$);
select 'B1 now on: ' || right(entry_id::text, 1) from public.brews where method = 'B1';
-- unnamed coffees are never treated as the same coffee
delete from public.coffee_entries where id = 'e1111111-0000-0000-0000-000000000003';
select 'unnamed brews left: ' || count(*) from public.brews where method = 'Bunknown';
delete from public.coffee_entries where id = 'e1111111-0000-0000-0000-000000000002';
select 'B1 after last entry gone: ' || count(*) from public.brews where method = 'B1';
select 'C untouched: ' || count(*) from public.brews where method = 'C1';
-- account deletion with a coffee logged twice, both entries going at once
insert into public.coffee_entries (id, user_id, coffee_name, roaster_name) values
  ('e1111111-0000-0000-0000-000000000006', :C, 'Pink Bourbon', 'Onyx');
select 'C deletes account: ' || pg_temp.as_user(:C, $$select 'ok' || public.delete_user_account()::text$$);
select 'left of C: ' || (select count(*) from public.brews where user_id = :C) || ' brews, ' || (select count(*) from public.coffee_entries where user_id = :C) || ' entries';
-- limit
insert into public.coffee_entries (id, user_id, coffee_name, roaster_name) values ('e1111111-0000-0000-0000-000000000007', :B, 'L', 'L');
alter table public.brews disable trigger brews_limit;
insert into public.brews (user_id, entry_id, brewed_on) select :B, 'e1111111-0000-0000-0000-000000000007', '2026-12-01' from generate_series(1, 5000);
alter table public.brews enable trigger brews_limit;
select 'brew 5001: ' || pg_temp.try($$insert into public.brews (user_id, entry_id, brewed_on) values ('bbbbbbbb-0000-0000-0000-000000000002', 'e1111111-0000-0000-0000-000000000007', '2026-12-01') returning 'inserted'$$);
rollback;
