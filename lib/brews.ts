// Brew history: how each coffee was brewed, how it tasted and what to try next.
// Pure helpers shared by the server, the coffee page and the Claude connector.

export const BREW_TOTAL_MAX = 5000
/** Newest brews loaded for one coffee. */
export const BREW_LIST_MAX = 200

export const BREW_TEXT_MAX = {
  method: 60, grinder: 60, grind_setting: 40, taste: 500, next_try: 300, notes: 1000,
} as const

export interface BrewFields {
  brewed_on: string               // "YYYY-MM-DD", the user's own day
  method: string | null           // brewer, e.g. "V60"
  grinder: string | null          // a setting only means something on its own grinder
  grind_setting: string | null    // text: "6.2", "0.6.5", "22 clicks"
  dose_g: number | null
  water_g: number | null
  yield_g: number | null          // weight of the drink
  temp_c: number | null
  time_s: number | null
  tds: number | null
  extraction: number | null
  rating: number | null           // 1–10 in halves, like the journal
  taste: string | null
  next_try: string | null
  notes: string | null
}

export type BrewSource = 'app' | 'claude'
export interface Brew extends BrewFields {
  id: string
  entry_id: string
  created_at: string
  source: BrewSource
  /** The extraction was worked out from TDS, dose and yield. */
  extraction_calculated: boolean
}

export const BREW_COLUMNS =
  'id, entry_id, created_at, source, brewed_on, method, grinder, grind_setting, dose_g, water_g, yield_g, temp_c, time_s, tds, extraction, rating, taste, next_try, notes'

type TextField = keyof typeof BREW_TEXT_MAX
const TEXT_LABEL: Record<TextField, string> = {
  method: 'Brewer', grinder: 'Grinder', grind_setting: 'Grind setting', taste: 'Taste', next_try: 'Next time', notes: 'Notes',
}
export const TEXT_FIELDS = Object.keys(BREW_TEXT_MAX) as TextField[]

const NUMBER_FIELD = {
  dose_g: { label: 'Dose', max: 500, dp: 2, unit: 'g' },
  water_g: { label: 'Water', max: 5000, dp: 2, unit: 'g' },
  yield_g: { label: 'Yield', max: 5000, dp: 2, unit: 'g' },
  tds: { label: 'TDS', max: 30, dp: 2, unit: '%' },
  extraction: { label: 'Extraction', max: 40, dp: 2, unit: '%' },
} as const
type NumberField = keyof typeof NUMBER_FIELD
export const NUMBER_FIELDS = Object.keys(NUMBER_FIELD) as NumberField[]
export const BREW_FIELDS = ['brewed_on', ...TEXT_FIELDS, ...NUMBER_FIELDS, 'temp_c', 'time_s', 'rating'] as const

const TIME_MAX_S = 172_800   // 48 hours, for cold brew

const round = (n: number, dp: number) => Math.round((n + Number.EPSILON) * 10 ** dp) / 10 ** dp

/** A plain number, with an optional unit after it ("15 g", "1.35%", "20,5"). NaN if it isn't one. */
function toNumber(v: unknown, units: RegExp): number {
  if (typeof v === 'number') return v
  if (typeof v !== 'string') return NaN
  const s = v.trim().toLowerCase().replace(units, '').trim()
  // "1,000" could mean a thousand or one, so three digits after a comma is refused.
  return /^\d{1,6}(\.\d{1,6}|,\d{1,2})?$|^\.\d{1,6}$/.test(s) ? Number(s.replace(',', '.')) : NaN
}

/** Water temperature in °C. Accepts °F: anything over 100 must be Fahrenheit. */
export function parseTemp(v: unknown): number {
  const fahrenheit = typeof v === 'string' && /f\s*$/i.test(v)
  const n = toNumber(v, /\s*°?\s*[cf]?$/)
  return round(fahrenheit || n > 100 ? (n - 32) * 5 / 9 : n, 1)
}

/** Seconds, from a number or "2:45", "1:02:03", "165", "165s", "2m 45s", "12h". */
export function parseTime(v: unknown): number {
  if (typeof v === 'number') return Math.round(v)
  if (typeof v !== 'string') return NaN
  const s = v.trim().toLowerCase()
  const clock = /^(?:(\d{1,2}):)?(\d{1,4}):([0-5]\d)$/.exec(s)
  if (clock) {
    if (clock[1] !== undefined && Number(clock[2]) > 59) return NaN
    return Number(clock[1] ?? 0) * 3600 + Number(clock[2]) * 60 + Number(clock[3])
  }
  const words = /^(?:(\d{1,2})\s*h(?:(?:ou)?rs?)?)?\s*(?:(\d{1,4})\s*m(?:in(?:ute)?s?)?)?\s*(?:(\d{1,6})\s*s(?:ec(?:ond)?s?)?)?$/.exec(s)
  if (words && (words[1] || words[2] || words[3])) {
    return Number(words[1] ?? 0) * 3600 + Number(words[2] ?? 0) * 60 + Number(words[3] ?? 0)
  }
  return /^\d{1,6}$/.test(s) ? Number(s) : NaN
}

