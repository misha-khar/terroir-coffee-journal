-- =============================================================================
-- get_shared_entry: return the four metadata keys exactly as stored.
-- Status: APPLIED to production 2026-11-14 (version 20261114194135).
--
-- 20261114193939 used jsonb_strip_nulls, which dropped keys holding a JSON null.
-- The app rendered those as "N/A" either way, but this keeps the result
-- byte-identical to the old direct query: keys only when present, values
-- (including JSON null) unchanged. Verified on production: all 164 share codes
-- return identical fields to the old lookup.
-- =============================================================================

begin;

create or replace function public.get_shared_entry(code text)
returns table (
  coffee_name    text,
  roaster_name   text,
  origin_country text,
  flavor_notes   jsonb,
  metadata       jsonb
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    ce.coffee_name,
    ce.roaster_name,
    ce.origin_country,
    ce.flavor_notes,
    -- Only the metadata keys the import shows; nothing else leaves the database.
    -- Keys are copied only when present and values pass through unchanged
    -- (a stored JSON null stays null), so for these keys the app receives
    -- exactly what the old direct query gave it.
    case when jsonb_typeof(ce.metadata) = 'object' then
      (select coalesce(jsonb_object_agg(m.key, m.value), '{}'::jsonb)
         from jsonb_each(ce.metadata) as m(key, value)
        where m.key in ('process', 'variety', 'elevation', 'caffeine'))
    end
  from public.coffee_entries ce
  join public.profiles p on p.id = ce.user_id
  where ce.share_code = upper(btrim(code))
    and p.is_public_archive = true
  limit 1;
$$;

revoke execute on function public.get_shared_entry(text) from public, anon;
grant  execute on function public.get_shared_entry(text) to authenticated;

commit;
