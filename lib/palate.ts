// Palate profile maths. Pure functions only (no AI, no database) so the
// numbers are exact, cheap to recompute on every request, and unit-testable.
//
// Ratings are judged against each person's own scale: a coffee's "relative
// score" is its percentile among that person's ratings (0 = their lowest,
// 100 = their highest), compared within the same brew method once they have
// enough entries for it. Group averages are shrunk toward the middle until
// there's enough evidence, so one 10/10 can't make a whole origin a favourite.

import { flavorWheel, type FlavorNode } from '@/lib/flavor-wheel'

// ── Tunables ────────────────────────────────────────────────────────────────

/** Below this many rated coffees, rankings aren't reliable: flag as low data. */
export const PALATE_LOW_DATA_BELOW = 8
/** Rated coffees needed before a profile is built at all. */
export const PALATE_MIN_RATED = 3
/** A brew method gets its own baseline once it has this many rated entries. */
export const METHOD_BASELINE_MIN = 5
/** Pseudo-count pulling a group's score toward 50 (the person's middle). */
export const SHRINK_K = 3
/** Weights for home brews whose notes point at a recipe problem. */
export const RECIPE_WEIGHT = { none: 1, possible: 0.75, clear: 0.5 } as const
/** Bump when the profile prompt or maths change; every saved profile then rebuilds on next use. */
export const PROFILE_VERSION = 'v4'
/** Most entries read for a profile. */
export const PALATE_MAX_ENTRIES = 500

// ── Types ───────────────────────────────────────────────────────────────────

export type MethodFamily = 'filter' | 'espresso' | 'milk' | 'other' | 'unknown'
export type Setting = 'home' | 'cafe' | 'unknown'
export type RecipeTag = keyof typeof RECIPE_WEIGHT

export const METHOD_LABEL: Record<MethodFamily, string> = {
  filter: 'Filter / brewed',
  espresso: 'Espresso',
  milk: 'Milk drinks',
  other: 'Other',
  unknown: 'Method not logged',
}

/** A coffee_entries row as selected for the profile. */
export interface PalateRow {
  id: string
  coffee_name: string | null
  roaster_name: string | null
  origin_country: string | null
  rating: number | string | null
  entry_type: string | null
  brewing_type: string | null
  flavor_notes: unknown
  notes: string | null
  metadata: unknown
  created_at?: string | null
  logged_at?: string | null
}

export interface PalateEntry {
  id: string
  name: string | null
  roaster: string | null
  origins: string[]
  process: string[]
  variety: string[]
  flavors: string[]
  flavorFamilies: string[]
  notes: string | null
  rating: number | null
  setting: Setting
  method: string | null
  family: MethodFamily
  date: string | null
}

export interface TagInfo { tag: RecipeTag; hint: string | null; key: string }
export type NoteTags = Record<string, TagInfo>

export interface Agg {
  value: string
  n: number
  avgRating: number
  /** 0–100 relative score, shrunk toward 50 for small groups. */
  score: number
}

export interface PalateStats {
  rated: number
  total: number
  lowData: boolean
  baseline: { median: number; mean: number; p25: number; p75: number; min: number; max: number }
  methods: { family: MethodFamily; label: string; n: number; avgRating: number; median: number; ownBaseline: boolean }[]
  settings: { setting: Setting; n: number; avgRating: number }[]
  groups: {
    origin: Agg[]; process: Agg[]; variety: Agg[]; roaster: Agg[]; flavor: Agg[]
  }
  /** Same coffee logged with more than one brew method. */
  crossMethod: { name: string; roaster: string | null; byMethod: { family: MethodFamily; rating: number }[] }[]
  recipeFlagged: number
}

// ── Small helpers ───────────────────────────────────────────────────────────

const clip = (v: unknown, max: number): string | null => {
  if (typeof v !== 'string') return null
  const s = v.trim()
  return s ? s.slice(0, max) : null
}

/** Split "Pacas, Catuai" style text or arrays into clean, de-duplicated items. */
export function splitList(v: unknown, max = 6): string[] {
  const raw = Array.isArray(v) ? v : typeof v === 'string' ? v.split(',') : []
  const out: string[] = []
  for (const x of raw) {
    if (typeof x !== 'string') continue
    const s = x.trim().slice(0, 60)
    if (!s || /^(na|n\/a|unknown|unknown origin|none|-|multiple|various|blend|mixed|multi|several|other)$/i.test(s)) continue
    if (!out.some(o => o.toLowerCase() === s.toLowerCase())) out.push(s)
    if (out.length >= max) break
  }
  return out
}

const meta = (m: unknown, key: string): unknown =>
  typeof m === 'object' && m !== null ? (m as Record<string, unknown>)[key] : undefined

