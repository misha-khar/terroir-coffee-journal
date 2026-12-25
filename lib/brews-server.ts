// Reads and writes brew history. Server only: `db` is the service-role client,
// which skips row-level security, so EVERY query here filters by userId and
// callers must have checked who the user is first.

import type { SupabaseClient } from '@supabase/supabase-js'
import {
  BREW_COLUMNS, BREW_LIST_MAX, BREW_TOTAL_MAX, checkBrewPatch, checkNewBrew, isEmptyBrew, sameCoffee, toBrews,
  type Brew, type BrewSource,
} from '@/lib/brews'

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
export const isUuid = (v: unknown): v is string => typeof v === 'string' && UUID_RE.test(v)

const FAILED = "Couldn't reach your journal. Please try again."
const NO_COFFEE = "Couldn't find that coffee in your journal."
const NO_BREW = "Couldn't find that brew."

export type Result<T> = ({ error?: undefined } & T) | { error: string }

export interface CoffeeRef { id: string; coffee_name: string | null; roaster_name: string | null }

/** Every entry of the user's, newest first. The API returns at most 1,000 rows a request. */
export async function listEntries<T extends CoffeeRef>(db: SupabaseClient, userId: string, columns: string): Promise<T[] | null> {
  const all: T[] = []
  for (let from = 0; from < 20_000; from += 1000) {
    const { data, error } = await db.from('coffee_entries').select(columns).eq('user_id', userId)
      .order('created_at', { ascending: false }).order('id').range(from, from + 999)
    if (error) { console.error('Entries read failed:', error.message); return null }
    all.push(...(data as unknown as T[]))
    if (data.length < 1000) break
  }
  return all
}

/** The brews of a coffee, across every entry of it. */
export async function readBrews(db: SupabaseClient, userId: string, entryId: string): Promise<Result<{ brews: Brew[] }>> {
  if (!isUuid(entryId)) return { error: NO_COFFEE }
  const entries = await listEntries(db, userId, 'id, coffee_name, roaster_name')
  if (!entries) return { error: FAILED }
  const entry = entries.find(e => e.id === entryId.toLowerCase())
  if (!entry) return { error: NO_COFFEE }
  // Capped so the request's address can't grow too long.
  const ids = [entry.id, ...entries.filter(e => e.id !== entry.id && sameCoffee(e, entry)).map(e => e.id)].slice(0, 100)
  const { data, error } = await db.from('brews').select(BREW_COLUMNS).eq('user_id', userId).in('entry_id', ids)
    .order('brewed_on', { ascending: false }).order('created_at', { ascending: false }).limit(BREW_LIST_MAX)
  if (error) { console.error('Brews read failed:', error.message); return { error: FAILED } }
  return { brews: toBrews(data) }
}

export async function addBrew(
  db: SupabaseClient, userId: string, entryId: string, input: unknown, opts: { source: BrewSource; today: string; id?: string },
): Promise<Result<{ brew: Brew }> | { error: string; taken: true }> {
  if (!isUuid(entryId)) return { error: NO_COFFEE }
  const checked = checkNewBrew(input, opts.today)
  if (!checked.ok) return { error: checked.error }
  const { data, error } = await db.from('brews')
    .insert({ ...checked.value, ...(opts.id && { id: opts.id }), user_id: userId, entry_id: entryId, source: opts.source }).select(BREW_COLUMNS).single()
  if (error) {
    if (opts.id && error.code === '23505') return { error: FAILED, taken: true }
    // The database ties a brew to its owner's own coffee (brews_entry_owner_fkey).
    if (error.code === '23503') return { error: NO_COFFEE }
    if (error.message.includes('brews_limit_total')) return { error: `You've reached the limit of ${BREW_TOTAL_MAX} brews.` }
    console.error('Brew save failed:', error.message)
    return { error: "Couldn't save the brew. Please try again." }
  }
  return { brew: toBrews([data])[0] }
}

export async function changeBrew(db: SupabaseClient, userId: string, brewId: string, input: unknown): Promise<Result<{ brew: Brew }>> {
  if (!isUuid(brewId)) return { error: NO_BREW }
  const checked = checkBrewPatch(input)
  if (!checked.ok) return { error: checked.error }
  if (Object.keys(checked.value).length === 0) return { error: 'Nothing to change.' }
  const { data: before, error: readError } = await db.from('brews').select(BREW_COLUMNS).eq('id', brewId).eq('user_id', userId).maybeSingle()
  if (readError) { console.error('Brew read failed:', readError.message); return { error: FAILED } }
  if (!before) return { error: NO_BREW }
  if (isEmptyBrew({ ...(before as Record<string, unknown>), ...checked.value })) {
    return { error: 'Keep at least one detail, or delete the brew instead.' }
  }
  const { data, error } = await db.from('brews').update(checked.value).eq('id', brewId).eq('user_id', userId).select(BREW_COLUMNS).maybeSingle()
  if (error) { console.error('Brew update failed:', error.message); return { error: "Couldn't save the brew. Please try again." } }
  return data ? { brew: toBrews([data])[0] } : { error: NO_BREW }
}

export async function removeBrew(db: SupabaseClient, userId: string, brewId: string): Promise<Result<{ ok: true }>> {
  if (!isUuid(brewId)) return { error: NO_BREW }
  const { error } = await db.from('brews').delete().eq('id', brewId).eq('user_id', userId)
  if (error) { console.error('Brew delete failed:', error.message); return { error: "Couldn't delete the brew. Please try again." } }
  return { ok: true }
}
