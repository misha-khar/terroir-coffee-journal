-- Access checks for public.brew_recipes. Local replica only, AFTER migrations.
-- One transaction, rolled back.
\set ON_ERROR_STOP on
\pset format unaligned
\pset tuples_only on
begin;
insert into public.brew_recipes (user_id, recipe) values
  ('bbbbbbbb-0000-0000-0000-000000000002', '{"method":"B recipe"}'),
  ('cccccccc-0000-0000-0000-000000000003', '{"method":"C recipe"}');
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
select 'B reads: '      || pg_temp.as_user('bbbbbbbb-0000-0000-0000-000000000002', $$select string_agg(recipe->>'method', ',') from public.brew_recipes$$);
select 'anon reads: '   || pg_temp.as_user(null, $$select string_agg(recipe->>'method', ',') from public.brew_recipes$$);
select 'B inserts: '    || pg_temp.as_user('bbbbbbbb-0000-0000-0000-000000000002', $$insert into public.brew_recipes (user_id, recipe) values ('bbbbbbbb-0000-0000-0000-000000000002', '{}') returning 'inserted'$$);
select 'B updates: '    || pg_temp.as_user('bbbbbbbb-0000-0000-0000-000000000002', $$update public.brew_recipes set recipe = '{}' returning 'updated'$$);
select 'B deletes: '    || pg_temp.as_user('bbbbbbbb-0000-0000-0000-000000000002', $$delete from public.brew_recipes returning 'deleted'$$);
savepoint s; 
\set ON_ERROR_STOP off
insert into public.brew_recipes (user_id, recipe, conditions) values ('bbbbbbbb-0000-0000-0000-000000000002', '{}', repeat('x', 501));
\set ON_ERROR_STOP on
rollback to savepoint s;
select 'after: ' || string_agg(recipe->>'method', ',' order by recipe->>'method') from public.brew_recipes;
rollback;
