-- Sign-up / sign-in / account trigger behaviour. Writes to auth.users run as
-- supabase_auth_admin and table creation runs as db_owner, as in production.
-- Everything is rolled back.
\pset format unaligned
\pset tuples_only on
begin;
set role supabase_auth_admin;
insert into auth.users (id, email, raw_user_meta_data) values ('dddddddd-0000-0000-0000-000000000004','d@x.test','{"is_admin":true,"is_tester":true,"screen_name":"Dee"}');
insert into auth.users (id, email) values ('eeeeeeee-0000-0000-0000-000000000005','e@x.test');
reset role;
select 'signup with admin metadata -> is_admin=' || is_admin || ' is_tester=' || coalesce(to_jsonb(p)->>'is_tester','(dropped)') || ' access_tier=' || coalesce(to_jsonb(p)->>'access_tier','(none)') || ' approved=' || approved || ' screen_name=' || coalesce(screen_name,'null') from public.profiles p where id='dddddddd-0000-0000-0000-000000000004';
select 'plain signup -> profile exists=' || count(*) || ' is_admin=' || bool_or(is_admin) || ' approved=' || bool_or(approved) from public.profiles where id='eeeeeeee-0000-0000-0000-000000000005';
set role supabase_auth_admin;
update auth.users set last_sign_in_at = now() where id in ('aaaaaaaa-0000-0000-0000-000000000001','bbbbbbbb-0000-0000-0000-000000000002','cccccccc-0000-0000-0000-000000000003');
reset role;
select 'after sign-in -> C (admin-panel tester) is_tester=' || coalesce(to_jsonb(p)->>'is_tester','(dropped)') || ' access_tier=' || coalesce(to_jsonb(p)->>'access_tier','(none)') from public.profiles p where id='cccccccc-0000-0000-0000-000000000003';
select 'after sign-in -> B screen_name=' || coalesce(screen_name,'null') from public.profiles where id='bbbbbbbb-0000-0000-0000-000000000002';
select 'after sign-in -> A is_admin=' || is_admin || ' screen_name=' || coalesce(screen_name,'null') from public.profiles where id='aaaaaaaa-0000-0000-0000-000000000001';
select 'after sign-in -> approved flags unchanged=' || bool_and(approved) from public.profiles where id in ('aaaaaaaa-0000-0000-0000-000000000001','bbbbbbbb-0000-0000-0000-000000000002','cccccccc-0000-0000-0000-000000000003');
set role supabase_auth_admin;
update auth.users set email='b2@x.test' where id='bbbbbbbb-0000-0000-0000-000000000002';
update auth.users set raw_user_meta_data='{"is_admin":true,"is_tester":true,"access_tier":2}' where id='bbbbbbbb-0000-0000-0000-000000000002';
reset role;
select 'email change -> ' || email from public.profiles where id='bbbbbbbb-0000-0000-0000-000000000002';
select 'updateUser({data:{is_admin,is_tester}}) -> B is_admin=' || is_admin || ' is_tester=' || coalesce(to_jsonb(p)->>'is_tester','(dropped)') || ' access_tier=' || coalesce(to_jsonb(p)->>'access_tier','(none)') from public.profiles p where id='bbbbbbbb-0000-0000-0000-000000000002';
set role db_owner;
create table public.zz_new(id int);
reset role;
select 'new table created by db_owner -> RLS enabled=' || relrowsecurity from pg_class where oid='public.zz_new'::regclass;
set local role authenticated;
select set_config('request.jwt.claim.sub','cccccccc-0000-0000-0000-000000000003',true) \g /dev/null
select public.delete_user_account() \g /dev/null
reset role;
select 'delete_user_account -> C rows left=' || ((select count(*) from public.coffee_entries where user_id='cccccccc-0000-0000-0000-000000000003') + (select count(*) from public.profiles where id='cccccccc-0000-0000-0000-000000000003') + (select count(*) from auth.users where id='cccccccc-0000-0000-0000-000000000003') + (select count(*) from public.ai_insights where user_id='cccccccc-0000-0000-0000-000000000003'));
select 'slugify -> ' || public.slugify('  Onyx Coffee Lab!! ');
select 'check_roaster_similarity -> ' || public.check_roaster_similarity('Onyxx', 0.3);
set role db_owner;
select 'get_global_suggestions as owner still works -> ' || count(*) from public.get_global_suggestions('', 'coffee_name');
reset role;
rollback;
