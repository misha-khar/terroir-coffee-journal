// Brewers Cup dial-in helper for the Hario Switch (admin-only Train tool).
//
// Encodes the "Hario Switch Recipe Decision Tree" as plain data and pure
// functions: no AI, no database. Every change the helper suggests carries the
// rule it came from, so the reasoning is always visible and testable.
//
// Grind settings are 1Zpresso K-Ultra "rotation.number.tick" (e.g. 0.6.5).
// One tick is one click; 10 clicks per number, 10 numbers per rotation.
// Internally a setting is a click count (0.6.5 = 65), and every move is in
// clicks, so the same moves work after calibrating a different grinder.

import { flavorWheel, type FlavorNode } from '@/lib/flavor-wheel'

// ── Grind ───────────────────────────────────────────────────────────────────

export const CLICKS_PER_NUMBER = 10
export const CLICKS_PER_ROTATION = 100
const GRIND_RE = /^\s*(\d{1,2})\.(\d)\.(\d)\s*$/

/** "0.6.5" → 65 clicks; null if it isn't a K-Ultra setting. */
export function parseGrind(s: string): number | null {
  const m = GRIND_RE.exec(s)
  if (!m) return null
  return Number(m[1]) * CLICKS_PER_ROTATION + Number(m[2]) * CLICKS_PER_NUMBER + Number(m[3])
}

/** 65 → "0.6.5". Negative counts clamp to 0.0.0. */
export function formatGrind(clicks: number): string {
  const c = Math.max(0, Math.round(clicks))
  return `${Math.floor(c / CLICKS_PER_ROTATION)}.${Math.floor((c % CLICKS_PER_ROTATION) / CLICKS_PER_NUMBER)}.${c % CLICKS_PER_NUMBER}`
}

/** "3 clicks finer" / "2 clicks coarser". Finer = fewer clicks. */
export function describeClicks(delta: number): string {
  const n = Math.abs(delta)
  if (n === 0) return 'same grind'
  return `${n} click${n === 1 ? '' : 's'} ${delta < 0 ? 'finer' : 'coarser'}`
}

// ── Time ────────────────────────────────────────────────────────────────────

