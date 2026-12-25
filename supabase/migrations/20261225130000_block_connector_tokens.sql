-- Status: APPLIED to production 2026-12-25.
-- Keep the Claude connector's sign-in out of the data API.
--
-- When someone connects Claude, Supabase Auth gives it an access token for
-- their account. Row-level security treats that token as the user themselves,
-- so used directly against the data API it could read or delete anything they
-- can, and call functions such as delete_user_account(). The connector
-- (/api/mcp) never uses the token that way: it checks who the user is, then
-- reads and writes only what its tools allow. So the data API refuses any
-- token issued to an OAuth client, for every table and function, including
-- ones added later. Ordinary sign-ins carry no client_id and are unaffected.
--
-- Apply before turning on the OAuth server. To undo:
--   alter role authenticator reset pgrst.db_pre_request; notify pgrst, 'reload config';

create or replace function public.refuse_connector_tokens()
returns void language plpgsql stable set search_path = '' as $$
begin
  if coalesce(nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'client_id', '') <> '' then
    raise insufficient_privilege using message = 'This sign-in can only be used with the connector.';
  end if;
end $$;

-- PostgREST runs it as the role making the request.
revoke all on function public.refuse_connector_tokens() from public;
grant execute on function public.refuse_connector_tokens() to anon, authenticated, service_role;

alter role authenticator set pgrst.db_pre_request = 'public.refuse_connector_tokens';
notify pgrst, 'reload config';
