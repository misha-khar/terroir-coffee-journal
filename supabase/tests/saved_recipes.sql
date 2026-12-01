-- Checks for saved_recipes, untasted entries and the catalog view.
-- Local replica only, AFTER migrations. One transaction, rolled back.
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
insert into public.coffee_entries (id, user_id, coffee_name, roaster_name, rating, canonical_slug, buy_again) values
  ('e1111111-0000-0000-0000-000000000001', 'bbbbbbbb-0000-0000-0000-000000000002', 'Cat', 'R', 8, 'r:x|c:y|o:z', 'Yes'),
  ('e1111111-0000-0000-0000-000000000002', 'bbbbbbbb-0000-0000-0000-000000000002', 'Cat', 'R', null, 'r:x|c:y|o:z', null),
  ('e1111111-0000-0000-0000-000000000003', 'cccccccc-0000-0000-0000-000000000003', 'Cat', 'R', 4, 'r:x|c:y|o:z', 'No');
insert into public.saved_recipes (user_id, entry_id, recipe, note) values
  ('bbbbbbbb-0000-0000-0000-000000000002', 'e1111111-0000-0000-0000-000000000001', '{"method":"B saved"}', 'b'),
  ('cccccccc-0000-0000-0000-000000000003', 'e1111111-0000-0000-0000-000000000003', '{"method":"C saved"}', 'c');

select 'untasted row stored: ' || (select coalesce(rating::text, 'null') from public.coffee_entries where id = 'e1111111-0000-0000-0000-000000000002');
select 'B reads saved: '   || pg_temp.as_user('bbbbbbbb-0000-0000-0000-000000000002', $$select string_agg(recipe->>'method', ',') from public.saved_recipes$$);
select 'anon reads saved: '|| pg_temp.as_user(null, $$select string_agg(recipe->>'method', ',') from public.saved_recipes$$);
select 'B inserts saved: ' || pg_temp.as_user('bbbbbbbb-0000-0000-0000-000000000002', $$insert into public.saved_recipes (user_id, entry_id, recipe) values ('bbbbbbbb-0000-0000-0000-000000000002', 'e1111111-0000-0000-0000-000000000001', '{}') returning 'inserted'$$);
select 'B updates saved: ' || pg_temp.as_user('bbbbbbbb-0000-0000-0000-000000000002', $$update public.saved_recipes set note = 'x' returning 'updated'$$);
select 'B deletes saved: ' || pg_temp.as_user('bbbbbbbb-0000-0000-0000-000000000002', $$delete from public.saved_recipes returning 'deleted'$$);
-- deleting the entry removes its saved recipes
delete from public.coffee_entries where id = 'e1111111-0000-0000-0000-000000000001';
select 'saved after entry delete: ' || string_agg(recipe->>'method', ',' order by 1) from public.saved_recipes;
-- catalog as an admin: 2 logs remain for the slug (untasted + C's 4/No); repurchase over tasted only = 0% (was diluted denominator)
update public.profiles set is_admin = true where id = 'bbbbbbbb-0000-0000-0000-000000000002';
insert into public.coffee_entries (user_id, coffee_name, roaster_name, rating, canonical_slug, buy_again) values ('bbbbbbbb-0000-0000-0000-000000000002', 'Cat', 'R', 9, 'r:x|c:y|o:z', 'Yes');
select 'catalog (logs, avg, repurchase): ' || pg_temp.as_user('bbbbbbbb-0000-0000-0000-000000000002', $$select total_logs || ', ' || avg_rating || ', ' || repurchase_rate from public.global_coffee_catalog where canonical_slug = 'r:x|c:y|o:z'$$);
select 'catalog as non-admin: ' || pg_temp.as_user('cccccccc-0000-0000-0000-000000000003', $$select count(*)::text from public.global_coffee_catalog$$);
rollback;