/** 125 → "2:05". */
export function formatTime(seconds: number): string {
  const s = Math.max(0, Math.round(seconds))
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

/** "2:05" or "125" → 125; null when unreadable. */
export function parseTime(s: string): number | null {
  const t = s.trim()
  if (/^\d{1,3}$/.test(t)) return Number(t)
  const m = /^(\d{1,2}):([0-5]\d)$/.exec(t)
  return m ? Number(m[1]) * 60 + Number(m[2]) : null
}

// ── Recipe ──────────────────────────────────────────────────────────────────

export interface Recipe {
  doseG: number
  waterG: number
  tempC: number
  grindClicks: number
  bloomG: number      // first pour, valve open
  closeAtS: number    // close the valve
  pourEndS: number    // second pour finished (to waterG)
  openAtS: number     // open the valve to drain
}

export const BASE_RECIPE: Recipe = {
  doseG: 15, waterG: 240, tempC: 94, grindClicks: 65,
  bloomG: 50, closeAtS: 45, pourEndS: 65, openAtS: 120,
}

/** Total time target: drain finished 2:45–3:15 with the valve opened at 2:00. */
export const DRAIN_TARGET = { minS: 45, maxS: 75 } as const
/** Finished before 2:40 / after 3:20 with the 2:00 open: clearly off. */
export const DRAIN_LIMIT = { fastBelowS: 40, slowAboveS: 80 } as const

export const TEMP_MIN_C = 85
export const TEMP_MAX_C = 98         // the event tap reaches 96–98.5 °C
export const EVENT_TAP_MIN_C = 96
export const TDS_LIMIT = 2.0
export const MIN_CUP_ML = 120
export const SAFE_GRIND_MIN = 20     // below 0.2.0 isn't a filter grind

const clampTemp = (t: number) => Math.min(TEMP_MAX_C, Math.max(TEMP_MIN_C, t))
const clampGrind = (c: number) => Math.max(SAFE_GRIND_MIN, Math.round(c))

// ── Coffee profile ──────────────────────────────────────────────────────────

export type Process = 'washed' | 'honey' | 'natural' | 'anaerobic'
export type Density = 'dense' | 'medium' | 'soft'
export type Roast = 'very_light' | 'light' | 'medium'
export type DensityLever = 'auto' | 'grind' | 'temp'

export const PROCESS_LABEL: Record<Process, string> = {
  washed: 'Washed', honey: 'Honey', natural: 'Natural', anaerobic: 'Anaerobic / co-ferment / carbonic',
}
export const DENSITY_LABEL: Record<Density, string> = {
  dense: 'Dense (1,900 m+, Gesha, SL28/34, Ethiopian landrace)',
  medium: 'Medium (1,400–1,900 m)',
  soft: 'Soft (under 1,400 m, low-grown Brazil Bourbon/Caturra)',
}
export const ROAST_LABEL: Record<Roast, string> = {
  very_light: 'Very light', light: 'Light', medium: 'Medium',
}

export interface CoffeeProfile {
  process: Process
  density: Density
  roast: Roast
  roastedDaysAgo: number | null
}

export interface BuildOptions {
  densityLever?: DensityLever
  providedWater?: boolean     // practising with the event's 85 TDS water
}

/** Step 1: process sets temperature, grind and valve-open time. */
export const PROCESS_TABLE: Record<Process, { tempC: number; grind: string; openAtS: number }> = {
  washed:    { tempC: 95, grind: '0.6.2', openAtS: 120 },
  honey:     { tempC: 94, grind: '0.6.5', openAtS: 120 },
  natural:   { tempC: 93, grind: '0.6.7', openAtS: 120 },
  anaerobic: { tempC: 91, grind: '0.7.0', openAtS: 105 },
}

/** Step 1 grind moves this many clicks or more → density uses temperature instead. */
export const LARGE_GRIND_MOVE = 5

export type ChangeSource = 'process' | 'density' | 'roast' | 'freshness' | 'water'
export interface Change { source: ChangeSource; text: string }

export interface Brew1Plan {
  recipe: Recipe
  changes: Change[]
  densityLeverUsed: 'grind' | 'temp' | null
}

/** Brew 1: base recipe adjusted by process → density → roast (steps 1–3). */
export function buildBrew1(profile: CoffeeProfile, opts: BuildOptions = {}): Brew1Plan {
  const r: Recipe = { ...BASE_RECIPE }
  const changes: Change[] = []

  const p = PROCESS_TABLE[profile.process]
  const pGrind = parseGrind(p.grind)!
  const step1Move = pGrind - BASE_RECIPE.grindClicks
  r.tempC = p.tempC
  r.grindClicks = pGrind
  r.openAtS = p.openAtS
  changes.push({
    source: 'process',
    text: `${PROCESS_LABEL[profile.process]}: ${p.tempC} °C, ${p.grind}` +
      (p.openAtS !== BASE_RECIPE.openAtS ? `, open the valve at ${formatTime(p.openAtS)}` : ''),
  })

  let densityLeverUsed: Brew1Plan['densityLeverUsed'] = null
  if (profile.density !== 'medium') {
    const lever = opts.densityLever && opts.densityLever !== 'auto'
      ? opts.densityLever
      : Math.abs(step1Move) >= LARGE_GRIND_MOVE ? 'temp' : 'grind'
    densityLeverUsed = lever
    const dense = profile.density === 'dense'
    const label = dense ? 'Dense' : 'Soft'
    const why = opts.densityLever && opts.densityLever !== 'auto'
      ? ''
      : lever === 'temp' ? ' (temperature, because step 1 already moved the grind a lot)' : ''
    if (lever === 'grind') {
      const d = dense ? -3 : 3
      r.grindClicks += d
      changes.push({ source: 'density', text: `${label} coffee: ${describeClicks(d)}${why}` })
    } else {
      const d = dense ? 1 : -1
      r.tempC += d
      changes.push({ source: 'density', text: `${label} coffee: ${d > 0 ? '+' : '−'}1 °C${why}` })
    }
  }

  if (profile.roast === 'very_light') {
    r.tempC += 1
    r.grindClicks -= 2
    changes.push({ source: 'roast', text: 'Very light roast: +1 °C and 2 clicks finer' })
  } else if (profile.roast === 'medium') {
    r.tempC -= 1
    changes.push({ source: 'roast', text: 'Medium roast: −1 °C' })
  }

  if (profile.roastedDaysAgo !== null && profile.roastedDaysAgo >= 0 && profile.roastedDaysAgo <= 5) {
    r.bloomG = 60
    r.closeAtS = 50
    changes.push({ source: 'freshness', text: `Roasted ${profile.roastedDaysAgo} day${profile.roastedDaysAgo === 1 ? '' : 's'} ago: first pour 60 g, close at 0:50` })
  }

  if (opts.providedWater) {
    r.grindClicks -= 2
    changes.push({ source: 'water', text: 'Event water (85 TDS): 2 clicks finer' })
  }

  r.tempC = clampTemp(r.tempC)
  r.grindClicks = clampGrind(r.grindClicks)
  return { recipe: r, changes, densityLeverUsed }
}

// ── Inference from bag / info-sheet details (suggestions; the user confirms) ──

const has = (list: string[], re: RegExp) => list.some(s => re.test(s.toLowerCase()))

/** Process text from a bag → table row. Experimental processes win over the base process. */
export function inferProcess(processes: string[]): Process | null {
  const l = processes.map(s => s.toLowerCase())
  if (has(l, /anaerob|co-?ferment|carbonic|thermal shock|infused|yeast|koji|mosto|lactic|experimental|double ferment/)) return 'anaerobic'
  if (has(l, /honey|pulped natural|semi-?dry/)) return 'honey'
  if (has(l, /\bnatural\b|dry[- ]process|sun[- ]dried/)) return 'natural'
  if (has(l, /wash|wet[- ]process/)) return 'washed'
  return null
}

/** Altitude text ("1,950–2,100 masl", "1900m") → metres (midpoint of a range). */
export function parseAltitude(s: string | null | undefined): number | null {
  if (!s) return null
  const nums = (s.replace(/(\d),(\d{3})/g, '$1$2').match(/\d{3,4}/g) ?? []).map(Number).filter(n => n >= 200 && n <= 3000)
  if (nums.length === 0) return null
  const pair = nums.slice(0, 2)
  return Math.round(pair.reduce((a, b) => a + b, 0) / pair.length)
}

export interface DensityGuess { density: Density; reason: string }

/** Step 2 bands. Variety rules first; altitude decides the rest. */
export function inferDensity(input: { altitudeM: number | null; varieties: string[]; origins: string[] }): DensityGuess | null {
  const v = input.varieties.map(s => s.toLowerCase())
  const o = input.origins.map(s => s.toLowerCase())
  if (has(v, /gesha|geisha|\bsl[- ]?(28|34)\b|landrace|heirloom|741\d\d|kurume|wolisho|dega/)) {
    return { density: 'dense', reason: 'Variety is a dense type (Gesha, SL28/34 or Ethiopian landrace)' }
  }
  if (o.some(x => x.includes('ethiopia')) && v.length === 0 && (input.altitudeM === null || input.altitudeM >= 1400)) {
    return { density: 'dense', reason: 'Ethiopian, most likely landrace varieties' }
  }
  const a = input.altitudeM
  if (a !== null) {
    if (a >= 1900) return { density: 'dense', reason: `Grown at ${a.toLocaleString('en-US')} m (1,900 m or higher)` }
    if (a < 1400) return { density: 'soft', reason: `Grown at ${a.toLocaleString('en-US')} m (under 1,400 m)` }
    return { density: 'medium', reason: `Grown at ${a.toLocaleString('en-US')} m (1,400–1,900 m)` }
  }
  if (o.some(x => x.includes('brazil')) && has(v, /bourbon|caturra|catuai|mundo novo/)) {
    return { density: 'soft', reason: 'Brazil Bourbon/Caturra, usually low-grown' }
  }
  return null
}

/** Roast level text → band. Dark roasts use the medium row (the closest the tree has). */
export function inferRoast(s: string | null | undefined): Roast | null {
  if (!s) return null
  const t = s.toLowerCase()
  if (/very light|extra light|ultra light|nordic|cinnamon/.test(t)) return 'very_light'
  if (/medium[- ]light|light[- ]medium/.test(t)) return 'light'
  if (/medium|dark|city\+|full city/.test(t)) return 'medium'
  if (/light/.test(t)) return 'light'
  return null
}

/** Whole days from roast date (YYYY-MM-DD) to today; null if invalid or in the future. */
export function daysSince(dateIso: string | null | undefined, today: Date = new Date()): number | null {
  if (!dateIso || !/^\d{4}-\d{2}-\d{2}$/.test(dateIso)) return null
  const d = Date.parse(`${dateIso}T00:00:00Z`)
  if (Number.isNaN(d)) return null
  const t = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate())
  const days = Math.round((t - d) / 86_400_000)
  return days >= 0 ? days : null
}

