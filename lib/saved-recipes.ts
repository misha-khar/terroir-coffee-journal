// Saved ("starred") Brew Buddy recipes, attached to a coffee in the journal.
// Pure helpers shared by server and client.

import type { BrewRecipe } from '@/lib/brew-buddy'
import { looksLikeRecipe } from '@/lib/brew-history'

export const SAVED_PER_COFFEE_MAX = 5
export const SAVED_TOTAL_MAX = 100
export const SAVED_NOTE_MAX = 200

export interface SavedRecipe {
  id: string
  entryId: string
  at: string
  note: string | null
  conditions: string | null
  coffeeName: string | null
  roaster: string | null
  recipe: BrewRecipe
}

/** Identity of a coffee across log entries: roaster + name, case/space-insensitive. */
export const coffeeKey = (roaster: string | null | undefined, name: string | null | undefined) =>
  `${(roaster ?? '').replace(/\s+/g, ' ').trim().toLowerCase()}|${(name ?? '').replace(/\s+/g, ' ').trim().toLowerCase()}`

/**
 * The journal coffee a recipe's coffee refers to, if any. Requires the name to
 * match; the roaster must match too when both sides have one.
 */
export function matchEntry<T extends { id: string; name: string | null; roaster: string | null }>(
  entries: T[], coffee: { name: string | null; roaster: string | null },
): T | null {
  const name = (coffee.name ?? '').replace(/\s+/g, ' ').trim().toLowerCase()
  if (!name) return null
  const roaster = (coffee.roaster ?? '').replace(/\s+/g, ' ').trim().toLowerCase()
  const sameName = entries.filter(e => (e.name ?? '').replace(/\s+/g, ' ').trim().toLowerCase() === name)
  if (roaster) return sameName.find(e => (e.roaster ?? '').replace(/\s+/g, ' ').trim().toLowerCase() === roaster) ?? null
  return sameName.length === 1 ? sameName[0] : null
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/** Rows from saved_recipes → items, newest first; malformed rows dropped. */
export function toSaved(rows: Record<string, unknown>[] | null): SavedRecipe[] {
  return (rows ?? [])
    .filter(r => typeof r.id === 'string' && UUID_RE.test(r.id) && typeof r.entry_id === 'string' && UUID_RE.test(r.entry_id) &&
      typeof r.created_at === 'string' && !Number.isNaN(Date.parse(r.created_at)) && looksLikeRecipe(r.recipe))
    .map(r => ({
      id: r.id as string, entryId: r.entry_id as string, at: r.created_at as string,
      note: typeof r.note === 'string' ? r.note : null, conditions: typeof r.conditions === 'string' ? r.conditions : null,
      coffeeName: typeof r.coffee_name === 'string' ? r.coffee_name : null, roaster: typeof r.roaster_name === 'string' ? r.roaster_name : null,
      recipe: r.recipe as BrewRecipe,
    }))
    .sort((a, b) => Date.parse(b.at) - Date.parse(a.at))
}

/** Compact form of saved recipes for the AI prompt. */
export function savedForPrompt(list: SavedRecipe[]) {
  return list.slice(0, SAVED_PER_COFFEE_MAX).map(s => ({
    method: s.recipe.method,
    dose_g: s.recipe.dose_g, water_g: s.recipe.water_g,
    water_temp_c: s.recipe.water_temp_c,
    grind: s.recipe.grind.setting ?? s.recipe.grind.description,
    total_time: s.recipe.total_time,
    their_note: s.note,
    saved: s.at.slice(0, 10),
  }))
}