export function isDay(v: unknown): v is string {
  if (typeof v !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return false
  const d = new Date(`${v}T00:00:00Z`)
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === v
}

const blank = (v: unknown) => v === undefined || v === null || (typeof v === 'string' && v.trim() === '')

/** One line of text. Control characters and unpaired surrogates can't be stored or shown. */
export const cleanLine = (v: string) =>
  v.toWellFormed().replace(/[\p{Cc}\u2028\u2029\u202a-\u202e\u2066-\u2069]+/gu, ' ').replace(/\s+/g, ' ').trim()

/** Nothing but a date says nothing about a brew. */
export const isEmptyBrew = (f: Partial<BrewFields>) => BREW_FIELDS.every(k => k === 'brewed_on' || (f[k] ?? null) === null)

export type Checked<T> = { ok: true; value: T } | { ok: false; error: string }

/**
 * Check only the fields that were given; blank clears a field. Anything out of
 * range is refused with a reason rather than quietly changed, since a wrong
 * number here becomes a wrong starting point later.
 */
export function checkBrewPatch(input: unknown, now: Date = new Date()): Checked<Partial<BrewFields>> {
  if (typeof input !== 'object' || input === null || Array.isArray(input)) return { ok: false, error: 'Invalid brew.' }
  const raw = input as Record<string, unknown>
  const out: Partial<BrewFields> = {}
  const fail = (error: string) => ({ ok: false as const, error })
  const given = (k: string) => Object.hasOwn(raw, k) && raw[k] !== undefined

  if (given('brewed_on')) {
    // A day of slack, because the user may be ahead of the server's clock.
    const latest = new Date(now.getTime() + 86_400_000).toISOString().slice(0, 10)
    if (!isDay(raw.brewed_on) || raw.brewed_on < '2000-01-01') return fail('Enter the brew date as YYYY-MM-DD.')
    if (raw.brewed_on > latest) return fail("The brew date can't be in the future.")
    out.brewed_on = raw.brewed_on
  }
  for (const k of TEXT_FIELDS) {
    if (!given(k)) continue
    if (blank(raw[k])) { out[k] = null; continue }
    const v = raw[k]
    if (typeof v !== 'string' && typeof v !== 'number') return fail(`${TEXT_LABEL[k]} must be text.`)
    const s = cleanLine(String(v))
    if ([...s].length > BREW_TEXT_MAX[k]) return fail(`${TEXT_LABEL[k]}: keep it under ${BREW_TEXT_MAX[k]} characters.`)
    out[k] = s || null
  }
  for (const k of NUMBER_FIELDS) {
    if (!given(k)) continue
    if (blank(raw[k])) { out[k] = null; continue }
    const { label, max, dp, unit } = NUMBER_FIELD[k]
    const n = round(toNumber(raw[k], unit === '%' ? /\s*%$/ : /\s*(g|ml|grams?)$/), dp)
    if (!(n > 0 && n <= max)) return fail(`${label} must be a number up to ${max} ${unit}.`)
    out[k] = n
  }
  if (given('temp_c')) {
    const n = blank(raw.temp_c) ? null : parseTemp(raw.temp_c)
    if (n !== null && !(n >= 0 && n <= 100)) return fail('Temperature must be between 0 and 100 °C.')
    out.temp_c = n
  }
  if (given('time_s')) {
    const n = blank(raw.time_s) ? null : parseTime(raw.time_s)
    if (n !== null && !(n > 0 && n <= TIME_MAX_S)) return fail('Enter the brew time like 2:45.')
    out.time_s = n
  }
  if (given('rating')) {
    const n = blank(raw.rating) ? null : toNumber(raw.rating, /\s*\/\s*10$/)
    if (n !== null && !(n >= 1 && n <= 10)) return fail('Score must be between 1 and 10.')
    out.rating = n === null ? null : Math.round(n * 2) / 2
  }
  return { ok: true, value: out }
}

/** A new brew. `today` is used when no date is given. */
export function checkNewBrew(input: unknown, today: string, now: Date = new Date()): Checked<Partial<BrewFields> & { brewed_on: string }> {
  const r = checkBrewPatch(input, now)
  if (!r.ok) return r
  if (isEmptyBrew(r.value)) return { ok: false, error: 'Add at least one detail, such as the grind or how it tasted.' }
  return { ok: true, value: { ...r.value, brewed_on: r.value.brewed_on ?? today } }
}

const num = (v: unknown) => {
  const n = typeof v === 'number' ? v : typeof v === 'string' && v !== '' ? Number(v) : NaN
  return Number.isFinite(n) ? n : null
}
const str = (v: unknown) => (typeof v === 'string' && v ? v : null)

/** Extraction yield (%) = TDS × drink weight ÷ dose. */
export function extractionFrom(tds: number | null, yieldG: number | null, doseG: number | null): number | null {
  if (!tds || !yieldG || !doseG) return null
  const e = round(tds * yieldG / doseG, 2)
  return e > 0 && e <= 40 ? e : null
}

/** Newest first: by brew date, then by when it was saved. */
export const newestFirst = (a: Brew, b: Brew) =>
  b.brewed_on.localeCompare(a.brewed_on) || Date.parse(b.created_at) - Date.parse(a.created_at)

export function toBrews(rows: Record<string, unknown>[] | null): Brew[] {
  return (rows ?? []).filter(r => typeof r.id === 'string' && typeof r.entry_id === 'string' && isDay(r.brewed_on)).map(r => {
    const tds = num(r.tds), yield_g = num(r.yield_g), dose_g = num(r.dose_g), given = num(r.extraction)
    const extraction = given ?? extractionFrom(tds, yield_g, dose_g)
    return {
      id: r.id as string, entry_id: r.entry_id as string, created_at: String(r.created_at ?? ''),
      source: (r.source === 'claude' ? 'claude' : 'app') as BrewSource,
      brewed_on: r.brewed_on as string,
      method: str(r.method), grinder: str(r.grinder), grind_setting: str(r.grind_setting),
      dose_g, water_g: num(r.water_g), yield_g, temp_c: num(r.temp_c), time_s: num(r.time_s),
      tds, extraction, extraction_calculated: given === null && extraction !== null,
      rating: num(r.rating), taste: str(r.taste), next_try: str(r.next_try), notes: str(r.notes),
    }
  }).sort(newestFirst)
}

/** The highest-scored brew; the most recent of equals. Expects newest first. */
export function bestBrew(brews: Brew[]): Brew | null {
  return brews.reduce<Brew | null>((best, b) => (b.rating !== null && (best === null || b.rating > best.rating!) ? b : best), null)
}

export function formatTime(s: number): string {
  const p = (n: number) => String(n).padStart(2, '0')
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60)
  return h ? `${h}:${p(m)}:${p(s % 60)}` : `${m}:${p(s % 60)}`
}

