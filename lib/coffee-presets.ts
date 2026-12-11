// Shared coffee presets (table coffee_presets): coffees anyone approved can
// find from the log form's Name box. Picking one fills in the bag details.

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

const haystack = (p: CoffeePreset) =>
  ` ${normalizeForSearch([p.coffee_name, p.roaster_name, p.notes.split('\n')[0] ?? ''].join(' '))} `

const dayOf = (p: CoffeePreset) => {
  const m = /\bday\s*0*(\d+)/i.exec(p.coffee_name)
  return m ? Number(m[1]) : null
}

/**
 * Presets matching what's typed in the Name box, best first.
 * - "day 4" / "day 04" finds that day (and, while still typing "day 2",
 *   days 20-25 as well); an exact day comes first.
 * - Every other word must appear in the name, roaster or the coffee's own
 *   name (the first line of its notes), e.g. "colombino", "las lajas".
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
