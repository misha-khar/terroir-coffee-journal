-- Open sign-ups, blocking, storage limits and the Standard AI allowance.
-- Local replica only, AFTER all migrations. One transaction, rolled back. Prints OK or fails.
\set ON_ERROR_STOP on
begin;
create function pg_temp.expect(what text, got text, want text) returns void language plpgsql as $$
begin if got is distinct from want then raise exception '%: got %, expected %', what, got, want; end if; end $$;
-- Signs up and confirms the way the sign-in service does, as its own database role.
create function pg_temp.join(n int, mail text, confirm boolean default true) returns text language plpgsql as $$
declare u uuid := ('f0000000-0000-0000-0000-' || lpad(n::text, 12, '0'))::uuid;
begin
  set local role supabase_auth_admin;
  insert into auth.users (id, email) values (u, mail);
  if confirm then update auth.users set email_confirmed_at = now() where id = u; end if;
  reset role;
  return (select approved::text || '/' || (blocked_at is not null)::text from public.profiles where id = u);
end $$;
create function pg_temp.run(uid text, stmt text) returns text language plpgsql as $$
declare n bigint;
begin
  perform set_config('request.jwt.claim.sub', uid, true);
  perform set_config('request.jwt.claims', json_build_object('sub', uid)::text, true);
  set local role authenticated;
  begin execute stmt; get diagnostics n = row_count; reset role; return n || ' rows';
  exception when others then reset role; return 'refused ' || sqlerrm; end;
end $$;
grant usage on schema public to supabase_auth_admin;

