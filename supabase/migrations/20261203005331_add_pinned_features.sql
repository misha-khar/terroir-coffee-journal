-- Status: APPLIED to production 2026-12-03 (version 20261203005331). Additive; applied before the app deploy.
-- Each user's pinned home-screen features: an ordered list of up to 3 feature
-- ids from lib/features.ts. NULL = never chosen (use the defaults);
-- '{}' = deliberately pinned nothing. The ids aren't constrained to a fixed
-- set here, so new features need no migration; the app ignores unknown ids.
-- profiles uses column-level grants and the settings page selects *, so the
-- column is readable by signed-in users in the same step. Only the server
-- (service role) writes it, after validating the ids.
alter table public.profiles
  add column if not exists pinned_features text[]
  constraint profiles_pinned_features_shape check (
    pinned_features is null
    or (
      cardinality(pinned_features) <= 3
      and array_to_string(pinned_features, ',') ~ '^([a-z0-9-]{1,40}(,[a-z0-9-]{1,40}){0,2})?$'
    )
  );

grant select (pinned_features) on public.profiles to authenticated;

comment on column public.profiles.pinned_features is
  'Pinned home-screen feature ids (max 3, ordered). NULL = defaults. Written only by the server.';