// ── Next brew: one change at a time ─────────────────────────────────────────

export type Taste = 'good' | 'sour' | 'bitter' | 'flat' | 'muddy' | 'light_body' | 'falls_apart'

export const TASTE_LABEL: Record<Taste, string> = {
  good: 'Tastes good',
  sour: 'Sour or sharp',
  bitter: 'Bitter or drying',
  flat: 'Flat or dull',
  muddy: 'Muddy or unclear',
  light_body: 'Body too light',
  falls_apart: 'Falls apart as it cools',
}

type Fix =
  | { kind: 'grind'; clicks: number }
  | { kind: 'temp'; delta: number }
  | { kind: 'open'; delta: number }
  | { kind: 'close'; delta: number }
  | { kind: 'water'; waterG: number }

/** Step 4: first fix, then "if still off". */
export const TASTE_TABLE: Record<Exclude<Taste, 'good'>, [Fix, Fix]> = {
  sour:        [{ kind: 'grind', clicks: -3 }, { kind: 'temp', delta: 1 }],
  bitter:      [{ kind: 'grind', clicks: 3 },  { kind: 'open', delta: -15 }],
  flat:        [{ kind: 'temp', delta: 2 },    { kind: 'grind', clicks: -2 }],
  muddy:       [{ kind: 'grind', clicks: 3 },  { kind: 'open', delta: -15 }],
  light_body:  [{ kind: 'close', delta: -10 }, { kind: 'water', waterG: 230 }],
  falls_apart: [{ kind: 'grind', clicks: 2 },  { kind: 'temp', delta: -1 }],
}

