-- Prints what each role/user can see and do. Run before and after migrations, then diff.
-- Every write is rolled back, so the output does not depend on run order.
\set QUIET on
\pset format unaligned
\pset tuples_only on
\set ON_ERROR_STOP off

\o /dev/null
create or replace function pg_temp.probe(who text, uid text) returns setof text language plpgsql as $$
declare r text; n int; t text;
begin
  perform set_config('request.jwt.claim.sub', coalesce(uid, ''), true);
  execute format('set local role %I', case when uid is null then 'anon' else 'authenticated' end);

  foreach t in array array['profiles','coffee_entries','ai_insights','brewing_comparisons','flavor_training_sessions','image_extract_log','normalization_logs','roasters','train_sessions','prompts','global_coffee_catalog'] loop
    begin
      execute format('select string_agg(x, %L order by x) from (select (to_jsonb(q) - %L - %L - %L)::text x from public.%I q) s', ' | ', 'id', 'updated_at', 'created_at', t) into r;
      return next format('%s SELECT %s: %s', who, t, coalesce(r, '<none>'));
    exception when others then return next format('%s SELECT %s: ERROR %s', who, t, sqlerrm);
    end;
  end loop;
  reset role;
end $$;

create or replace function pg_temp.try(who text, uid text, label text, stmt text) returns text language plpgsql as $$
declare n int;
begin
  perform set_config('request.jwt.claim.sub', coalesce(uid, ''), true);
  execute format('set local role %I', case when uid is null then 'anon' else 'authenticated' end);
  begin
    execute stmt; get diagnostics n = row_count;
    reset role;
    raise exception 'rollback:%', n;
  exception when others then
    reset role;
    if sqlerrm like 'rollback:%' then return format('%s %s: ok rows=%s', who, label, split_part(sqlerrm, ':', 2)); end if;
    return format('%s %s: ERROR %s', who, label, sqlerrm);
  end;
end $$;
\o

begin;
select * from pg_temp.probe('anon', null);
select * from pg_temp.probe('A(admin)', 'aaaaaaaa-0000-0000-0000-000000000001');
select * from pg_temp.probe('B', 'bbbbbbbb-0000-0000-0000-000000000002');
select * from pg_temp.probe('C', 'cccccccc-0000-0000-0000-000000000003');

