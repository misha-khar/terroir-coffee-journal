// The saved shape of a Brewers Cup dial-in session (train_sessions.session_data.dial_in),
// and the sanitizer the server runs on what the browser sends. Pure; unit-tested.

import { SENSORY_CARD_ATTRS } from '@/lib/train-attrs'
import {
  DESCRIPTOR_MAX_PER_ATTR, TEMP_MAX_C, TEMP_MIN_C, descriptorTotal, extractionYield,
  type CoffeeProfile, type DensityLever, type Recipe, type Taste,
} from '@/lib/dial-in'

export const DESCRIPTOR_ATTRS = SENSORY_CARD_ATTRS.map(a => ({ key: a.key, label: a.label }))
const ATTR_KEYS = DESCRIPTOR_ATTRS.map(a => a.key)

export const MAX_BREWS = 4
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export interface DialInBrew {
  recipe: Recipe
  drainEndS: number | null
  taste: Taste | null
  tds: number | null
  beverageG: number | null
  ey: number | null
  change: string | null      // the change suggested after this brew
  why: string | null
}

export interface DialInRecord {
  v: 1
  coffee: {
    entryId: string | null
    name: string | null
    roaster: string | null
    origin: string[]
    variety: string[]
    process: string[]
    altitudeM: number | null
    roastLevel: string | null
    roastDate: string | null
  }
  profile: CoffeeProfile & { densityLever: DensityLever; providedWater: boolean }
  budget: { dayG: number; reserveG: number }
  cupped: boolean
  cuppingNotes: string | null
  descriptors: Record<string, string>
  brews: DialInBrew[]
  roasterNotes: string[]
  descriptorScores: Record<string, number>
  descriptorTotal: number
  reflection: string | null
}

const obj = (v: unknown): Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v) ? (v as Record<string, unknown>) : {}

const text = (v: unknown, max: number): string | null => {
  if (typeof v !== 'string') return null
  const s = v.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim()
  return s ? s.slice(0, max) : null
}

const list = (v: unknown, maxItems: number, maxLen: number): string[] => {
  const out: string[] = []
  for (const x of Array.isArray(v) ? v : []) {
    const s = text(x, maxLen)
    if (s && !out.includes(s)) out.push(s)
    if (out.length >= maxItems) break
  }
  return out
}

const num = (v: unknown, min: number, max: number): number | null => {
  const n = typeof v === 'number' ? v : typeof v === 'string' && v.trim() !== '' ? Number(v) : NaN
  return Number.isFinite(n) && n >= min && n <= max ? n : null
}

const oneOf = <T extends string>(v: unknown, allowed: readonly T[]): T | null =>
  typeof v === 'string' && (allowed as readonly string[]).includes(v) ? (v as T) : null

const PROCESSES = ['washed', 'honey', 'natural', 'anaerobic'] as const
const DENSITIES = ['dense', 'medium', 'soft'] as const
const ROASTS = ['very_light', 'light', 'medium'] as const
const LEVERS = ['auto', 'grind', 'temp'] as const
const TASTES = ['good', 'sour', 'bitter', 'flat', 'muddy', 'light_body', 'falls_apart'] as const

function recipe(v: unknown): Recipe | null {
  const r = obj(v)
  const doseG = num(r.doseG, 5, 40)
  const waterG = num(r.waterG, 50, 600)
  const tempC = num(r.tempC, TEMP_MIN_C, TEMP_MAX_C)
  const grindClicks = num(r.grindClicks, 0, 400)
  const bloomG = num(r.bloomG, 0, 600)
  const closeAtS = num(r.closeAtS, 0, 600)
  const pourEndS = num(r.pourEndS, 0, 600)
  const openAtS = num(r.openAtS, 0, 900)
  if ([doseG, waterG, tempC, grindClicks, bloomG, closeAtS, pourEndS, openAtS].some(x => x === null)) return null
  return {
    doseG: doseG!, waterG: waterG!, tempC: tempC!, grindClicks: Math.round(grindClicks!),
    bloomG: bloomG!, closeAtS: closeAtS!, pourEndS: pourEndS!, openAtS: openAtS!,
  }
}

