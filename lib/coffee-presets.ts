// Shared coffee presets (table coffee_presets): coffees anyone approved can
// find from the log form's Name box. Picking one fills in the bag details.
import { isBlank, type MergeBase } from '@/lib/entry-merge'

export interface CoffeePreset {
  id: string
  collection: string
  sort_order: number
  coffee_name: string
  roaster_name: string
  origin_countries: string[]
  varieties: string[]
  processes: string[]
  flavor_notes: string[]
  notes: string
}

export const PRESET_COLLECTION_LABEL: Record<string, string> = {
  'pgh-26': "PGH '26 Advent",
}

export const presetCollectionLabel = (collection: string) =>
  PRESET_COLLECTION_LABEL[collection] ?? 'Preset'

// Lower case; quotes, dashes and other punctuation become spaces, so
// "PGH '26 - Day 04" and "pgh 26 day 4" read the same. Day numbers lose
// their leading zero.
export function normalizeForSearch(s: string): string {
  return s
    .toLowerCase()
    .normalize('NFKD').replace(/[̀-ͯ]/g, '')
    .replace(/['‘’"“”]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .replace(/\bday\s*0*(\d+)/g, 'day $1')
    .trim()
}

// Only the preset's name is searched (e.g. "PGH '26 - Day 04"). Matching on
// the roaster or the coffee's own name would reveal which day is which, so
// the Advent coffees stay a surprise until picked.
const haystack = (p: CoffeePreset) => ` ${normalizeForSearch(p.coffee_name)} `

const dayOf = (p: CoffeePreset) => {
  const m = /\bday\s*0*(\d+)/i.exec(p.coffee_name)
  return m ? Number(m[1]) : null
}

/**
 * Presets matching what's typed in the Name box, best first.
 * - "day 4" / "day 04" finds that day (and, while still typing "day 2",
 *   days 20-25 as well); an exact day comes first.
 * - Every other word must appear in the name ("pgh", "26").
 */
export function matchPresets(term: string, presets: CoffeePreset[], limit = 25): CoffeePreset[] {
  const q = normalizeForSearch(term)
  if (q.length < 2) return []
  const dayMatch = /\bday (\d+)\b/.exec(q)
  const wantDay = dayMatch ? dayMatch[1] : null
  const rest = (wantDay ? q.replace(dayMatch![0], ' ') : q).split(' ').filter(Boolean)

  const hits = presets.filter(p => {
    if (wantDay !== null) {
      const d = dayOf(p)
      if (d === null || !String(d).startsWith(wantDay)) return false
    }
    const h = haystack(p)
    return rest.every(w => h.includes(w))
  })

  const exactDay = (p: CoffeePreset) => (wantDay !== null && dayOf(p) === Number(wantDay) ? 0 : 1)
  return hits
    .sort((a, b) => exactDay(a) - exactDay(b) || a.collection.localeCompare(b.collection) || a.sort_order - b.sort_order)
    .slice(0, limit)
}

/** Notes after picking a preset: the preset's details, keeping anything already written. */
export function mergePresetNotes(current: string, presetNotes: string): string {
  const cur = current.trim()
  const add = presetNotes.trim()
  if (!add) return current
  if (!cur) return add
  if (cur.includes(add)) return current
  return `${cur}\n\n${add}`
}

/**
 * The form after picking a preset. The name becomes the preset's; every other
 * field is filled only if it's empty, or still holds exactly what the
 * previously picked preset put there (so switching Day 04 -> Day 05 swaps the
 * details). Anything the user typed themselves is kept. Score, buy-again and
 * impressions aren't touched at all.
 */
export function applyPresetToBase(cur: MergeBase, p: CoffeePreset, last: CoffeePreset | null): MergeBase {
  const sameList = (a: string[], b: string[] | undefined) =>
    !!b && a.length === b.length && a.every((x, i) => x.trim().toLowerCase() === (b[i] ?? '').trim().toLowerCase())
  const list = (now: string[], prev: string[] | undefined, next: string[]) =>
    now.filter(x => !isBlank(x)).length === 0 || sameList(now, prev) ? [...next] : now
  const text = (now: string, prev: string | undefined, next: string) =>
    isBlank(now) || (prev !== undefined && now.trim().toLowerCase() === prev.trim().toLowerCase()) ? next : now

  let notes = cur.notes
  const lastNotes = last?.notes.trim()
  if (lastNotes && notes.includes(lastNotes)) notes = notes.replace(lastNotes, '').replace(/\n{3,}/g, '\n\n').trim()

  return {
    coffeeName: p.coffee_name,
    roasterName: text(cur.roasterName, last?.roaster_name, p.roaster_name),
    origins: list(cur.origins, last?.origin_countries, p.origin_countries),
    varieties: list(cur.varieties, last?.varieties, p.varieties),
    processes: list(cur.processes, last?.processes, p.processes),
    flavorNotes: list(cur.flavorNotes, last?.flavor_notes, p.flavor_notes),
    notes: mergePresetNotes(notes, p.notes),
  }
}