export interface BrewLog {
  recipe: Recipe
  drainEndS: number | null   // clock time the drain finished (from 0:00)
  taste: Taste | null
  tds: number | null         // %
  beverageG: number | null
  /** The change that was suggested after this brew (filled in by the session). */
  next?: NextStep | null
  /** False when this brew's recipe was overridden by hand instead of following the suggestion. */
  followed?: boolean
}

export type NextKind = 'drain' | 'taste' | 'keep'
export interface NextStep {
  kind: NextKind
  /** Which taste row and which column (1 = first fix, 2 = if still off). */
  taste?: Exclude<Taste, 'good'>
  level?: 1 | 2
  change: string           // the one change, in words
  why: string
  notes: string[]          // extra observations (not changes)
  recipe: Recipe
}

export type DrainVerdict = 'fast' | 'borderline_fast' | 'on_target' | 'borderline_slow' | 'slow'

/** Drain length measured from when the valve opened. */
export function drainVerdict(recipe: Recipe, drainEndS: number): { verdict: DrainVerdict; drainS: number } {
  const drainS = drainEndS - recipe.openAtS
  const verdict: DrainVerdict =
    drainS < DRAIN_LIMIT.fastBelowS ? 'fast'
      : drainS < DRAIN_TARGET.minS ? 'borderline_fast'
        : drainS <= DRAIN_TARGET.maxS ? 'on_target'
          : drainS <= DRAIN_LIMIT.slowAboveS ? 'borderline_slow' : 'slow'
  return { verdict, drainS }
}

/** Step 5: how many clicks the drain asks for (3–5, more the further off). */
export function drainClicks(drainS: number): number {
  if (drainS < DRAIN_LIMIT.fastBelowS) return drainS < 30 ? -5 : drainS < 35 ? -4 : -3
  if (drainS > DRAIN_LIMIT.slowAboveS) return drainS > 90 ? 5 : drainS > 85 ? 4 : 3
  return 0
}