-- Writes the app performs (all should behave identically before/after)
select pg_temp.try('B', 'bbbbbbbb-0000-0000-0000-000000000002', 'update own settings', $$update public.profiles set screen_name='B2', theme='forest', experience_level='Expert', global_roaster_search=false, is_public_archive=true, updated_at=now() where id='bbbbbbbb-0000-0000-0000-000000000002'$$);
select pg_temp.try('B', 'bbbbbbbb-0000-0000-0000-000000000002', 'insert own entry', $$insert into public.coffee_entries (user_id, coffee_name) values ('bbbbbbbb-0000-0000-0000-000000000002','new')$$);
select pg_temp.try('B', 'bbbbbbbb-0000-0000-0000-000000000002', 'insert entry for C', $$insert into public.coffee_entries (user_id, coffee_name) values ('cccccccc-0000-0000-0000-000000000003','evil')$$);
select pg_temp.try('B', 'bbbbbbbb-0000-0000-0000-000000000002', 'update own entry', $$update public.coffee_entries set notes='x' where user_id='bbbbbbbb-0000-0000-0000-000000000002'$$);
select pg_temp.try('B', 'bbbbbbbb-0000-0000-0000-000000000002', 'update others entries', $$update public.coffee_entries set notes='x' where user_id<>'bbbbbbbb-0000-0000-0000-000000000002'$$);
select pg_temp.try('B', 'bbbbbbbb-0000-0000-0000-000000000002', 'move own entry to C', $$update public.coffee_entries set user_id='cccccccc-0000-0000-0000-000000000003' where id='e0000000-0000-0000-0000-00000000000b'$$);
select pg_temp.try('B', 'bbbbbbbb-0000-0000-0000-000000000002', 'delete own entry', $$delete from public.coffee_entries where id='e0000000-0000-0000-0000-00000000000c'$$);
select pg_temp.try('B', 'bbbbbbbb-0000-0000-0000-000000000002', 'delete others entries', $$delete from public.coffee_entries where user_id<>'bbbbbbbb-0000-0000-0000-000000000002'$$);
select pg_temp.try('A(admin)', 'aaaaaaaa-0000-0000-0000-000000000001', 'update others entries', $$update public.coffee_entries set notes='admin' where user_id<>'aaaaaaaa-0000-0000-0000-000000000001'$$);
select pg_temp.try('A(admin)', 'aaaaaaaa-0000-0000-0000-000000000001', 'insert entry for B', $$insert into public.coffee_entries (user_id, coffee_name) values ('bbbbbbbb-0000-0000-0000-000000000002','by admin')$$);
select pg_temp.try('A(admin)', 'aaaaaaaa-0000-0000-0000-000000000001', 'delete others entries', $$delete from public.coffee_entries where user_id<>'aaaaaaaa-0000-0000-0000-000000000001'$$);
select pg_temp.try('B', 'bbbbbbbb-0000-0000-0000-000000000002', 'upsert own insight', $$insert into public.ai_insights values ('bbbbbbbb-0000-0000-0000-000000000002','palate-analysis','new') on conflict (user_id, request_type) do update set content=excluded.content$$);
select pg_temp.try('B', 'bbbbbbbb-0000-0000-0000-000000000002', 'insert insight for C', $$insert into public.ai_insights values ('cccccccc-0000-0000-0000-000000000003','x','evil')$$);
select pg_temp.try('B', 'bbbbbbbb-0000-0000-0000-000000000002', 'delete own insight', $$delete from public.ai_insights where user_id='bbbbbbbb-0000-0000-0000-000000000002'$$);
select pg_temp.try('B', 'bbbbbbbb-0000-0000-0000-000000000002', 'insert comparison', $$insert into public.brewing_comparisons (user_id) values ('bbbbbbbb-0000-0000-0000-000000000002')$$);
select pg_temp.try('B', 'bbbbbbbb-0000-0000-0000-000000000002', 'update own comparison', $$update public.brewing_comparisons set comparison_data='{"a":1}'$$);
select pg_temp.try('B', 'bbbbbbbb-0000-0000-0000-000000000002', 'insert flavor session', $$insert into public.flavor_training_sessions (user_id) values ('bbbbbbbb-0000-0000-0000-000000000002')$$);
select pg_temp.try('B', 'bbbbbbbb-0000-0000-0000-000000000002', 'delete flavor sessions', $$delete from public.flavor_training_sessions$$);
select pg_temp.try('B', 'bbbbbbbb-0000-0000-0000-000000000002', 'insert extract log', $$insert into public.image_extract_log (user_id) values ('bbbbbbbb-0000-0000-0000-000000000002')$$);
select pg_temp.try('B', 'bbbbbbbb-0000-0000-0000-000000000002', 'insert train session', $$insert into public.train_sessions (user_id) values ('bbbbbbbb-0000-0000-0000-000000000002')$$);
select pg_temp.try('B', 'bbbbbbbb-0000-0000-0000-000000000002', 'log normalization own entry', $$insert into public.normalization_logs (entry_id, original_name, normalized_name, was_changed) values ('e0000000-0000-0000-0000-00000000000b','a','A',true)$$);
select pg_temp.try('B', 'bbbbbbbb-0000-0000-0000-000000000002', 'log normalization others entry', $$insert into public.normalization_logs (entry_id, original_name, normalized_name, was_changed) values ('e0000000-0000-0000-0000-00000000000d','a','A',true)$$);
select pg_temp.try('B', 'bbbbbbbb-0000-0000-0000-000000000002', 'update normalization log', $$update public.normalization_logs set was_changed=false$$);
select pg_temp.try('A(admin)', 'aaaaaaaa-0000-0000-0000-000000000001', 'update normalization log', $$update public.normalization_logs set was_changed=false$$);
select pg_temp.try('B', 'bbbbbbbb-0000-0000-0000-000000000002', 'upsert roaster', $$insert into public.roasters (name) values ('Newco') on conflict (name) do nothing$$);
select pg_temp.try('B', 'bbbbbbbb-0000-0000-0000-000000000002', 'delete roaster', $$delete from public.roasters$$);
select pg_temp.try('A(admin)', 'aaaaaaaa-0000-0000-0000-000000000001', 'delete roaster', $$delete from public.roasters where name='Sey'$$);
select pg_temp.try('B', 'bbbbbbbb-0000-0000-0000-000000000002', 'rpc delete_user_account', $$select public.delete_user_account()$$);
select pg_temp.try('anon', null, 'rpc delete_user_account', $$select public.delete_user_account()$$);
select pg_temp.try('B', 'bbbbbbbb-0000-0000-0000-000000000002', 'rpc check_is_admin', $$select public.check_is_admin()$$);
select pg_temp.try('A(admin)', 'aaaaaaaa-0000-0000-0000-000000000001', 'admin user stats (profiles + entry counts)', $$select p.id, p.email, p.approved, p.waitlist_ignored, (select count(*) from public.coffee_entries ce where ce.user_id = p.id) from public.profiles p$$);
select pg_temp.try('B', 'bbbbbbbb-0000-0000-0000-000000000002', 'non-admin user stats (profiles + entry counts)', $$select p.id, (select count(*) from public.coffee_entries ce where ce.user_id = p.id) from public.profiles p$$);
select pg_temp.try('B', 'bbbbbbbb-0000-0000-0000-000000000002', 'settings page select(*) own profile', $$select * from public.profiles where id = 'bbbbbbbb-0000-0000-0000-000000000002'$$);
select pg_temp.try('B', 'bbbbbbbb-0000-0000-0000-000000000002', 'update settings + read back (returning)', $$update public.profiles set theme='vault' where id='bbbbbbbb-0000-0000-0000-000000000002' returning *$$);
select pg_temp.try('B', 'bbbbbbbb-0000-0000-0000-000000000002', 'search own coffees', $$select id, coffee_name, roaster_name from public.coffee_entries where user_id='bbbbbbbb-0000-0000-0000-000000000002' and (coffee_name ilike '%b%' or roaster_name ilike '%b%') limit 5$$);
select pg_temp.try('B', 'bbbbbbbb-0000-0000-0000-000000000002', 'roaster suggestions', $$select name from public.roasters where name ilike '%on%' limit 8$$);
select pg_temp.try('A(admin)', 'aaaaaaaa-0000-0000-0000-000000000001', 'admin catalog view', $$select * from public.global_coffee_catalog order by total_logs desc limit 50$$);
select pg_temp.try('A(admin)', 'aaaaaaaa-0000-0000-0000-000000000001', 'admin normalization feed', $$select * from public.normalization_logs limit 10$$);
select pg_temp.try('A(admin)', 'aaaaaaaa-0000-0000-0000-000000000001', 'admin undo normalization (update entry)', $$update public.coffee_entries set roaster_name='orig' where id='e0000000-0000-0000-0000-00000000000b'$$);
select pg_temp.try('A(admin)', 'aaaaaaaa-0000-0000-0000-000000000001', 'admin recent roasters', $$select id, name from public.roasters limit 50$$);
select pg_temp.try('B', 'bbbbbbbb-0000-0000-0000-000000000002', 'read prompts', $$select slug, content from public.prompts$$);
select pg_temp.try('B', 'bbbbbbbb-0000-0000-0000-000000000002', 'share-code lookup (join)', $$select ce.coffee_name from public.coffee_entries ce join public.profiles p on p.id = ce.user_id where ce.share_code = 'SHAREB' and p.is_public_archive$$);