export function toRatingNum(v: unknown): number | null {
  const n = typeof v === 'number' ? v : typeof v === 'string' ? parseFloat(v) : NaN
  return Number.isFinite(n) && n >= 1 && n <= 10 ? n : null
}

export function methodFamily(method: string | null | undefined): MethodFamily {
  const m = (method ?? '').trim().toLowerCase()
  if (!m) return 'unknown'
  if (/milk|latte|cappuccino|flat ?white|cortado|macchiato|gibraltar|mocha/.test(m)) return 'milk'
  if (/espresso|ristretto|lungo|americano/.test(m)) return 'espresso'
  if (/pour|v60|origami|kalita|wave|chemex|drip|filter|aeropress|clever|batch|french ?press|siphon|syphon|cold ?brew|immersion|hario|melitta|switch|orea|april/.test(m)) return 'filter'
  return 'other'
}

export function settingOf(entryType: string | null | undefined): Setting {
  const t = (entryType ?? '').trim().toLowerCase()
  if (t === 'cafe' || t === 'café') return 'cafe'
  if (t === 'at home' || t === 'home') return 'home'
  return 'unknown'
}

// Flavour note → top-level wheel family (Fruity, Floral, …).
const FLAVOR_INDEX: Map<string, string> = (() => {
  const idx = new Map<string, string>()
  const walk = (n: FlavorNode, top: string) => {
    idx.set(n.label.toLowerCase(), top)
    idx.set(n.id.toLowerCase().replace(/-/g, ' '), top)
    n.children?.forEach(c => walk(c, top))
  }
  flavorWheel.forEach(t => walk(t, t.label))
  return idx
})()

export function flavorFamily(note: string): string | null {
  const s = note.trim().toLowerCase()
  if (!s) return null
  if (FLAVOR_INDEX.has(s)) return FLAVOR_INDEX.get(s)!
  // "dark chocolate", "ripe strawberry": match a known word inside the note.
  let best: { len: number; fam: string } | null = null
  for (const [k, fam] of FLAVOR_INDEX) {
    if (k.length >= 4 && new RegExp(`\\b${k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`).test(s)) {
      if (!best || k.length > best.len) best = { len: k.length, fam }
    }
  }
  return best?.fam ?? null
}

// ── Entries ─────────────────────────────────────────────────────────────────

export function toPalateEntries(rows: PalateRow[]): PalateEntry[] {
  return rows.map(r => {
    const flavors = splitList(Array.isArray(r.flavor_notes) ? r.flavor_notes : [], 10)
    const families: string[] = []
    for (const f of flavors) { const fam = flavorFamily(f); if (fam && !families.includes(fam)) families.push(fam) }
    const method = clip(r.brewing_type, 40)
    return {
      id: r.id,
      name: clip(r.coffee_name, 80),
      roaster: clip(r.roaster_name, 60),
      origins: splitList(r.origin_country, 4),
      process: splitList(meta(r.metadata, 'process'), 3),
      variety: splitList(meta(r.metadata, 'variety'), 4),
      flavors,
      flavorFamilies: families,
      notes: clip(r.notes, 300),
      rating: toRatingNum(r.rating),
      setting: settingOf(r.entry_type),
      method,
      family: methodFamily(method),
      date: clip(r.logged_at, 10) ?? clip(r.created_at, 10),
    }
  })
}

/**
 * Stable text of everything a profile depends on, plus the experience level
 * (it sets the summary's voice). Hash it to decide whether to rebuild.
 */
export function fingerprintSource(rows: PalateRow[], level: string): string {
  const parts = rows
    .map(r => JSON.stringify([
      r.id, toRatingNum(r.rating), r.coffee_name ?? null, r.roaster_name ?? null, r.origin_country ?? null,
      r.entry_type ?? null, r.brewing_type ?? null, r.notes ?? null, r.flavor_notes ?? null,
      meta(r.metadata, 'process') ?? null, meta(r.metadata, 'variety') ?? null,
    ]))
    .sort()
  // Bump the version when the profile prompt changes, so saved profiles rebuild.
  return `${PROFILE_VERSION}|${level}|${parts.join('\n')}`
}

// ── Recipe tags (home brews whose notes suggest the recipe wasn't right) ────

/** Cache key for a note: changes when the note or rating changes. */
export function tagKey(e: PalateEntry): string {
  return `${e.rating ?? ''}|${e.notes ?? ''}`
}

/** Home (or unknown-setting) entries with real notes, which a recipe tag applies to. */
export function taggable(e: PalateEntry): boolean {
  return e.setting !== 'cafe' && e.rating !== null && (e.notes?.length ?? 0) >= 8
}

/** Entries needing a (new) tag, given the cached tags. */
export function entriesToTag(entries: PalateEntry[], cached: NoteTags): PalateEntry[] {
  return entries.filter(e => taggable(e) && cached[e.id]?.key !== tagKey(e))
}