function applyFix(r: Recipe, fix: Fix): { recipe: Recipe; text: string } {
  const n = { ...r }
  switch (fix.kind) {
    case 'grind': {
      n.grindClicks = clampGrind(r.grindClicks + fix.clicks)
      return { recipe: n, text: `Grind ${describeClicks(fix.clicks)}: ${formatGrind(r.grindClicks)} → ${formatGrind(n.grindClicks)}` }
    }
    case 'temp': {
      n.tempC = clampTemp(r.tempC + fix.delta)
      const capped = n.tempC !== r.tempC + fix.delta
      return { recipe: n, text: `Water ${fix.delta > 0 ? '+' : '−'}${Math.abs(fix.delta)} °C: ${r.tempC} → ${n.tempC} °C${capped ? ' (limit reached)' : ''}` }
    }
    case 'open': {
      n.openAtS = Math.max(r.pourEndS + 15, r.openAtS + fix.delta)
      return { recipe: n, text: `Open the valve ${Math.abs(fix.delta)} s earlier: ${formatTime(r.openAtS)} → ${formatTime(n.openAtS)}` }
    }
    case 'close': {
      n.closeAtS = Math.max(20, r.closeAtS + fix.delta)
      n.pourEndS = Math.max(n.closeAtS + 10, r.pourEndS + (n.closeAtS - r.closeAtS))
      return { recipe: n, text: `Close the valve ${Math.abs(fix.delta)} s earlier: ${formatTime(r.closeAtS)} → ${formatTime(n.closeAtS)} (finish pouring by ${formatTime(n.pourEndS)})` }
    }
    case 'water': {
      n.waterG = fix.waterG
      return { recipe: n, text: `Ratio ${r.doseG}:${fix.waterG} (was ${r.doseG}:${r.waterG})` }
    }
  }
}

const grindDir = (f: Fix) => (f.kind === 'grind' ? Math.sign(f.clicks) : 0)

/**
 * The single change for the next brew, from everything brewed so far.
 * Order: drain time (a grind fix) → taste table. If the drain points one way
 * and the taste the other, taste wins and the conflict is noted.
 * "If still off": the same problem straight after its first fix uses column 2.
 */
export function nextStep(brews: BrewLog[]): NextStep {
  const last = brews[brews.length - 1]
  if (!last) throw new Error('No brews yet')
  const r = last.recipe
  const notes: string[] = []

  const prev = brews.length >= 2 ? brews[brews.length - 2].next ?? null : null
  const taste = last.taste

  let drain: { verdict: DrainVerdict; drainS: number } | null = null
  if (last.drainEndS !== null) {
    drain = drainVerdict(r, last.drainEndS)
    if (drain.verdict === 'borderline_fast' || drain.verdict === 'borderline_slow') {
      notes.push(`Drain took ${drain.drainS} s from opening: borderline, so the grind stays and taste decides.`)
    }
  }

  if (last.tds !== null && last.tds > TDS_LIMIT) {
    notes.push(`TDS ${last.tds.toFixed(2)}% is over the ${TDS_LIMIT.toFixed(1)}% limit: add bypass water.`)
  }

  // A hand override means the last suggestion wasn't tested, so "if still off" doesn't apply.
  const overridden = last.followed === false && prev !== null
  const tasteFix = (t: Exclude<Taste, 'good'>): { level: 1 | 2; fix: Fix; cycled: boolean } => {
    const stillOff = !overridden && prev?.kind === 'taste' && prev.taste === t
    const level: 1 | 2 = stillOff && prev?.level === 1 ? 2 : 1
    return { level, fix: TASTE_TABLE[t][level - 1], cycled: stillOff && prev?.level === 2 }
  }

  const drainOff = drain && (drain.verdict === 'fast' || drain.verdict === 'slow')

  if (taste === 'good' || taste === null) {
    if (drainOff && taste === null) {
      const clicks = drainClicks(drain!.drainS)
      const { recipe, text } = applyFix(r, { kind: 'grind', clicks })
      return { kind: 'drain', change: text, why: drainWhy(drain!), notes, recipe }
    }
    if (drainOff) notes.push(`Drain took ${drain!.drainS} s from opening (target ${DRAIN_TARGET.minS}–${DRAIN_TARGET.maxS} s), but it tastes good: keep it and watch the next drain.`)
    return { kind: 'keep', change: 'Keep this recipe', why: taste === 'good' ? 'It tastes good: lock it in and repeat it.' : 'Record how it tastes to get a change.', notes, recipe: { ...r } }
  }

  const tf = tasteFix(taste)
  if (drainOff) {
    const clicks = drainClicks(drain!.drainS)
    const conflict = grindDir(tf.fix) !== 0 && grindDir(tf.fix) !== Math.sign(clicks)
    if (!conflict) {
      const { recipe, text } = applyFix(r, { kind: 'grind', clicks })
      if (tf.fix.kind !== 'grind') notes.push(`${TASTE_LABEL[taste]}: if it still is after this, the taste fix comes next.`)
      return { kind: 'drain', change: text, why: drainWhy(drain!), notes, recipe }
    }
    notes.push(`The drain (${drain!.drainS} s) points the other way from the taste: following the taste. Check the pour and filter for channelling.`)
  }

  if (tf.cycled) notes.push('Both fixes for this problem have been tried: starting the table again.')
  if (overridden && prev?.kind === 'taste' && prev.taste === taste) notes.push('You overrode the last suggestion, so this starts from the first fix again.')
  const { recipe, text } = applyFix(r, tf.fix)
  const col = tf.level === 1 ? 'first fix' : 'still off after the first fix'
  return {
    kind: 'taste', taste, level: tf.level, change: text,
    why: `${TASTE_LABEL[taste]}: ${col}.`, notes, recipe,
  }
}

