-- Lets bag scans and roaster-name clean-up run on Cloudflare, with Gemini as the
-- backup. Off until an admin turns it on (app_settings.cloudflare_ai).
--
-- Safe to run before the app is updated, and to run twice.
-- To turn off: set cloudflare_ai to 'off' (Admin has the setting).

begin;

alter table public.app_settings add column if not exists cloudflare_ai text not null default 'off'
  check (cloudflare_ai in ('off', 'admins', 'everyone'));

-- How each service is doing. Holds no user, photo or text.
create table if not exists public.ai_service_log (
  id      bigint generated always as identity primary key,
  feature text not null check (feature in ('scan', 'roaster')),
  service text not null check (service in ('cloudflare', 'gemini')),
  ms      integer not null check (ms >= 0),
  failure text check (length(failure) <= 40),   -- null when it worked
  used_at timestamptz not null default now()
);
create index if not exists ai_service_log_used_at_idx on public.ai_service_log (used_at);
alter table public.ai_service_log enable row level security;
revoke all on public.ai_service_log from anon, authenticated;
grant select, insert, delete on public.ai_service_log to service_role;
comment on table public.ai_service_log is 'Speed and failures of each AI service, kept 30 days. Server only.';

create or replace function public.trim_ai_service_log() returns trigger
language plpgsql set search_path = '' as $$
begin
  delete from public.ai_service_log where used_at < now() - interval '30 days';
  return null;
end $$;
revoke all on function public.trim_ai_service_log() from public, anon, authenticated;
create or replace trigger trim_ai_service_log after insert on public.ai_service_log
  for each statement execute function public.trim_ai_service_log();

-- The last 7 days, for Admin. The median only covers calls that worked.
create or replace function public.ai_service_week()
returns table (feature text, service text, calls integer, failed integer, median_ms integer)
language sql stable set search_path = '' as $$
  select l.feature, l.service, count(*)::integer, count(l.failure)::integer,
         (percentile_cont(0.5) within group (order by l.ms) filter (where l.failure is null))::integer
  from public.ai_service_log l
  where l.used_at > now() - interval '7 days'
  group by 1, 2 order by 1 desc, 2
$$;
revoke all on function public.ai_service_week() from public, anon, authenticated;
grant execute on function public.ai_service_week() to service_role;

commit;