/** Keep cached tags that still match, drop stale ones. */
export function carryTags(entries: PalateEntry[], cached: NoteTags): NoteTags {
  const out: NoteTags = {}
  for (const e of entries) {
    const c = cached[e.id]
    if (c && taggable(e) && c.key === tagKey(e)) out[e.id] = c
  }
  return out
}

export function weightOf(e: PalateEntry, tags: NoteTags): number {
  if (e.setting === 'cafe') return 1
  const t = tags[e.id]?.tag
  return t ? RECIPE_WEIGHT[t] : 1
}

// ── Statistics ──────────────────────────────────────────────────────────────

const round1 = (n: number) => Math.round(n * 10) / 10

function quantile(sorted: number[], q: number): number {
  if (sorted.length === 0) return NaN
  const pos = (sorted.length - 1) * q
  const lo = Math.floor(pos), hi = Math.ceil(pos)
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (pos - lo)
}

/** Mid-rank percentile of `x` within `values`, 0–100. */
export function percentileOf(x: number, values: number[]): number {
  if (values.length === 0) return 50
  let below = 0, equal = 0
  for (const v of values) { if (v < x) below++; else if (v === x) equal++ }
  return Math.round(((below + equal / 2) / values.length) * 100)
}

/**
 * Each rated entry's relative score (0–100): its percentile among the same
 * person's ratings for that brew method when the method has enough entries,
 * otherwise among all their ratings.
 */
export function relativeScores(entries: PalateEntry[]): Map<string, number> {
  const rated = entries.filter(e => e.rating !== null)
  const all = rated.map(e => e.rating!)
  const byFamily = new Map<MethodFamily, number[]>()
  for (const e of rated) {
    if (!byFamily.has(e.family)) byFamily.set(e.family, [])
    byFamily.get(e.family)!.push(e.rating!)
  }
  const out = new Map<string, number>()
  for (const e of rated) {
    const fam = byFamily.get(e.family)!
    const own = e.family !== 'unknown' && fam.length >= METHOD_BASELINE_MIN
    out.set(e.id, percentileOf(e.rating!, own ? fam : all))
  }
  return out
}

function aggregate(
  entries: PalateEntry[], rel: Map<string, number>, tags: NoteTags,
  pick: (e: PalateEntry) => string[],
): Agg[] {
  const groups = new Map<string, { label: string; w: number; ws: number; n: number; sum: number }>()
  for (const e of entries) {
    const r = rel.get(e.id)
    if (r === undefined) continue
    const w = weightOf(e, tags)
    for (const v of pick(e)) {
      const key = v.toLowerCase()
      const g = groups.get(key) ?? { label: v, w: 0, ws: 0, n: 0, sum: 0 }
      g.w += w; g.ws += w * r; g.n += 1; g.sum += e.rating!
      groups.set(key, g)
    }
  }
  return [...groups.values()]
    .map(g => ({
      value: g.label,
      n: g.n,
      avgRating: round1(g.sum / g.n),
      score: Math.round((g.ws + SHRINK_K * 50) / (g.w + SHRINK_K)),
    }))
    .sort((a, b) => b.score - a.score || b.n - a.n)
}

export function computeStats(entries: PalateEntry[], tags: NoteTags): PalateStats {
  const rated = entries.filter(e => e.rating !== null)
  const ratings = rated.map(e => e.rating!).sort((a, b) => a - b)
  const rel = relativeScores(entries)
  const mean = ratings.length ? ratings.reduce((a, b) => a + b, 0) / ratings.length : NaN

  const famMap = new Map<MethodFamily, number[]>()
  for (const e of rated) { if (!famMap.has(e.family)) famMap.set(e.family, []); famMap.get(e.family)!.push(e.rating!) }
  const methods = [...famMap.entries()].map(([family, rs]) => {
    const s = [...rs].sort((a, b) => a - b)
    return {
      family, label: METHOD_LABEL[family], n: rs.length,
      avgRating: round1(rs.reduce((a, b) => a + b, 0) / rs.length),
      median: round1(quantile(s, 0.5)),
      ownBaseline: family !== 'unknown' && rs.length >= METHOD_BASELINE_MIN,
    }
  }).sort((a, b) => b.n - a.n)

  const setMap = new Map<Setting, number[]>()
  for (const e of rated) { if (!setMap.has(e.setting)) setMap.set(e.setting, []); setMap.get(e.setting)!.push(e.rating!) }
  const settings = [...setMap.entries()].map(([setting, rs]) => ({
    setting, n: rs.length, avgRating: round1(rs.reduce((a, b) => a + b, 0) / rs.length),
  })).sort((a, b) => b.n - a.n)

  // Same coffee (roaster + name) logged with more than one known method.
  const coffees = new Map<string, PalateEntry[]>()
  for (const e of rated) {
    if (!e.name || e.family === 'unknown') continue
    const k = `${(e.roaster ?? '').toLowerCase()}|${e.name.toLowerCase()}`
    coffees.set(k, [...(coffees.get(k) ?? []), e])
  }
  const crossMethod = [...coffees.values()]
    .filter(es => new Set(es.map(e => e.family)).size > 1)
    .slice(0, 10)
    .map(es => ({ name: es[0].name!, roaster: es[0].roaster, byMethod: es.map(e => ({ family: e.family, rating: e.rating! })) }))

  return {
    rated: rated.length,
    total: entries.length,
    lowData: rated.length < PALATE_LOW_DATA_BELOW,
    baseline: {
      median: round1(quantile(ratings, 0.5)), mean: round1(mean),
      p25: round1(quantile(ratings, 0.25)), p75: round1(quantile(ratings, 0.75)),
      min: ratings[0] ?? NaN, max: ratings[ratings.length - 1] ?? NaN,
    },
    methods,
    settings,
    groups: {
      origin: aggregate(rated, rel, tags, e => e.origins),
      process: aggregate(rated, rel, tags, e => e.process),
      variety: aggregate(rated, rel, tags, e => e.variety),
      roaster: aggregate(rated, rel, tags, e => (e.roaster ? [e.roaster] : [])),
      flavor: aggregate(rated, rel, tags, e => e.flavorFamilies),
    },
    crossMethod,
    recipeFlagged: Object.values(tags).filter(t => t.tag !== 'none').length,
  }
}