-- Share-code import (get_shared_entry, added 2026-11-14; errors before it exists)
select pg_temp.try('C', 'cccccccc-0000-0000-0000-000000000003', 'SHARE rpc other user public code', $$select * from public.get_shared_entry('shareb')$$);
select pg_temp.try('B', 'bbbbbbbb-0000-0000-0000-000000000002', 'SHARE rpc own public code', $$select * from public.get_shared_entry('SHAREB')$$);
select pg_temp.try('B', 'bbbbbbbb-0000-0000-0000-000000000002', 'SHARE rpc private owner code', $$select * from public.get_shared_entry('SHAREC')$$);
select pg_temp.try('B', 'bbbbbbbb-0000-0000-0000-000000000002', 'SHARE rpc unknown code', $$select * from public.get_shared_entry('ZZZZZ')$$);
select pg_temp.try('anon', null, 'SHARE rpc as anon', $$select * from public.get_shared_entry('SHAREB')$$);
select pg_temp.try('C', 'cccccccc-0000-0000-0000-000000000003', 'SHARE rpc exposes private metadata (expect 0)', $$select 1 from public.get_shared_entry('SHAREB') where metadata ? 'private_field'$$);
select pg_temp.try('C', 'cccccccc-0000-0000-0000-000000000003', 'SHARE rpc returns process (expect 1)', $$select 1 from public.get_shared_entry('SHAREB') where metadata->>'process' = 'Washed'$$);
select pg_temp.try('C', 'cccccccc-0000-0000-0000-000000000003', 'SEC read another user''s entries directly', $$select * from public.coffee_entries where user_id = 'bbbbbbbb-0000-0000-0000-000000000002'$$);
select pg_temp.try('C', 'cccccccc-0000-0000-0000-000000000003', 'SEC read another user''s email', $$select email from public.profiles where id = 'bbbbbbbb-0000-0000-0000-000000000002'$$);