function drainWhy(d: { verdict: DrainVerdict; drainS: number }): string {
  return d.verdict === 'fast'
    ? `Drained in ${d.drainS} s from opening (target ${DRAIN_TARGET.minS}–${DRAIN_TARGET.maxS} s): too fast, so grind finer first.`
    : `Drained in ${d.drainS} s from opening (target ${DRAIN_TARGET.minS}–${DRAIN_TARGET.maxS} s): too slow, so grind coarser first.`
}

// ── Manual overrides ────────────────────────────────────────────────────────

export type RecipeField = keyof Recipe

export const RECIPE_FIELDS: { key: RecipeField; label: string; unit: 'g' | 'c' | 'grind' | 'time' }[] = [
  { key: 'grindClicks', label: 'Grind', unit: 'grind' },
  { key: 'tempC', label: 'Water temperature', unit: 'c' },
  { key: 'doseG', label: 'Dose', unit: 'g' },
  { key: 'waterG', label: 'Water', unit: 'g' },
  { key: 'bloomG', label: 'First pour', unit: 'g' },
  { key: 'closeAtS', label: 'Close the valve', unit: 'time' },
  { key: 'pourEndS', label: 'Finish pouring', unit: 'time' },
  { key: 'openAtS', label: 'Open the valve', unit: 'time' },
]

export function formatField(key: RecipeField, v: number): string {
  const f = RECIPE_FIELDS.find(x => x.key === key)!
  return f.unit === 'grind' ? formatGrind(v) : f.unit === 'time' ? formatTime(v) : f.unit === 'c' ? `${v} °C` : `${v} g`
}

/** Parse what someone typed for a field ("0.6.2", "2:05", "94"); null if invalid. */
export function parseField(key: RecipeField, s: string): number | null {
  const f = RECIPE_FIELDS.find(x => x.key === key)!
  const t = s.trim()
  if (f.unit === 'grind') return parseGrind(t)
  if (f.unit === 'time') return parseTime(t)
  const n = Number(t.replace(/\s*(g|°?c)$/i, ''))
  if (!t || !Number.isFinite(n)) return null
  if (f.unit === 'c') return n >= TEMP_MIN_C && n <= 100 ? n : null
  return n > 0 && n <= 1000 ? Math.round(n * 10) / 10 : null
}

export interface FieldChange { key: RecipeField; label: string; from: string; to: string }

/** What differs between two recipes, in display order. */
export function recipeDiff(from: Recipe, to: Recipe): FieldChange[] {
  return RECIPE_FIELDS.filter(f => from[f.key] !== to[f.key])
    .map(f => ({ key: f.key, label: f.label, from: formatField(f.key, from[f.key]), to: formatField(f.key, to[f.key]) }))
}

