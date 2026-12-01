// Brew Buddy recent recipes: each user's 2 newest, stored in public.brew_recipes
// (the server prunes older ones). Pure helpers shared by server and client.

import type { BrewRecipe } from '@/lib/brew-buddy'

export const BREW_HISTORY_MAX = 2

export interface BrewHistoryItem {
  id: string
  at: string            // ISO time it was made
  conditions: string | null
  recipe: BrewRecipe
}

/** True if a stored value has the shape the recipe card needs. */
export function looksLikeRecipe(r: unknown): r is BrewRecipe {
  if (typeof r !== 'object' || r === null) return false
  const o = r as Record<string, unknown>
  return typeof o.method === 'string' && typeof o.dose_g === 'number' && typeof o.water_g === 'number' &&
    Array.isArray(o.steps) && o.steps.every(s => typeof s === 'object' && s !== null && typeof (s as Record<string, unknown>).action === 'string') &&
    typeof o.coffee === 'object' && o.coffee !== null && typeof o.grind === 'object' && o.grind !== null &&
    Array.isArray(o.adjust)
}

/** Rows from brew_recipes → history items, newest first; malformed rows dropped. */
export function toHistory(rows: { id: unknown; created_at: unknown; conditions: unknown; recipe: unknown }[] | null): BrewHistoryItem[] {
  return (rows ?? [])
    .filter(r => typeof r.id === 'string' && typeof r.created_at === 'string' && !Number.isNaN(Date.parse(r.created_at)) &&
      (r.conditions === null || typeof r.conditions === 'string') && looksLikeRecipe(r.recipe))
    .map(r => ({ id: r.id as string, at: r.created_at as string, conditions: (r.conditions as string | null) ?? null, recipe: r.recipe as BrewRecipe }))
    .sort((a, b) => Date.parse(b.at) - Date.parse(a.at))
    .slice(0, BREW_HISTORY_MAX)
}

/** Newest first, at most two. */
export function addToHistory(list: BrewHistoryItem[], item: BrewHistoryItem): BrewHistoryItem[] {
  return [item, ...list.filter(x => x.id !== item.id)].slice(0, BREW_HISTORY_MAX)
}