/** Groups worth showing the AI: anything seen twice, best and worst first. */
export function trimGroups(stats: PalateStats, perGroup = 8) {
  const pick = (a: Agg[]) => {
    const seen = a.filter(g => g.n >= 2)
    if (seen.length <= perGroup) return seen
    const top = seen.slice(0, Math.ceil(perGroup / 2))
    const bottom = seen.slice(-Math.floor(perGroup / 2))
    return [...top, ...bottom.filter(b => !top.includes(b))]
  }
  return {
    origin: pick(stats.groups.origin), process: pick(stats.groups.process), variety: pick(stats.groups.variety),
    roaster: pick(stats.groups.roaster), flavor: pick(stats.groups.flavor),
  }
}

// ── Compact views of entries for prompts ────────────────────────────────────

export interface IndexedEntry {
  id: number          // 1-based position, what the model cites
  name: string | null
  roaster: string | null
  origin: string | null
  process: string | null
  variety: string | null
  method: string | null
  setting: Setting
  rating: number | null
  rel: number | null  // relative score 0–100 for this person
  flavors?: string[]
  notes?: string | null
  recipe?: RecipeTag
  recipe_hint?: string | null
}

/** Every entry, compactly, with stable 1-based ids. `rich` adds flavours and notes. */
export function indexEntries(entries: PalateEntry[], tags: NoteTags, rich: Set<string> = new Set()): IndexedEntry[] {
  const rel = relativeScores(entries)
  return entries.map((e, i) => {
    const item: IndexedEntry = {
      id: i + 1,
      name: e.name, roaster: e.roaster,
      origin: e.origins.join(', ') || null,
      process: e.process.join(', ') || null,
      variety: e.variety.join(', ') || null,
      method: e.method, setting: e.setting,
      rating: e.rating, rel: rel.get(e.id) ?? null,
    }
    if (rich.has(e.id)) {
      item.flavors = e.flavors
      item.notes = e.notes
      const t = tags[e.id]
      if (t && t.tag !== 'none') { item.recipe = t.tag; item.recipe_hint = t.hint }
    }
    return item
  })
}

/** Entries worth reading in full: best, worst, most recent, and recipe-flagged. */
export function highlightIds(entries: PalateEntry[], tags: NoteTags): Set<string> {
  const rel = relativeScores(entries)
  const rated = entries.filter(e => rel.has(e.id))
  const byRel = [...rated].sort((a, b) => rel.get(b.id)! - rel.get(a.id)!)
  const recent = [...rated].sort((a, b) => (b.date ?? '').localeCompare(a.date ?? ''))
  const ids = new Set<string>()
  byRel.slice(0, 8).forEach(e => ids.add(e.id))
  byRel.slice(-5).forEach(e => ids.add(e.id))
  recent.slice(0, 5).forEach(e => ids.add(e.id))
  rated.filter(e => tags[e.id] && tags[e.id].tag !== 'none').slice(0, 10).forEach(e => ids.add(e.id))
  return ids
}

/** Plain-language description of where a rating sits for this person. */
export function describeRelative(pct: number): string {
  if (pct >= 90) return 'one of your highest'
  if (pct >= 75) return `top ${Math.max(1, 100 - pct)}% for you`
  if (pct >= 55) return 'above your usual'
  if (pct >= 45) return 'about your usual'
  if (pct >= 25) return 'below your usual'
  return 'low for you'
}
