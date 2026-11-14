-- =============================================================================
-- Share-code lookup as a narrow function (audit #4, step 1 of 2).
-- Status: APPLIED to production 2026-11-14 (version 20261114193939).
-- Superseded by 20261114194135, which returns the metadata keys exactly as
-- stored (this version dropped keys holding JSON null; the app showed the
-- same "N/A" either way). See docs/supabase-audit-2026-10-20.md
--
-- Returns the five fields the "import from share code" feature needs, for one
-- exact code, only when the owner's archive is public. It replaces reading
-- coffee_entries directly, which required an RLS rule letting every signed-in
-- user read every shared entry in full (notes, map_data, all metadata).
--
-- Purely additive: nothing uses this until the app calls it, and no existing
-- access changes. Apply this BEFORE deploying the app change that calls it.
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
    jsonb_strip_nulls(jsonb_build_object(
      'process',   ce.metadata->'process',
      'variety',   ce.metadata->'variety',
      'elevation', ce.metadata->'elevation',
      'caffeine',  ce.metadata->'caffeine'
    ))
  from public.coffee_entries ce
  join public.profiles p on p.id = ce.user_id
  where ce.share_code = upper(btrim(code))
    and p.is_public_archive = true
  limit 1;
$$;

-- Signed-in users only, matching today's behaviour (the old RLS rule was
-- authenticated-only, and /join requires sign-in).
revoke execute on function public.get_shared_entry(text) from public, anon;
grant  execute on function public.get_shared_entry(text) to authenticated;

commit;
