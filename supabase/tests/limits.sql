-- Approval, size and usage limits. Local replica only, AFTER all migrations.
-- One transaction, rolled back. Prints OK or fails.
\set ON_ERROR_STOP on
begin;
-- B is approved; C is waiting for approval.
update public.profiles set approved = false where id = 'cccccccc-0000-0000-0000-000000000003';

create function pg_temp.run(uid text, stmt text) returns text language plpgsql as $$
declare n bigint;
begin
  perform set_config('request.jwt.claim.sub', uid, true);
  perform set_config('request.jwt.claims', json_build_object('sub', uid)::text, true);
  set local role authenticated;
  begin
    execute stmt; get diagnostics n = row_count;
    reset role; return n || ' rows';
  exception when others then reset role; return 'refused ' || sqlstate;
  end;
end $$;
create function pg_temp.expect(what text, got text, want text) returns void language plpgsql as $$
begin if got is distinct from want then raise exception '%: got %, expected %', what, got, want; end if; end $$;

do $$
declare b text := 'bbbbbbbb-0000-0000-0000-000000000002'; c text := 'cccccccc-0000-0000-0000-000000000003';
        t text; big text := repeat('x', 200001); r record;
begin
  -- 1. Every table a user can write: approved yes, waiting no.
  foreach t in array array['coffee_entries', 'brewing_comparisons', 'flavor_training_sessions', 'train_sessions'] loop
    perform pg_temp.expect(t || ' approved', pg_temp.run(b, format('insert into public.%I (user_id) values (%L)', t, b)), '1 rows');
    perform pg_temp.expect(t || ' waiting',  pg_temp.run(c, format('insert into public.%I (user_id) values (%L)', t, c)), 'refused 42501');
  end loop;
  perform pg_temp.expect('insight approved', pg_temp.run(b, format('insert into public.ai_insights (user_id, request_type, content) values (%L, ''t'', ''x'') on conflict (user_id, request_type) do update set content = ''y''', b)), '1 rows');
  perform pg_temp.expect('insight waiting',  pg_temp.run(c, format('insert into public.ai_insights (user_id, request_type, content) values (%L, ''t'', ''x'')', c)), 'refused 42501');
  perform pg_temp.expect('edit waiting', pg_temp.run(c, format('update public.coffee_entries set notes = ''x'' where user_id = %L', c)), '0 rows');
  perform pg_temp.expect('approve yourself', pg_temp.run(c, format('update public.profiles set approved = true where id = %L', c)), 'refused 42501');
  perform pg_temp.expect('prompts waiting', pg_temp.run(c, 'select * from public.prompts'), '0 rows');
  if pg_temp.run(b, 'select * from public.prompts') = '0 rows' then raise exception 'approved users lost the prompts'; end if;
  if pg_temp.run(c, 'select * from public.coffee_entries') = '0 rows' then raise exception 'waiting users can''t read their own coffees'; end if;
  if pg_temp.run(c, 'delete from public.coffee_entries') = '0 rows' then raise exception 'waiting users can''t delete their own coffees'; end if;

  -- 2. Shared tables: nobody writes them directly.
  perform pg_temp.expect('roaster', pg_temp.run(b, 'insert into public.roasters (name) values (''Junk'')'), 'refused 42501');
  perform pg_temp.expect('extract log', pg_temp.run(b, format('insert into public.image_extract_log (user_id) values (%L)', b)), 'refused 42501');
  perform pg_temp.expect('clean-up log', pg_temp.run(b, 'insert into public.normalization_logs (entry_id, original_name) values (''e0000000-0000-0000-0000-00000000000b'', ''x'')'), 'refused 42501');
  perform pg_temp.expect('usage log read', pg_temp.run(b, 'select * from public.usage_log'), 'refused 42501');
  perform pg_temp.expect('usage log clear', pg_temp.run(b, 'delete from public.usage_log'), 'refused 42501');
  perform pg_temp.expect('claim', pg_temp.run(b, format('select public.claim_usage(%L, ''ai'', ''x'', 1, 5, 30, 100, 400)', b)), 'refused 42501');

  -- 3. Sizes.
  for r in select * from (values
      ('coffee_name', 200), ('roaster_name', 200), ('cafe_name', 200), ('origin_country', 1000), ('notes', 10000)) v(col, most) loop
    perform pg_temp.expect(r.col || ' at the limit', pg_temp.run(b, format('insert into public.coffee_entries (user_id, %I) values (%L, repeat(''é'', %s))', r.col, b, r.most)), '1 rows');
    perform pg_temp.expect(r.col || ' over', pg_temp.run(b, format('insert into public.coffee_entries (user_id, %I) values (%L, repeat(''é'', %s))', r.col, b, r.most + 1)), 'refused 23514');
  end loop;
  perform pg_temp.expect('metadata over', pg_temp.run(b, format('insert into public.coffee_entries (user_id, metadata) values (%L, jsonb_build_object(''a'', %L::text))', b, big)), 'refused 23514');
  perform pg_temp.expect('tasting notes over', pg_temp.run(b, format('insert into public.coffee_entries (user_id, flavor_notes) values (%L, jsonb_build_array(%L::text))', b, big)), 'refused 23514');
  perform pg_temp.expect('comparison over', pg_temp.run(b, format('insert into public.brewing_comparisons (user_id, comparison_data) values (%L, jsonb_build_object(''a'', %L::text))', b, big)), 'refused 23514');
  perform pg_temp.expect('training over', pg_temp.run(b, format('insert into public.train_sessions (user_id, session_data) values (%L, jsonb_build_object(''a'', %L::text))', b, big)), 'refused 23514');