-- Security fixes (these SHOULD change)
select pg_temp.try('B', 'bbbbbbbb-0000-0000-0000-000000000002', 'SEC self-grant is_admin', $$update public.profiles set is_admin=true where id='bbbbbbbb-0000-0000-0000-000000000002'$$);
select pg_temp.try('B', 'bbbbbbbb-0000-0000-0000-000000000002', 'SEC self-grant approved', $$update public.profiles set approved=true where id='bbbbbbbb-0000-0000-0000-000000000002'$$);
select pg_temp.try('B', 'bbbbbbbb-0000-0000-0000-000000000002', 'SEC self-grant is_tester', $$update public.profiles set is_tester=true where id='bbbbbbbb-0000-0000-0000-000000000002'$$);
select pg_temp.try('B', 'bbbbbbbb-0000-0000-0000-000000000002', 'SEC self-grant access_tier', $$update public.profiles set access_tier=2 where id='bbbbbbbb-0000-0000-0000-000000000002'$$);
select pg_temp.try('B', 'bbbbbbbb-0000-0000-0000-000000000002', 'SEC self-set ai_access_requested_at', $$update public.profiles set ai_access_requested_at=now() where id='bbbbbbbb-0000-0000-0000-000000000002'$$);
select pg_temp.try('anon', null, 'SEC rpc get_global_suggestions(notes)', $$select * from public.get_global_suggestions('', 'notes')$$);
select pg_temp.try('anon', null, 'SEC rpc search_global_roasters', $$select * from public.search_global_roasters('')$$);
select pg_temp.try('anon', null, 'SEC rpc handle_user_sync', $$select public.handle_user_sync()$$);
select pg_temp.try('anon', null, 'SEC rpc check_is_admin', $$select public.check_is_admin()$$);
commit;
