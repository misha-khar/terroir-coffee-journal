// Brew Buddy recent recipes: the last two, kept in this browser only
// (localStorage), so a recipe isn't lost if you navigate away. Nothing is
// stored on the server.

import type { BrewRecipe } from '@/lib/brew-buddy'

export const BREW_HISTORY_MAX = 2
const EVENT = 'brew-history-change'

export interface BrewHistoryItem {
  id: string
  at: string            // ISO time it was made
  conditions: string | null
  recipe: BrewRecipe
}

export const historyKey = (userId: string) => `brew-buddy:history:v1:${userId}`

const looksLikeRecipe = (r: unknown): r is BrewRecipe => {
  if (typeof r !== 'object' || r === null) return false
  const o = r as Record<string, unknown>
  return typeof o.method === 'string' && typeof o.dose_g === 'number' && typeof o.water_g === 'number' &&
    Array.isArray(o.steps) && typeof o.coffee === 'object' && o.coffee !== null && typeof o.grind === 'object' && o.grind !== null &&
    Array.isArray(o.adjust)
}

/** Parse stored text; anything malformed is dropped rather than shown. */
export function parseHistory(raw: string | null): BrewHistoryItem[] {
  if (!raw) return []
  try {
    const v = JSON.parse(raw)
    if (!Array.isArray(v)) return []
    return v.filter((x): x is BrewHistoryItem =>
      typeof x === 'object' && x !== null && typeof x.id === 'string' && typeof x.at === 'string' &&
      !Number.isNaN(Date.parse(x.at)) && (x.conditions === null || typeof x.conditions === 'string') && looksLikeRecipe(x.recipe),
    ).slice(0, BREW_HISTORY_MAX)
  } catch {
    return []
  }
}

/** Newest first, at most two. */
export function addToHistory(list: BrewHistoryItem[], item: BrewHistoryItem): BrewHistoryItem[] {
  return [item, ...list.filter(x => x.id !== item.id)].slice(0, BREW_HISTORY_MAX)
}

// ── Browser store (for useSyncExternalStore) ────────────────────────────────

export function readHistoryRaw(key: string): string | null {
  try { return window.localStorage.getItem(key) } catch { return null }
}

export function saveHistory(key: string, list: BrewHistoryItem[]): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(list))
  } catch {
    // Storage full or blocked (private mode): history just isn't kept.
  }
  window.dispatchEvent(new Event(EVENT))
}

export function subscribeHistory(onChange: () => void): () => void {
  window.addEventListener(EVENT, onChange)
  window.addEventListener('storage', onChange)   // other tabs
  return () => { window.removeEventListener(EVENT, onChange); window.removeEventListener('storage', onChange) }
}
