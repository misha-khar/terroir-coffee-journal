-- The data API refuses connector sign-ins (refuse_connector_tokens) and nobody else.
-- Run against a database with all migrations applied; prints OK or fails.
\set ON_ERROR_STOP on
do $$
declare r text; blocked boolean;
begin
  foreach r in array array['anon', 'authenticated', 'service_role'] loop
    execute format('set local role %I', r);
    perform set_config('request.jwt.claims', '', true);                           perform public.refuse_connector_tokens();
    perform set_config('request.jwt.claims', '{"sub":"x"}', true);                perform public.refuse_connector_tokens();
    perform set_config('request.jwt.claims', '{"client_id":null}', true);         perform public.refuse_connector_tokens();
    perform set_config('request.jwt.claims', '{"sub":"x","client_id":"c"}', true);
    blocked := false;
    begin perform public.refuse_connector_tokens(); exception when insufficient_privilege then blocked := true; end;
    if not blocked then raise exception 'connector token accepted as %', r; end if;
    reset role;
  end loop;
  if not exists (select 1 from pg_roles, unnest(rolconfig) c where rolname = 'authenticator' and c = 'pgrst.db_pre_request=public.refuse_connector_tokens') then
    raise exception 'the check is not registered with the data API';
  end if;
  raise notice 'OK';
end $$;