do $$
declare b text := 'bbbbbbbb-0000-0000-0000-000000000002'; a text := 'aaaaaaaa-0000-0000-0000-000000000001'; t text; f1 uuid := 'f0000000-0000-0000-0000-000000000001';
begin
  -- 1. Off by default, and nobody can turn it on from the browser.
  perform pg_temp.expect('off', pg_temp.join(1, 'one@x.test'), 'false/false');
  foreach t in array array['app_settings', 'blocked_emails'] loop
    perform pg_temp.expect(t || ' read', pg_temp.run(a, format('select * from public.%I', t)), 'refused permission denied for table ' || t);
    perform pg_temp.expect(t || ' write', pg_temp.run(a, format('delete from public.%I', t)), 'refused permission denied for table ' || t);
  end loop;
  perform pg_temp.expect('block rpc', pg_temp.run(a, format('select public.set_user_blocked(%L, true)', b)), 'refused permission denied for function set_user_blocked');
  perform pg_temp.expect('unblock self', pg_temp.run(b, format('update public.profiles set blocked_at = null where id = %L', b)), 'refused permission denied for table profiles');

  -- 2. On: in once confirmed, only up to the daily number, then waiting.
  update public.app_settings set open_signups = true, open_signups_per_day = 3;
  perform pg_temp.expect('not confirmed', pg_temp.join(2, 'two@x.test', false), 'false/false');
  perform pg_temp.expect('confirmed 1', pg_temp.join(3, 'three@x.test'), 'true/false');
  perform pg_temp.expect('gets Standard only', (select access_tier || '/' || is_admin from public.profiles where id = 'f0000000-0000-0000-0000-000000000003'), '0/false');
  perform pg_temp.expect('confirmed 2', pg_temp.join(4, 'four@x.test'), 'true/false');
  set local role supabase_auth_admin;
  delete from auth.users where email = 'four@x.test';
  update auth.users set email_confirmed_at = now() where email = 'one@x.test';   -- already confirmed: signing in again changes nothing
  reset role;
  perform pg_temp.expect('no second chance', (select approved::text from public.profiles where id = f1), 'false');
  perform pg_temp.expect('confirmed 3', pg_temp.join(5, 'five@x.test'), 'true/false');
  perform pg_temp.expect('over the number, even after a deletion', pg_temp.join(6, 'six@x.test'), 'false/false');
  set local role supabase_auth_admin; update auth.users set email_confirmed_at = now() where email = 'two@x.test'; reset role;
  perform pg_temp.expect('late confirmation waits too', (select approved::text from public.profiles where email = 'two@x.test'), 'false');
  update public.usage_log set used_at = now() - interval '25 hours';
  perform pg_temp.expect('next day', pg_temp.join(7, 'seven@x.test'), 'true/false');

  -- 3. Blocking.
  set local role service_role;
  perform pg_temp.expect('block admin', public.set_user_blocked(a::uuid, true), 'admin');
  perform pg_temp.expect('block nobody', public.set_user_blocked(gen_random_uuid(), true), 'missing');
  perform pg_temp.expect('block', public.set_user_blocked('f0000000-0000-0000-0000-000000000007', true), 'ok');
  reset role;
  perform pg_temp.expect('blocked', (select approved || '/' || (blocked_at is not null) from public.profiles where email = 'seven@x.test'), 'false/true');
  if pg_temp.run('f0000000-0000-0000-0000-000000000007', 'insert into public.coffee_entries (user_id) values (''f0000000-0000-0000-0000-000000000007'')') not like 'refused new row violates row-level security%' then raise exception 'blocked accounts can write'; end if;
  set local role supabase_auth_admin; delete from auth.users where email = 'seven@x.test'; reset role;
  perform pg_temp.expect('same address again', pg_temp.join(8, 'Seven+new@X.test'), 'false/true');
  set local role service_role;
  perform pg_temp.expect('unblock', public.set_user_blocked('f0000000-0000-0000-0000-000000000008', false), 'ok');
  perform pg_temp.expect('unblocked', (select approved || '/' || (blocked_at is not null) from public.profiles where id = 'f0000000-0000-0000-0000-000000000008'), 'true/false');
  perform pg_temp.expect('address free', (select count(*)::text from public.blocked_emails), '0');
  perform pg_temp.expect('unblocking someone waiting doesn''t approve them', public.set_user_blocked(f1, false) || (select approved::text from public.profiles where id = f1), 'okfalse');
  perform pg_temp.expect('gmail', (public.email_fingerprint('a.b+c@gmail.com') = public.email_fingerprint('AB@googlemail.com'))::text, 'true');
  perform pg_temp.expect('others keep dots', (public.email_fingerprint('a.b@x.test') = public.email_fingerprint('ab@x.test'))::text, 'false');
  reset role;

  -- 4. A failure in the new step must never stop a confirmation.
  alter table public.app_settings rename to app_settings_gone;
  perform pg_temp.expect('broken settings', pg_temp.join(9, 'nine@x.test'), 'false/false');
  alter table public.app_settings_gone rename to app_settings;
end $$;

-- 5. Storage limits. B is Standard here.
update public.profiles set access_tier = 0, is_admin = false where id = 'bbbbbbbb-0000-0000-0000-000000000002';
delete from public.coffee_entries where user_id = 'bbbbbbbb-0000-0000-0000-000000000002';
do $$
declare b text := 'bbbbbbbb-0000-0000-0000-000000000002'; c text := 'cccccccc-0000-0000-0000-000000000003'; add text := 'insert into public.coffee_entries (user_id, coffee_name) select %L, ''x'' || g from generate_series(1, %s) g';
        one uuid;