/** Problems with a hand-edited recipe (the timeline must make sense). */
export function recipeProblems(r: Recipe): string[] {
  const p: string[] = []
  if (r.bloomG > r.waterG) p.push('The first pour is more than the total water.')
  if (r.closeAtS > r.pourEndS) p.push('Close the valve before you finish pouring.')
  if (r.pourEndS > r.openAtS) p.push('Finish pouring before you open the valve.')
  if (r.waterG / r.doseG < 8 || r.waterG / r.doseG > 25) p.push('That ratio is outside 1:8–1:25.')
  return p
}

// ── Extraction and warnings ─────────────────────────────────────────────────

/** Immersion brewers keep about twice the dose in water. */
export const estimateBeverage = (r: Recipe) => r.waterG - 2 * r.doseG

/** Extraction yield %: TDS × beverage ÷ dose. */
export function extractionYield(tds: number, beverageG: number, doseG: number): number | null {
  if (!(tds > 0) || !(beverageG > 0) || !(doseG > 0)) return null
  return Math.round((tds * beverageG / doseG) * 10) / 10
}

/** Grams of water to add so the cup reaches the TDS limit; 0 if already under. */
export function bypassFor(tds: number, beverageG: number, limit = TDS_LIMIT): number {
  if (!(tds > limit) || !(beverageG > 0)) return 0
  return Math.ceil(beverageG * (tds / limit - 1) - 1e-9)
}

export function recipeWarnings(r: Recipe): string[] {
  const w: string[] = []
  if (r.tempC < EVENT_TAP_MIN_C) w.push(`${r.tempC} °C is below the event tap (96–98.5 °C): bring your own kettle (one of your 2 electrical items).`)
  if (estimateBeverage(r) < MIN_CUP_ML) w.push(`About ${estimateBeverage(r)} g in the cup: each served cup needs at least ${MIN_CUP_ML} ml.`)
  return w
}

// ── Timers ──────────────────────────────────────────────────────────────────

export interface TimerCue { atS: number; label: string }

export function brewCues(r: Recipe): TimerCue[] {
  return [
    { atS: 0, label: `Valve open. Pour to ${r.bloomG} g` },
    { atS: r.closeAtS, label: `Close the valve. Pour to ${r.waterG} g by ${formatTime(r.pourEndS)}` },
    { atS: r.pourEndS, label: 'Steep. Don\'t stir' },
    { atS: r.openAtS, label: 'Open the valve. Tap "Drained" when it finishes' },
  ]
}

export const CUPPING = { doseG: 8, waterG: 145, tempC: 93, grind: '0.8.5' } as const
export const CUPPING_CUES: TimerCue[] = [
  { atS: 0, label: `Pour ${CUPPING.waterG} g at ${CUPPING.tempC} °C` },
  { atS: 240, label: 'Break the crust' },
  { atS: 270, label: 'Skim' },
  { atS: 480, label: 'Taste' },
]

/** The cue in effect at a time, and the next one. */
export function cueAt(cues: TimerCue[], t: number): { current: TimerCue | null; next: TimerCue | null } {
  let current: TimerCue | null = null
  let next: TimerCue | null = null
  for (const c of cues) {
    if (c.atS <= t) current = c
    else { next = c; break }
  }
  return { current, next }
}

// ── Coffee budget (Advent calendar day) ─────────────────────────────────────

export const BUDGET = { dayG: 56, reserveG: 18, cuppingG: CUPPING.doseG } as const

export function budget(dayG: number, reserveG: number, usedG: number) {
  const usable = Math.max(0, dayG - reserveG)
  return { usable, used: usedG, left: Math.round((usable - usedG) * 10) / 10 }
}

// ── Descriptors ─────────────────────────────────────────────────────────────

export const DESCRIPTOR_MAX_PER_ATTR = 3

/** Note → { family, group, leaf } on the flavour wheel. */
const WHEEL_INDEX: Map<string, { family: string; group: string; leaf: string }> = (() => {
  const idx = new Map<string, { family: string; group: string; leaf: string }>()
  const walk = (n: FlavorNode, family: string, group: string) => {
    const keys = [n.label.toLowerCase(), n.id.toLowerCase().replace(/-/g, ' ')]
    for (const k of keys) if (!idx.has(k)) idx.set(k, { family, group, leaf: n.label })
    n.children?.forEach(c => walk(c, family, group === family ? c.label : group))
  }
  flavorWheel.forEach(t => {
    idx.set(t.label.toLowerCase(), { family: t.label, group: t.label, leaf: t.label })
    t.children?.forEach(c => walk(c, t.label, c.label))
  })
  return idx
})()