/** Throws if the record is unusable (no profile or no valid brew); otherwise cleans every field. */
export function sanitizeDialInRecord(raw: unknown): DialInRecord {
  const r = obj(raw)
  const c = obj(r.coffee)
  const p = obj(r.profile)
  const process = oneOf(p.process, PROCESSES)
  const density = oneOf(p.density, DENSITIES)
  const roast = oneOf(p.roast, ROASTS)
  if (!process || !density || !roast) throw new Error('Incomplete coffee profile')

  const brews: DialInBrew[] = []
  for (const b of Array.isArray(r.brews) ? r.brews : []) {
    const o = obj(b)
    const rec = recipe(o.recipe)
    if (!rec) continue
    const tds = num(o.tds, 0.1, 5)
    const beverageG = num(o.beverageG, 1, 600)
    brews.push({
      recipe: rec,
      drainEndS: num(o.drainEndS, 0, 900),
      taste: oneOf(o.taste, TASTES),
      tds,
      beverageG,
      ey: tds !== null && beverageG !== null ? extractionYield(tds, beverageG, rec.doseG) : null,
      change: text(o.change, 200),
      why: text(o.why, 300),
    })
    if (brews.length >= MAX_BREWS) break
  }
  if (brews.length === 0) throw new Error('No brews')

  const descriptors: Record<string, string> = {}
  const dIn = obj(r.descriptors)
  for (const k of ATTR_KEYS) { const s = text(dIn[k], 120); if (s) descriptors[k] = s }

  const descriptorScores: Record<string, number> = {}
  const sIn = obj(r.descriptorScores)
  for (const k of ATTR_KEYS) {
    const n = num(sIn[k], 0, DESCRIPTOR_MAX_PER_ATTR)
    if (n !== null) descriptorScores[k] = Math.round(n)
  }

  const roastDate = typeof c.roastDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(c.roastDate) && !Number.isNaN(Date.parse(c.roastDate)) ? c.roastDate : null
  const entryId = typeof c.entryId === 'string' && UUID_RE.test(c.entryId) ? c.entryId : null
  const days = num(p.roastedDaysAgo, 0, 365)

  return {
    v: 1,
    coffee: {
      entryId,
      name: text(c.name, 120),
      roaster: text(c.roaster, 120),
      origin: list(c.origin, 4, 60),
      variety: list(c.variety, 4, 60),
      process: list(c.process, 3, 60),
      altitudeM: num(c.altitudeM, 0, 3000),
      roastLevel: text(c.roastLevel, 40),
      roastDate,
    },
    profile: {
      process, density, roast,
      roastedDaysAgo: days === null ? null : Math.round(days),
      densityLever: oneOf(p.densityLever, LEVERS) ?? 'auto',
      providedWater: p.providedWater === true,
    },
    budget: {
      dayG: num(obj(r.budget).dayG, 1, 1000) ?? 56,
      reserveG: num(obj(r.budget).reserveG, 0, 1000) ?? 18,
    },
    cupped: r.cupped === true,
    cuppingNotes: text(r.cuppingNotes, 500),
    descriptors,
    brews,
    roasterNotes: list(r.roasterNotes, 10, 60),
    descriptorScores,
    descriptorTotal: descriptorTotal(descriptorScores, ATTR_KEYS),
    reflection: text(r.reflection, 1000),
  }
}

/** Shape check for rows read back from the database (history view). */
export function isDialInRecord(v: unknown): v is DialInRecord {
  const r = obj(v)
  return r.v === 1 && Array.isArray(r.brews) && typeof r.profile === 'object' && r.profile !== null && typeof r.coffee === 'object' && r.coffee !== null
}