begin
  perform pg_temp.expect('101 at once', pg_temp.run(b, format(add, b, 101)), 'refused storage_limit_day');
  perform pg_temp.expect('100', pg_temp.run(b, format(add, b, 100)), '100 rows');
  perform pg_temp.expect('one more', pg_temp.run(b, format(add, b, 1)), 'refused storage_limit_day');
  select id into one from public.coffee_entries where user_id::text = b limit 1;
  perform pg_temp.expect('the app''s edit at the limit', pg_temp.run(b, format('insert into public.coffee_entries (id, user_id, coffee_name) values (%L, %L, ''edited'') on conflict (id) do update set coffee_name = excluded.coffee_name', one, b)), '1 rows');
  update public.profiles set access_tier = 1 where id::text = b;
  perform pg_temp.expect('higher level: 500', pg_temp.run(b, format(add, b, 400)), '400 rows');
  perform pg_temp.expect('higher level: 501', pg_temp.run(b, format(add, b, 1)), 'refused storage_limit_day');
  update public.coffee_entries set created_at = now() - interval '2 days' where user_id::text = b;
  insert into public.coffee_entries (user_id, created_at) select b::uuid, now() - interval '2 days' from generate_series(1, 4499);
  perform pg_temp.expect('5000th', pg_temp.run(b, format(add, b, 1)), '1 rows');
  perform pg_temp.expect('5001st', pg_temp.run(b, format(add, b, 1)), 'refused storage_limit_total');
  perform pg_temp.expect('delete when full', pg_temp.run(b, format('delete from public.coffee_entries where id = %L', one)), '1 rows');
  -- Size: text that doesn't compress, added by editing.
  perform pg_temp.expect('growing by edits', pg_temp.run(b, 'update public.coffee_entries set notes = (select string_agg(m, '''') from (select md5(random()::text || id::text || g::text) as m from generate_series(1, 300) g) s)'), 'refused storage_limit_size');
  perform pg_temp.expect('someone else isn''t affected', pg_temp.run(c, format(add, c, 1)), '1 rows');
  perform pg_temp.expect('51 insight kinds', pg_temp.run(b, format('insert into public.ai_insights (user_id, request_type, content) select %L, g::text, ''x'' from generate_series(1, 51) g', b)), 'refused storage_limit_total');
  perform pg_temp.expect('training', pg_temp.run(b, format('insert into public.train_sessions (user_id) select %L from generate_series(1, 2001) g', b)), 'refused storage_limit_total');
end $$;

-- 6. The Standard part of the AI allowance: 10 a person, 60 together, 150 in all.
do $$
declare b uuid := 'bbbbbbbb-0000-0000-0000-000000000002'; c uuid := 'cccccccc-0000-0000-0000-000000000003'; a uuid := 'aaaaaaaa-0000-0000-0000-000000000001';
begin
  update public.profiles set access_tier = 0, is_admin = false where id in (b, c);
  delete from public.usage_log;
  set local role service_role;
  perform pg_temp.expect('10', public.claim_usage(b, 'ai', 'scan', 10, 99, 99, 30, 150, 10, 60), 'ok');
  perform pg_temp.expect('11th', public.claim_usage(b, 'ai', 'scan', 1, 99, 99, 30, 150, 10, 60), 'day');
  perform pg_temp.expect('another person', public.claim_usage(c, 'ai', 'scan', 1, 99, 99, 30, 150, 10, 60), 'ok');
  reset role;
  insert into public.usage_log (bucket, kind, ai_calls, standard) values ('ai', 'scan', 49, true);
  set local role service_role;
  perform pg_temp.expect('61st together', public.claim_usage(c, 'ai', 'scan', 1, 99, 99, 30, 150, 10, 60), 'standard');
  perform pg_temp.expect('feedback still works', public.claim_usage(c, 'support', 'support', 0, 99, 99, 30, 150, 10, 60), 'ok');
  perform pg_temp.expect('others still have theirs', public.claim_usage(a, 'ai', 'scan', 30, 99, 99, 30, 150, 10, 60), 'ok');
  perform pg_temp.expect('their own limit', public.claim_usage(a, 'ai', 'scan', 1, 99, 99, 30, 150, 10, 60), 'day');
  perform pg_temp.expect('app before this release', public.claim_usage(c, 'ai', 'scan', 1, 99, 99, 30, 150), 'ok');
  reset role;
  raise notice 'OK';
end $$;
rollback;
