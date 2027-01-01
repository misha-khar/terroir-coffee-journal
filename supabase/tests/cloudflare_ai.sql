-- Cloudflare AI setting and the AI service log.
-- Local replica only, AFTER all migrations. One transaction, rolled back. Prints OK or fails.
\set ON_ERROR_STOP on
begin;
create function pg_temp.expect(what text, got text, want text) returns void language plpgsql as $$
begin if got is distinct from want then raise exception '%: got %, expected %', what, got, want; end if; end $$;
create function pg_temp.run(as_role text, stmt text) returns text language plpgsql as $$
begin
  perform set_config('role', as_role, true);
  begin execute stmt; reset role; return 'ok';
  exception when others then reset role; return sqlstate; end;
end $$;

do $$
declare r text; s text;
begin
  perform pg_temp.expect('off by default', (select cloudflare_ai from public.app_settings), 'off');
  -- Nothing here is reachable from the browser (42501 = not allowed), admins included.
  foreach r in array array['anon', 'authenticated'] loop
    foreach s in array array[
      'select * from public.ai_service_log',
      'insert into public.ai_service_log (feature, service, ms) values (''scan'', ''gemini'', 1)',
      'delete from public.ai_service_log',
      'select * from public.ai_service_week()',
      'update public.app_settings set cloudflare_ai = ''everyone'''] loop
      perform pg_temp.expect(r || ': ' || s, pg_temp.run(r, s), '42501');
    end loop;
  end loop;

  perform pg_temp.expect('unknown mode', pg_temp.run('service_role', 'update public.app_settings set cloudflare_ai = ''all'''), '23514');
  perform pg_temp.expect('unknown service', pg_temp.run('service_role', 'insert into public.ai_service_log (feature, service, ms) values (''scan'', ''other'', 1)'), '23514');
  perform pg_temp.expect('admins', pg_temp.run('service_role', 'update public.app_settings set cloudflare_ai = ''admins'''), 'ok');

  insert into public.ai_service_log (feature, service, ms, failure, used_at) values
    ('scan', 'cloudflare', 9, null, now() - interval '31 days'),
    ('scan', 'cloudflare', 9, null, now() - interval '8 days');
  perform pg_temp.expect('server can log', pg_temp.run('service_role', $q$insert into public.ai_service_log (feature, service, ms, failure) values
    ('scan', 'cloudflare', 1000, null), ('scan', 'cloudflare', 3000, null), ('scan', 'cloudflare', 8000, 'timeout'), ('scan', 'gemini', 500, 'failed')$q$), 'ok');
  perform pg_temp.expect('older than 30 days removed', (select count(*)::text from public.ai_service_log), '5');
  set local role service_role;
  perform pg_temp.expect('week', (select string_agg(concat_ws('/', feature, service, calls, failed, coalesce(median_ms::text, '-')), ' ') from public.ai_service_week()),
    'scan/cloudflare/3/1/2000 scan/gemini/1/1/-');
  reset role;
  raise notice 'OK';
end $$;
rollback;