/** "Raspberries" → "raspberry", "cherries" → "cherry", "plums" → "plum". */
const singular = (s: string) => s.trim().toLowerCase().replace(/ies$/, 'y').replace(/([^s])s$/, '$1')

function wheelPlace(note: string) {
  const s = note.trim().toLowerCase()
  const one = singular(s)
  if (WHEEL_INDEX.has(one)) return WHEEL_INDEX.get(one)!
  if (!s) return null
  if (WHEEL_INDEX.has(s)) return WHEEL_INDEX.get(s)!
  let best: { len: number; v: { family: string; group: string; leaf: string } } | null = null
  for (const [k, v] of WHEEL_INDEX) {
    if (k.length >= 4 && new RegExp(`\\b${k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}s?\\b`).test(s)) {
      if (!best || k.length > best.len) best = { len: k.length, v }
    }
  }
  return best?.v ?? null
}

export type DescriptorMatch = 'exact' | 'close' | 'family' | 'none'

/** How near one of your descriptors is to the roaster's notes (a hint for self-scoring). */
export function matchDescriptor(mine: string, theirs: string[]): { match: DescriptorMatch; with: string | null } {
  const m = mine.trim().toLowerCase()
  if (!m) return { match: 'none', with: null }
  for (const t of theirs) if (singular(t) === singular(m)) return { match: 'exact', with: t }
  const mp = wheelPlace(m)
  if (!mp) return { match: 'none', with: null }
  let fam: string | null = null
  for (const t of theirs) {
    const tp = wheelPlace(t)
    if (!tp) continue
    if (tp.leaf === mp.leaf) return { match: 'exact', with: t }
    if (tp.group === mp.group && tp.group !== tp.family) return { match: 'close', with: t }
    if (tp.family === mp.family && fam === null) fam = t
  }
  return fam ? { match: 'family', with: fam } : { match: 'none', with: null }
}

export const descriptorTotal = (scores: Record<string, number>, keys: string[]) =>
  keys.reduce((s, k) => s + Math.min(DESCRIPTOR_MAX_PER_ATTR, Math.max(0, Math.round(Number(scores[k]) || 0))), 0)

// ── As a Brew Buddy recipe (for "Save to this coffee") ─────────────────────

export function toBrewRecipe(r: Recipe, coffee: { name: string | null; roaster: string | null; origin: string[]; process: string[]; variety: string[] }, why: string[]) {
  return {
    coffee: { name: coffee.name, roaster: coffee.roaster, origin: coffee.origin, process: coffee.process, variety: coffee.variety, flavor_notes: [] },
    method: 'Hario Switch',
    summary: `Brewers Cup dial-in: ${r.doseG} g : ${r.waterG} g at ${r.tempC} °C, K-Ultra ${formatGrind(r.grindClicks)}`,
    dose_g: r.doseG,
    water_g: r.waterG,
    is_espresso: false,
    grind: { setting: formatGrind(r.grindClicks), description: '1Zpresso K-Ultra' },
    water_temp_c: r.tempC,
    water: 'Third Wave Water Light Roast',
    filter: 'V60 02 paper',
    steps: [
      { at: '0:00', action: `Valve open, pour to ${r.bloomG} g`, water_g: r.bloomG },
      { at: formatTime(r.closeAtS), action: `Close the valve, pour to ${r.waterG} g by ${formatTime(r.pourEndS)}`, water_g: r.waterG },
      { at: formatTime(r.pourEndS), action: 'Steep without stirring', water_g: null },
      { at: formatTime(r.openAtS), action: 'Open the valve and drain', water_g: null },
    ],
    total_time: `${formatTime(r.openAtS + DRAIN_TARGET.minS)}–${formatTime(r.openAtS + DRAIN_TARGET.maxS)}`,
    why: why.slice(0, 6),
    adjust: [
      { if: 'Sour', then: '3 clicks finer, then +1 °C' },
      { if: 'Bitter', then: '3 clicks coarser, then open 15 s earlier' },
      { if: 'Drains too fast', then: '3–5 clicks finer' },
    ],
    equipment_notes: null,
  }
}