end $$;

-- 4. Usage limits, as the server.
do $$
declare b uuid := 'bbbbbbbb-0000-0000-0000-000000000002'; a uuid := 'aaaaaaaa-0000-0000-0000-000000000001'; r text;
begin
  delete from public.usage_log;
  set local role service_role;
  for i in 1..5 loop perform pg_temp.expect('claim ' || i, public.claim_usage(b, 'ai', 'scan', 1, 5, 30, 100, 400), 'ok'); end loop;
  perform pg_temp.expect('6th in a minute', public.claim_usage(b, 'ai', 'voice', 1, 5, 30, 100, 400), 'minute');
  perform pg_temp.expect('other bucket', public.claim_usage(b, 'support', 'support', 0, 2, 5, 100, 400), 'ok');
  perform pg_temp.expect('other person', public.claim_usage(a, 'ai', 'scan', 1, 5, 30, 100, 400), 'ok');
  reset role;
  if (select count(*) from public.usage_log) <> 7 then raise exception 'refused attempts were recorded'; end if;
  update public.usage_log set used_at = now() - interval '2 minutes';
  perform pg_temp.expect('a minute later', public.claim_usage(b, 'ai', 'scan', 1, 5, 6, 100, 400), 'ok');
  update public.usage_log set used_at = now() - interval '2 minutes';
  perform pg_temp.expect('hour', public.claim_usage(b, 'ai', 'scan', 1, 5, 6, 100, 400), 'hour');
  update public.usage_log set used_at = now() - interval '2 hours';
  perform pg_temp.expect('day, exactly', public.claim_usage(b, 'ai', 'profile', 94, 5, 30, 100, 400), 'ok');
  perform pg_temp.expect('day, one more', public.claim_usage(b, 'ai', 'scan', 1, 5, 30, 100, 400), 'day');
  perform pg_temp.expect('everyone', public.claim_usage(a, 'ai', 'scan', 2, 5, 30, 100, 102), 'everyone');
  perform pg_temp.expect('support when AI is used up', public.claim_usage(a, 'support', 'support', 0, 2, 5, 100, 102), 'ok');
  -- Deleting an account doesn't reset the shared total.
  delete from public.profiles where id = b;
  perform pg_temp.expect('everyone after a deletion', public.claim_usage(a, 'ai', 'scan', 2, 5, 30, 100, 102), 'everyone');
  update public.usage_log set used_at = now() - interval '25 hours';
  perform pg_temp.expect('next day', public.claim_usage(a, 'ai', 'scan', 2, 5, 30, 100, 102), 'ok');
  update public.usage_log set used_at = now() - interval '91 days';
  perform public.claim_usage(a, 'ai', 'scan', 1, 5, 30, 100, 400);
  if (select count(*) from public.usage_log) <> 1 then raise exception 'old rows were kept'; end if;
  raise notice 'OK';
end $$;
rollback;
