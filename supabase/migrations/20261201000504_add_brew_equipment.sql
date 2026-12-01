-- Status: APPLIED to production 2026-12-01 (version 20261201000504). Additive; applied before the app deploy.
-- Free-text list of a user's brewing gear (grinders, brewers, filters, water)
-- for Brew Buddy. profiles uses column-level grants and the settings page
-- selects *, so the column must be granted to authenticated in the same step.
alter table public.profiles
  add column if not exists brew_equipment text
  constraint profiles_brew_equipment_len check (brew_equipment is null or char_length(brew_equipment) <= 2000);

grant select (brew_equipment), update (brew_equipment) on public.profiles to authenticated;

comment on column public.profiles.brew_equipment is
  'User-entered brewing gear for Brew Buddy (max 2000 chars). Users can read and update their own.';
