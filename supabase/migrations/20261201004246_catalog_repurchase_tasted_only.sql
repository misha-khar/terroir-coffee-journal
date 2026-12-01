-- Status: APPLIED to production 2026-12-01 (version 20261201004246).
-- "Haven't tasted yet" entries have no rating and no buy-again. Keep them out
-- of the repurchase rate's denominator so they don't drag it down. Same
-- columns, order and types; avg(rating) already ignores nulls; total_logs
-- still counts every log. security_invoker is kept.
create or replace view public.global_coffee_catalog with (security_invoker = on) as
 SELECT canonical_slug,
    split_part(split_part(canonical_slug, '|'::text, 1), 'r:'::text, 2) AS roaster,
    split_part(split_part(canonical_slug, '|'::text, 2), 'c:'::text, 2) AS coffee_name,
    split_part(split_part(canonical_slug, '|'::text, 3), 'o:'::text, 2) AS origin,
    count(id) AS total_logs,
    round(avg(rating), 2) AS avg_rating,
    round((count(id) FILTER (WHERE buy_again = ANY (ARRAY['Yes'::text, 'Maybe'::text]))::double precision / NULLIF(count(rating), 0)::double precision * 100::double precision)::numeric, 1) AS repurchase_rate,
    ( SELECT array_agg(DISTINCT note.value) AS array_agg
           FROM coffee_entries sub_ce,
            LATERAL jsonb_array_elements_text(sub_ce.flavor_notes) note(value)
          WHERE sub_ce.canonical_slug = ce.canonical_slug) AS community_flavor_palette
   FROM coffee_entries ce
  WHERE (EXISTS ( SELECT 1
           FROM profiles
          WHERE profiles.id = auth.uid() AND profiles.is_admin = true))
  GROUP BY canonical_slug;

-- Privilege hygiene (pre-existing): the view had every privilege granted to
-- anon and authenticated. It's read-only and admin-filtered, so keep only
-- SELECT for signed-in users (the admin page reads it as the signed-in admin).
revoke all on public.global_coffee_catalog from anon;
revoke insert, update, delete, truncate, trigger, references on public.global_coffee_catalog from authenticated;
