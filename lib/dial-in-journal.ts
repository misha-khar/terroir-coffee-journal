// A coffee entered in the dial-in also goes into the journal, as an untasted
// entry (no score, no buy-again) the user can fill in later. Pure helpers, so
// the server action and the one-off backfill build exactly the same row.

import { slugify } from '@/lib/utils'
import type { DialInRecord } from '@/lib/dial-in-record'

/** Marks entries the dial-in created (metadata.source). */
export const DIAL_IN_SOURCE = 'dial_in'

/** Worth a journal entry: the user named the coffee or the roaster. */
export function wantsJournalEntry(rec: DialInRecord): boolean {
  return !!(rec.coffee.name?.trim() || rec.coffee.roaster?.trim())
}

/** The fields the journal log form writes, from what the dial-in knows. */
function fields(rec: DialInRecord) {
  const coffeeName = rec.coffee.name?.trim() || 'unknown'
  const roasterName = rec.coffee.roaster?.trim() || 'unknown'
  const origin = rec.coffee.origin.length > 0 ? rec.coffee.origin.join(', ') : 'unknown'
  const variety = rec.coffee.variety.length > 0 ? rec.coffee.variety.join(', ') : null
  const process = rec.coffee.process.length > 0 ? rec.coffee.process.join(', ') : null
  return { coffeeName, roasterName, origin, variety, process }
}

const slugFor = (f: ReturnType<typeof fields>) => [
  `r:${slugify(f.roasterName)}`,
  `c:${slugify(f.coffeeName)}`,
  `o:${slugify(f.origin)}`,
  `v:${slugify(f.variety ?? 'na')}`,
  `p:${slugify(f.process ?? 'na')}`,
].join('|')

/** A new untasted journal row, shaped like the log form's (upsertCoffeeLog). */
export function journalEntryFromDialIn(rec: DialInRecord, opts: { userId: string; loggedAt: string; shareCode: string; now: string }) {
  const f = fields(rec)
  return {
    user_id: opts.userId,
    coffee_name: f.coffeeName,
    roaster_name: f.roasterName,
    origin_country: f.origin,
    entry_type: 'At Home',
    cafe_name: null,
    brewing_type: 'Pourover',          // Hario Switch
    buy_again: null,                   // untasted
    rating: null,                      // untasted
    notes: null,
    flavor_notes: [] as string[],
    metadata: { process: f.process, variety: f.variety, caffeine: '4', source: DIAL_IN_SOURCE },
    share_code: opts.shareCode,
    canonical_slug: slugFor(f),
    logged_at: opts.loggedAt,
    updated_at: opts.now,
  }
}

export interface JournalRow {
  coffee_name: string | null
  roaster_name: string | null
  origin_country: string | null
  rating: number | string | null
  metadata: Record<string, unknown> | null
}

const blank = (v: unknown) => v === null || v === undefined || (typeof v === 'string' && ['', 'unknown', 'na'].includes(v.trim().toLowerCase()))

/**
 * Fill details the dial-in learned after the entry was made (e.g. the info
 * sheet scanned after a mid-session save). Only for entries the dial-in made
 * that are still untasted, and only blank fields: nothing the user typed is
 * ever overwritten. Returns null when there's nothing to change.
 */
export function fillBlankJournalFields(row: JournalRow, rec: DialInRecord, now: string) {
  if (row.metadata?.source !== DIAL_IN_SOURCE || row.rating !== null) return null
  const f = fields(rec)
  const next = {
    coffee_name: blank(row.coffee_name) && f.coffeeName !== 'unknown' ? f.coffeeName : row.coffee_name ?? 'unknown',
    roaster_name: blank(row.roaster_name) && f.roasterName !== 'unknown' ? f.roasterName : row.roaster_name ?? 'unknown',
    origin_country: blank(row.origin_country) && f.origin !== 'unknown' ? f.origin : row.origin_country ?? 'unknown',
    metadata: {
      ...row.metadata,
      process: blank(row.metadata?.process) ? f.process : row.metadata?.process,
      variety: blank(row.metadata?.variety) ? f.variety : row.metadata?.variety,
    },
  }
  const changed = next.coffee_name !== row.coffee_name || next.roaster_name !== row.roaster_name || next.origin_country !== row.origin_country ||
    next.metadata.process !== row.metadata?.process || next.metadata.variety !== row.metadata?.variety
  if (!changed) return null
  const slug = slugFor({
    coffeeName: next.coffee_name, roasterName: next.roaster_name, origin: next.origin_country,
    variety: (next.metadata.variety as string | null) ?? null, process: (next.metadata.process as string | null) ?? null,
  })
  return { ...next, canonical_slug: slug, updated_at: now }
}