/** "K-Ultra 6.2 · 15 g : 240 g (1:16) · 94°C / 201°F · 2:45" */
export function brewSpecs(b: BrewFields): string {
  const liquid = b.water_g ?? b.yield_g
  const parts = [
    [b.grinder, b.grind_setting].filter(Boolean).join(' '),
    b.dose_g !== null && liquid !== null
      ? `${b.dose_g} g : ${liquid} g${b.water_g === null ? ' out' : ''} (1:${round(liquid / b.dose_g, 1)})`
      : b.dose_g !== null ? `${b.dose_g} g coffee` : liquid !== null ? `${liquid} g ${b.water_g === null ? 'out' : 'water'}` : '',
    b.temp_c !== null ? `${b.temp_c}°C / ${Math.round(b.temp_c * 9 / 5 + 32)}°F` : '',
    b.time_s !== null ? formatTime(b.time_s) : '',
    b.tds !== null ? `${b.tds}% TDS` : '',
    b.extraction !== null ? `${b.extraction}% extraction` : '',
  ]
  return parts.filter(Boolean).join(' · ')
}

const norm = (s: string | null | undefined) => (s ?? '').replace(/\s+/g, ' ').trim().toLowerCase()

/**
 * Two entries for the same coffee share a history. The journal stores a missing
 * name as "unknown", and those are never assumed to be the same coffee.
 * Mirrors keep_brews_of_deleted_entry() in the database.
 */
export function sameCoffee(
  a: { coffee_name: string | null; roaster_name: string | null },
  b: { coffee_name: string | null; roaster_name: string | null },
): boolean {
  const name = norm(a.coffee_name)
  return name !== '' && name !== 'unknown' && name === norm(b.coffee_name) && norm(a.roaster_name) === norm(b.roaster_name)
}
