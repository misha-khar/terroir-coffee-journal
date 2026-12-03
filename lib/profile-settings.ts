// Settings → profile fields: what the app accepts. The database enforces the
// same limits (see migration profiles_settings_checks), because signed-in users
// can also write these columns directly through the Supabase API.

import BadWordsNext from 'bad-words-next'
import en from 'bad-words-next/lib/en'

export const SCREEN_NAME_MAX = 40
export const EXPERIENCE_LEVELS = ['Beginner', 'Home Pro', 'Barista'] as const
export const THEME_IDS = ['default', 'cortado', 'nordic', 'forest', 'midnight'] as const

const badwords = new BadWordsNext({ data: en })

export type ProfileSettings = { screen_name: string; experience_level: string; theme: string }

export function validateProfileSettings(input: {
  screenName: unknown; experienceLevel: unknown; theme: unknown
}): { ok: true; value: ProfileSettings } | { ok: false; error: string } {
  const raw = typeof input.screenName === 'string' ? input.screenName : ''
  // Collapse whitespace and drop control characters.
  const name = raw.replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim()
  if (!name) return { ok: false, error: 'Please enter a screen name.' }
  if (name.length > SCREEN_NAME_MAX) return { ok: false, error: `Screen names can be up to ${SCREEN_NAME_MAX} characters.` }
  if (badwords.check(name)) return { ok: false, error: 'Please choose a different screen name.' }

  const level = input.experienceLevel
  if (typeof level !== 'string' || !(EXPERIENCE_LEVELS as readonly string[]).includes(level)) {
    return { ok: false, error: 'Please choose a proficiency level.' }
  }
  const theme = input.theme
  if (typeof theme !== 'string' || !(THEME_IDS as readonly string[]).includes(theme)) {
    return { ok: false, error: 'Please choose a theme.' }
  }
  return { ok: true, value: { screen_name: name, experience_level: level, theme } }
}
