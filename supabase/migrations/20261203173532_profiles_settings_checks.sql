-- Status: APPLIED to production 2026-12-03 (version 20261203173532). Additive; all existing rows passed; applied before the app deploy.
-- Limits on the profile fields people edit in Settings. Signed-in users can
-- write these columns directly through the Supabase API (column-level UPDATE
-- grants), so the app's checks (lib/profile-settings.ts) aren't enough alone.
-- All existing rows pass (checked 2026-12-03). NULL stays allowed: new
-- accounts start without a screen name.
alter table public.profiles
  add constraint profiles_screen_name_valid check (
    screen_name is null
    or (char_length(screen_name) <= 40 and btrim(screen_name) <> '' and screen_name !~ '[[:cntrl:]]')
  ),
  add constraint profiles_experience_level_valid check (
    experience_level is null or experience_level in ('Beginner', 'Home Pro', 'Barista')
  ),
  -- To add a theme, widen this list (and THEME_IDS / lib/themes.ts).
  add constraint profiles_theme_valid check (
    theme is null or theme in ('default', 'cortado', 'nordic', 'forest', 'midnight')
  );
