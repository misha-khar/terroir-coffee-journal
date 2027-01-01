'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { ArrowLeft, ArrowRight, Check, EyeOff, Loader2, Pause, PencilLine, Play, RotateCcw, Target, TriangleAlert } from 'lucide-react'
import DialInPathway, { type PathBrew } from '@/components/DialInPathway'
import CoffeeSearch from '@/components/CoffeeSearch'
import ImageCapture from '@/components/ImageCapture'
import TrainViewSelector from '@/components/TrainViewSelector'
import { beep, readySound, useScreenAwake } from '@/lib/brew-timer-alerts'
import { saveDialInSession } from '@/app/actions/dial-in'
import { saveRecipeToCoffee } from '@/app/actions/brew-buddy'
import type { ExtractedCoffeeData } from '@/app/actions/image-extract'
import {
  BUDGET, CUPPING, CUPPING_CUES, DENSITY_LABEL, DRAIN_TARGET, PROCESS_LABEL, ROAST_LABEL, TASTE_LABEL, TDS_LIMIT,
  brewCues, budget, buildBrew1, bypassFor, cueAt, daysSince, drainVerdict, estimateBeverage, extractionYield,
  formatGrind, formatTime, inferDensity, inferProcess, inferRoast, matchDescriptor, nextStep, parseAltitude,
  parseTime, recipeWarnings, toBrewRecipe, RECIPE_FIELDS, parseField, recipeDiff, recipeProblems,
  type BrewLog, type Density, type DensityLever, type NextStep, type Process, type Recipe, type RecipeField, type Roast, type Taste, type TimerCue,
} from '@/lib/dial-in'
import { DESCRIPTOR_ATTRS, MAX_BREWS, type DialInRecord, type DialInStatus } from '@/lib/dial-in-record'

// ── State ───────────────────────────────────────────────────────────────────

type StepId = 'setup' | 'cupping' | 'reveal' | 'brew' | 'descriptors' | 'notes' | 'done'
const STEPS: StepId[] = ['setup', 'cupping', 'reveal', 'brew', 'descriptors', 'notes', 'done']

interface BrewState {
  recipe: Recipe            // what is actually brewed
  suggested: Recipe         // what the helper suggested; differs when changed by hand
  overrideNote: string
  plan: string[]            // why this recipe (brew 1: the tree; later: the change)
  drainEnd: string          // "m:ss"
  taste: Taste | null
  tds: string
  beverage: string
  next: NextStep | null
}

interface State {
  v: 1
  startedAt: string
  step: StepId
  brewIndex: number
  coffee: {
    entryId: string | null; name: string; roaster: string
    origin: string; variety: string; process: string
    altitude: string; roastLevel: string; roastDate: string
  }
  dayG: string
  reserveG: string
  providedWater: boolean
  cupped: boolean
  cuppingNotes: string
  descriptors: Record<string, string>
  profile: { process: Process | null; density: Density | null; roast: Roast | null; densityLever: DensityLever }
  brews: BrewState[]
  roasterNotes: string
  descriptorScores: Record<string, number>
  reflection: string
  savedId: string | null
  status: 'draft' | DialInStatus   // draft = never saved to the account
  dirty: boolean                   // edits not yet saved to the account
  savedAt: string | null
}

const STORAGE_KEY = 'terroir.dialin.v1'
/** Drafts are kept per session, so reopening an old session never clobbers a new one. */
const keyFor = (id: string | null) => `${STORAGE_KEY}:${id ?? 'new'}`

const fresh = (): State => ({
  v: 1,
  startedAt: new Date().toISOString(),
  step: 'setup',
  brewIndex: 0,
  coffee: { entryId: null, name: '', roaster: '', origin: '', variety: '', process: '', altitude: '', roastLevel: '', roastDate: '' },
  dayG: String(BUDGET.dayG),
  reserveG: String(BUDGET.reserveG),
  providedWater: false,
  cupped: false,
  cuppingNotes: '',
  descriptors: {},
  profile: { process: null, density: null, roast: null, densityLever: 'auto' },
  brews: [],
  roasterNotes: '',
  descriptorScores: {},
  reflection: '',
  savedId: null,
  status: 'draft',
  dirty: false,
  savedAt: null,
})

const splitList = (s: string) => s.split(',').map(x => x.trim()).filter(Boolean)
const toNum = (s: string) => { const n = Number(s.trim()); return s.trim() !== '' && Number.isFinite(n) ? n : null }

function looksLikeState(v: unknown): v is State {
  if (typeof v !== 'object' || v === null) return false
  const o = v as Record<string, unknown>
  return o.v === 1 && typeof o.step === 'string' && STEPS.includes(o.step as StepId) && Array.isArray(o.brews) &&
    typeof o.coffee === 'object' && o.coffee !== null && typeof o.profile === 'object' && o.profile !== null
}

/** Fill fields that drafts saved by an older version don't have. */
function normalize(st: State): State {
  return {
    ...fresh(), ...st,
    brews: st.brews.map(b => ({ ...b, suggested: b.suggested ?? b.recipe, overrideNote: b.overrideNote ?? '' })),
    status: st.status ?? (st.savedId ? 'complete' : 'draft'),
    dirty: st.dirty ?? true,
    savedAt: st.savedAt ?? null,
  }
}

function readLocal(key: string): State | null {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(key) ?? 'null')
    return looksLikeState(v) ? normalize(v) : null
  } catch { return null }
}

const fmtTime = (iso: string) => new Date(iso).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })

/** A saved record (from the account) → editable session state. */
function fromRecord(rec: DialInRecord, id: string, createdAt: string): State {
  const p = rec.profile
  return {
    ...fresh(),
    startedAt: createdAt,
    step: rec.step,
    brewIndex: rec.brewIndex,
    coffee: {
      entryId: rec.coffee.entryId, name: rec.coffee.name ?? '', roaster: rec.coffee.roaster ?? '',
      origin: rec.coffee.origin.join(', '), variety: rec.coffee.variety.join(', '), process: rec.coffee.process.join(', '),
      altitude: rec.coffee.altitudeM ? `${rec.coffee.altitudeM} m` : '', roastLevel: rec.coffee.roastLevel ?? '', roastDate: rec.coffee.roastDate ?? '',
    },
    dayG: String(rec.budget.dayG),
    reserveG: String(rec.budget.reserveG),
    providedWater: rec.providedWater,
    cupped: rec.cupped,
    cuppingNotes: rec.cuppingNotes ?? '',
    descriptors: { ...rec.descriptors },
    profile: { process: p?.process ?? null, density: p?.density ?? null, roast: p?.roast ?? null, densityLever: rec.densityLever },
    brews: rec.brews.map(b => ({
      recipe: b.recipe,
      suggested: b.suggested ?? b.recipe,
      overrideNote: b.overrideNote ?? '',
      plan: b.plan,
      drainEnd: b.drainEndS !== null ? formatTime(b.drainEndS) : '',
      taste: b.taste,
      tds: b.tds !== null ? String(b.tds) : '',
      beverage: b.beverageG !== null ? String(b.beverageG) : '',
      next: b.next ? { ...b.next, taste: b.next.taste ?? undefined, level: b.next.level ?? undefined } : null,
    })),
    roasterNotes: rec.roasterNotes.join(', '),
    descriptorScores: { ...rec.descriptorScores },
    reflection: rec.reflection ?? '',
    savedId: id,
    status: rec.status,
    dirty: false,
    savedAt: rec.savedAt,
  }
}

const isOverridden = (b: BrewState) => recipeDiff(b.suggested, b.recipe).length > 0

function toPath(b: BrewState): PathBrew {
  const l = toLog(b)
  const bev = l.beverageG ?? estimateBeverage(b.recipe)
  return {
    recipe: b.recipe, suggested: b.suggested, overrideNote: b.overrideNote || null, plan: b.plan,
    drainEndS: l.drainEndS, taste: b.taste, tds: l.tds, ey: l.tds !== null ? extractionYield(l.tds, bev, b.recipe.doseG) : null,
    next: b.next ? { kind: b.next.kind, change: b.next.change } : null,
  }
}

/** Worth saving or offering to resume: past setup, or a coffee entered. */
const hasProgress = (st: State) => st.step !== 'setup' || st.coffee.name.trim() !== '' || st.coffee.entryId !== null

function toLog(b: BrewState): BrewLog {
  return {
    recipe: b.recipe,
    drainEndS: b.drainEnd.trim() ? parseTime(b.drainEnd) : null,
    taste: b.taste,
    tds: toNum(b.tds),
    beverageG: toNum(b.beverage),
    next: b.next,
    followed: !isOverridden(b),
  }
}

// ── Small UI pieces ─────────────────────────────────────────────────────────

const LABEL = 'text-[11px] font-black uppercase tracking-widest text-zinc-600'
const INPUT = 'w-full h-11 rounded-xl border-2 border-zinc-200 bg-white px-3 text-sm font-medium text-zinc-900 placeholder:text-zinc-600 focus:outline-none focus:border-zinc-900'
const CARD = 'rounded-[1.5rem] border border-zinc-200 bg-white p-5 space-y-4'
const PRIMARY = 'inline-flex items-center justify-center gap-2 h-12 px-6 rounded-2xl bg-zinc-900 text-white text-[11px] font-black uppercase tracking-widest hover:bg-zinc-700 active:scale-[0.98] transition disabled:opacity-50 disabled:cursor-not-allowed'
const SECONDARY = 'inline-flex items-center justify-center gap-2 h-12 px-5 rounded-2xl border-2 border-zinc-200 bg-white text-zinc-900 text-[11px] font-black uppercase tracking-widest hover:border-zinc-900 active:scale-[0.98] transition'

function Field({ id, label, hint, children }: { id: string; label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5 min-w-0">
      <label htmlFor={id} className={LABEL}>{label}</label>
      {children}
      {hint && <p id={`${id}-hint`} className="text-[11px] font-medium text-zinc-600">{hint}</p>}
    </div>
  )
}

function Choice<T extends string>({ legend, value, suggested, options, onChange, testId }: {
  legend: string
  value: T | null
  suggested?: { value: T; reason: string } | null
  options: { value: T; label: string }[]
  onChange: (v: T) => void
  testId?: string
}) {
  const effective = value ?? suggested?.value ?? null
  return (
    <fieldset className="space-y-2" data-testid={testId}>
      <legend className={`${LABEL} mb-2`}>{legend}</legend>
      <div className="grid gap-2">
        {options.map(o => {
          const on = effective === o.value
          return (
            <button
              key={o.value}
              type="button"
              aria-pressed={on}
              onClick={() => onChange(o.value)}
              className={`w-full min-h-11 rounded-xl border-2 px-4 py-2 text-left text-sm font-bold transition ${
                on ? 'border-zinc-900 bg-zinc-900 text-white' : 'border-zinc-200 bg-white text-zinc-800 hover:border-zinc-500'
              }`}
            >
              {o.label}
            </button>
          )
        })}
      </div>
      {suggested && value === null && (
        <p className="text-[11px] font-medium text-zinc-700">Suggested: {suggested.reason}. Tap to confirm or change.</p>
      )}
    </fieldset>
  )
}

function BudgetBar({ dayG, reserveG, usedG }: { dayG: number; reserveG: number; usedG: number }) {
  const b = budget(dayG, reserveG, usedG)
  const pct = b.usable > 0 ? Math.min(100, (b.used / b.usable) * 100) : 100
  return (
    <div className="space-y-1.5" data-testid="budget">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 text-[11px] font-black uppercase tracking-widest">
        <span className="whitespace-nowrap text-zinc-600">Coffee budget</span>
        <span className={`whitespace-nowrap tabular-nums ${b.left < 0 ? 'text-red-700' : 'text-zinc-900'}`}>
          {b.left < 0 ? `Over by ${Math.abs(b.left)} g of ${b.usable} g` : `${b.left} g left of ${b.usable} g`}
        </span>
      </div>
      <div className="h-2 rounded-full bg-zinc-100 overflow-hidden" aria-hidden="true">
        <div className={`h-full rounded-full ${b.left < 0 ? 'bg-red-600' : 'bg-zinc-900'}`} style={{ width: `${pct}%` }} />
      </div>
      <p className="text-[11px] font-medium text-zinc-600">{reserveG} g kept in reserve</p>
    </div>
  )
}

function useTimer() {
  const [startAt, setStartAt] = useState<number | null>(null)
  const [base, setBase] = useState(0)          // seconds banked while paused
  const [now, setNow] = useState(0)
  useEffect(() => {
    if (startAt === null) return
    const id = setInterval(() => setNow(Date.now()), 200)
    return () => clearInterval(id)
  }, [startAt])
  const elapsed = startAt === null ? base : base + Math.max(0, (now - startAt) / 1000)
  return {
    running: startAt !== null,
    elapsed,
    start: () => { const t = Date.now(); setNow(t); setStartAt(t) },
    pause: () => { setBase(elapsed); setStartAt(null) },
    reset: () => { setBase(0); setStartAt(null) },
  }
}

function Timer({ cues, onDrained, testId }: { cues: TimerCue[]; onDrained?: (s: number) => void; testId: string }) {
  const t = useTimer()
  const { current, next } = cueAt(cues, t.elapsed)
  const lastCue = useRef<number | null>(null)
  // Stops 10 minutes after the last step, so a forgotten timer doesn't drain the battery.
  useScreenAwake(t.running && t.elapsed < (cues.at(-1)?.atS ?? 0) + 600)
  useEffect(() => {
    if (!t.running || !current) return
    if (lastCue.current !== current.atS) {
      lastCue.current = current.atS
      if (current.atS > 0) {
        navigator.vibrate?.(200)
        beep()
      }
    }
  }, [current, t.running])
  const started = t.running || t.elapsed > 0
  return (
    <div className="relative isolate overflow-hidden rounded-[1.5rem] bg-zinc-900 text-white p-5 space-y-4" data-testid={testId}>
      {started && current && current.atS > 0 && (
        <span key={current.atS} aria-hidden="true" data-testid="step-flash" className="animate-step-flash pointer-events-none absolute inset-0 !m-0 -z-10 bg-amber-600" />
      )}
      <div className="flex items-center justify-between gap-4">
        <span role="timer" aria-label="Elapsed time" className="text-5xl font-black tabular-nums tracking-tight">{formatTime(Math.floor(t.elapsed))}</span>
        <div className="flex gap-2">
          {t.running ? (
            <button type="button" onClick={t.pause} aria-label="Pause timer" className="h-12 w-12 rounded-full bg-white text-zinc-900 flex items-center justify-center"><Pause size={20} /></button>
          ) : (
            <button type="button" onClick={() => { readySound(); t.start() }} aria-label={started ? 'Resume timer' : 'Start timer'} className="h-12 w-12 rounded-full bg-white text-zinc-900 flex items-center justify-center"><Play size={20} /></button>
          )}
          <button type="button" onClick={() => { t.reset(); lastCue.current = null }} aria-label="Reset timer" className="h-12 w-12 rounded-full border-2 border-white/60 text-white flex items-center justify-center"><RotateCcw size={18} /></button>
        </div>
      </div>
      <div aria-live="polite" className="min-h-[2.75rem]">
        <p className="text-base font-black">{started && current ? current.label : cues[0]?.label}</p>
        {next && <p className="text-sm font-medium text-zinc-200">Next at {formatTime(next.atS)}: {next.label}{started ? ` (in ${formatTime(Math.ceil(next.atS - t.elapsed))})` : ''}</p>}
      </div>
      {onDrained && (
        <button
          type="button"
          disabled={!started}
          onClick={() => { const s = Math.round(t.elapsed); t.pause(); onDrained(s) }}
          className="w-full h-12 rounded-2xl bg-white text-zinc-900 text-[11px] font-black uppercase tracking-widest disabled:opacity-50"
        >
          Drained: record the time
        </button>
      )}
    </div>
  )
}

function RecipeCard({ recipe, testId }: { recipe: Recipe; testId?: string }) {
  const rows: [string, string][] = [
    ['Dose', `${recipe.doseG} g : ${recipe.waterG} g`],
    ['Water', `${recipe.tempC} °C`],
    ['Grind', formatGrind(recipe.grindClicks)],
    ['First pour', `${recipe.bloomG} g, valve open`],
    ['Close', `${formatTime(recipe.closeAtS)}, pour to ${recipe.waterG} g by ${formatTime(recipe.pourEndS)}`],
    ['Open', `${formatTime(recipe.openAtS)}, done by ${formatTime(recipe.openAtS + DRAIN_TARGET.minS)}–${formatTime(recipe.openAtS + DRAIN_TARGET.maxS)}`],
  ]
  return (
    <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm" data-testid={testId}>
      {rows.map(([k, v]) => (
        <div key={k} className="contents">
          <dt className="font-black text-zinc-600">{k}</dt>
          <dd className="font-bold text-zinc-900">{v}</dd>
        </div>
      ))}
    </dl>
  )
}

function Warnings({ items }: { items: string[] }) {
  if (items.length === 0) return null
  return (
    <ul className="rounded-xl bg-amber-50 border border-amber-300 p-3 space-y-1">
      {items.map(w => (
        <li key={w} className="flex gap-2 text-sm font-medium text-amber-950">
          <TriangleAlert size={16} className="shrink-0 mt-0.5" aria-hidden="true" /> {w}
        </li>
      ))}
    </ul>
  )
}

// ── Main ────────────────────────────────────────────────────────────────────

export interface SavedDialIn { id: string; createdAt: string; record: DialInRecord }
export interface InProgressDialIn { id: string; name: string | null; savedAt: string }

export default function DialInSession({ saved = null, notFound = false, inProgress = null }: {
  saved?: SavedDialIn | null
  notFound?: boolean
  inProgress?: InProgressDialIn | null    // latest unfinished session in the account, offered on a fresh start
} = {}) {
  const router = useRouter()
  const [s, setS] = useState<State>(() => (saved ? fromRecord(saved.record, saved.id, saved.createdAt) : fresh()))
  const [pendingResume, setPendingResume] = useState<State | null>(null)
  const [ready, setReady] = useState(false)       // don't overwrite a saved session before the choice
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)
  const [saveMsg, setSaveMsg] = useState<string | null>(null)
  const [offerInProgress, setOfferInProgress] = useState(true)
  const [recipeMsg, setRecipeMsg] = useState<string | null>(null)
  const [recipeSaving, setRecipeSaving] = useState(false)
  const [scanMsg, setScanMsg] = useState<string | null>(null)

  const savedId = saved?.id ?? null
  useEffect(() => {
    // Reading storage after mount avoids a hydration mismatch.
    if (savedId) {
      // Unsaved edits to this same session made earlier on this device.
      const local = readLocal(keyFor(savedId))
      if (local && local.dirty && local.savedId === savedId) setPendingResume(local)
      else setReady(true)
      return
    }
    const local = readLocal(keyFor(null)) ?? readLocal(STORAGE_KEY)   // STORAGE_KEY: drafts from before per-session keys
    if (local && hasProgress(local) && (local.dirty || !local.savedId)) setPendingResume(local)
    else setReady(true)
  }, [savedId])

  useEffect(() => {
    if (!ready) return
    try {
      localStorage.removeItem(STORAGE_KEY)
      if (s.savedId) localStorage.removeItem(keyFor(null))
      const key = keyFor(s.savedId)
      if (hasProgress(s) && s.dirty) localStorage.setItem(key, JSON.stringify(s))
      else localStorage.removeItem(key)
    } catch { /* storage full or blocked */ }
  }, [s, ready])

  const update = useCallback((f: (prev: State) => State) => setS(prev => ({ ...f(prev), dirty: true })), [])
  const go = (step: StepId) => { update(p => ({ ...p, step })); if (typeof window !== 'undefined') window.scrollTo({ top: 0 }) }

  const dayG = toNum(s.dayG) ?? BUDGET.dayG
  const reserveG = toNum(s.reserveG) ?? BUDGET.reserveG
  const usedG = (s.cupped ? CUPPING.doseG : 0) + s.brews.reduce((sum, b) => sum + b.recipe.doseG, 0)
  const left = budget(dayG, reserveG, usedG).left

  // Suggestions from the info sheet
  const suggestions = useMemo(() => {
    const proc = inferProcess(splitList(s.coffee.process))
    const dens = inferDensity({ altitudeM: parseAltitude(s.coffee.altitude), varieties: splitList(s.coffee.variety), origins: splitList(s.coffee.origin) })
    const roast = inferRoast(s.coffee.roastLevel)
    return {
      process: proc ? { value: proc, reason: `"${s.coffee.process}"` } : null,
      density: dens ? { value: dens.density, reason: dens.reason.charAt(0).toLowerCase() + dens.reason.slice(1) } : null,
      roast: roast ? { value: roast, reason: `"${s.coffee.roastLevel}"` } : null,
    }
  }, [s.coffee.process, s.coffee.altitude, s.coffee.variety, s.coffee.origin, s.coffee.roastLevel])

  const eff = {
    process: s.profile.process ?? suggestions.process?.value ?? null,
    density: s.profile.density ?? suggestions.density?.value ?? null,
    roast: s.profile.roast ?? suggestions.roast?.value ?? null,
  }
  const roastedDaysAgo = daysSince(s.coffee.roastDate || null)

  const planBrew1 = () => {
    if (!eff.process || !eff.density || !eff.roast) return
    const plan = buildBrew1(
      { process: eff.process, density: eff.density, roast: eff.roast, roastedDaysAgo },
      { densityLever: s.profile.densityLever, providedWater: s.providedWater },
    )
    update(p => ({
      ...p,
      profile: { ...p.profile, process: eff.process, density: eff.density, roast: eff.roast },
      brews: [{ recipe: plan.recipe, suggested: plan.recipe, overrideNote: '', plan: plan.changes.map(c => c.text), drainEnd: '', taste: null, tds: '', beverage: '', next: null }],
      brewIndex: 0,
      step: 'brew',
    }))
    window.scrollTo({ top: 0 })
  }

  const onScan = (d: ExtractedCoffeeData) => {
    update(p => ({
      ...p,
      coffee: {
        ...p.coffee,
        name: p.coffee.name || d.coffee_name || '',
        roaster: p.coffee.roaster || d.roaster_name || '',
        origin: d.origin_country?.join(', ') || p.coffee.origin,
        variety: d.variety?.join(', ') || p.coffee.variety,
        process: d.process?.join(', ') || p.coffee.process,
        altitude: d.altitude || p.coffee.altitude,
        roastLevel: d.roast_level || p.coffee.roastLevel,
        roastDate: d.roast_date || p.coffee.roastDate,
      },
      roasterNotes: d.flavor_notes?.length ? d.flavor_notes.join(', ') : p.roasterNotes,
    }))
    const n = d.flavor_notes?.length ?? 0
    setScanMsg(n > 0 ? `Read the sheet. ${n} roaster note${n === 1 ? '' : 's'} saved and hidden until the end.` : 'Read the sheet. Check the details below.')
  }

  // Brew helpers
  const brew = s.brews[s.brewIndex]
  const isLatest = s.brewIndex === s.brews.length - 1
  const setBrew = (f: (b: BrewState) => BrewState) =>
    update(p => ({ ...p, brews: p.brews.map((b, i) => (i === p.brewIndex ? { ...f(b), next: null } : b)) }))

  /** TDS and cup weight can be added any time (even to earlier brews) without undoing later brews. */
  const setMeasure = (index: number, patch: Partial<Pick<BrewState, 'tds' | 'beverage'>>) =>
    update(p => {
      const brews = p.brews.map((b, i) => (i === index ? { ...b, ...patch } : b))
      const b = brews[index]
      if (b.next) {
        // Only the notes can change (TDS over the limit); the suggested change depends on drain and taste.
        const recomputed = nextStep(brews.slice(0, index + 1).map(toLog))
        brews[index] = { ...b, next: { ...b.next, notes: recomputed.notes } }
      }
      return { ...p, brews }
    })

  const applyOverride = (recipe: Recipe, note: string) =>
    update(p => ({ ...p, brews: p.brews.map((b, i) => (i === p.brewIndex ? { ...b, recipe, overrideNote: note.trim(), next: null } : b)) }))

  const computeNext = () => {
    update(p => {
      const logs = p.brews.slice(0, p.brewIndex + 1).map(toLog)
      const next = nextStep(logs)
      return { ...p, brews: p.brews.map((b, i) => (i === p.brewIndex ? { ...b, next } : b)) }
    })
  }

  const startNextBrew = () => {
    update(p => {
      const cur = p.brews[p.brewIndex]
      if (!cur?.next) return p
      const plan = cur.next.kind === 'keep' ? ['Same recipe: repeat it to confirm.'] : [cur.next.change, cur.next.why]
      return {
        ...p,
        brews: [...p.brews, { recipe: cur.next.recipe, suggested: cur.next.recipe, overrideNote: '', plan, drainEnd: '', taste: null, tds: '', beverage: '', next: null }],
        brewIndex: p.brewIndex + 1,
      }
    })
    window.scrollTo({ top: 0 })
  }

  const editEarlierBrew = () => {
    if (!window.confirm('Editing this brew removes the brews after it. Continue?')) return
    update(p => ({ ...p, brews: p.brews.slice(0, p.brewIndex + 1).map((b, i) => (i === p.brewIndex ? { ...b, next: null } : b)) }))
  }

  const record = (status: DialInStatus) => ({
    status,
    step: s.step,
    brewIndex: s.brewIndex,
    densityLever: s.profile.densityLever,
    providedWater: s.providedWater,
    coffee: {
      entryId: s.coffee.entryId, name: s.coffee.name || null, roaster: s.coffee.roaster || null,
      origin: splitList(s.coffee.origin), variety: splitList(s.coffee.variety), process: splitList(s.coffee.process),
      altitudeM: parseAltitude(s.coffee.altitude), roastLevel: s.coffee.roastLevel || null, roastDate: s.coffee.roastDate || null,
    },
    profile: { process: s.profile.process, density: s.profile.density, roast: s.profile.roast, roastedDaysAgo, densityLever: s.profile.densityLever, providedWater: s.providedWater },
    budget: { dayG, reserveG },
    cupped: s.cupped,
    cuppingNotes: s.cuppingNotes,
    descriptors: s.descriptors,
    brews: s.brews.map(b => {
      const l = toLog(b)
      return {
        recipe: b.recipe, suggested: b.suggested, plan: b.plan, overrideNote: b.overrideNote || null,
        drainEndS: l.drainEndS, taste: b.taste, tds: l.tds, beverageG: l.beverageG ?? estimateBeverage(b.recipe),
        next: b.next ? { kind: b.next.kind, taste: b.next.taste ?? null, level: b.next.level ?? null, change: b.next.change, why: b.next.why, notes: b.next.notes, recipe: b.next.recipe } : null,
      }
    }),
    roasterNotes: splitList(s.roasterNotes),
    descriptorScores: s.descriptorScores,
    reflection: s.reflection,
  })

  /** in_progress = "finish later"; complete = finished (or changes to a finished session). */
  const save = async (status: DialInStatus) => {
    setSaving(true); setSaveError(null); setSaveMsg(null)
    const snapshot = s
    try {
      const res = await saveDialInSession(record(status), s.savedId)
      if ('error' in res) setSaveError(res.error)
      else {
        // Edits made while saving stay marked unsaved.
        // The server may have created (or kept) the journal entry for this coffee.
        setS(p => ({ ...p, savedId: res.id, status, savedAt: new Date().toISOString(), dirty: p === snapshot ? false : p.dirty,
          coffee: res.entryId && p.coffee.entryId !== res.entryId ? { ...p.coffee, entryId: res.entryId } : p.coffee }))
        if (status === 'in_progress') setSaveMsg('Saved. Pick it up any time from History.')
      }
    } catch {
      setSaveError("Couldn't save right now. Try again.")
    } finally {
      setSaving(false)
    }
  }

  const bestBrew = [...s.brews].reverse().find(b => b.taste === 'good') ?? s.brews[s.brews.length - 1]
  const saveRecipe = async () => {
    if (!bestBrew || !s.coffee.entryId) return
    setRecipeSaving(true); setRecipeMsg(null)
    try {
      const r = toBrewRecipe(bestBrew.recipe, {
        name: s.coffee.name || null, roaster: s.coffee.roaster || null,
        origin: splitList(s.coffee.origin), process: splitList(s.coffee.process), variety: splitList(s.coffee.variety),
      }, bestBrew.plan)
      const res = await saveRecipeToCoffee({ recipe: r, entryId: s.coffee.entryId, note: 'Brewers Cup dial-in' })
      setRecipeMsg('error' in res && res.error ? res.error : 'Recipe saved to this coffee.')
    } catch {
      setRecipeMsg("Couldn't save the recipe right now.")
    } finally {
      setRecipeSaving(false)
    }
  }

  const startOver = () => {
    try { localStorage.removeItem(STORAGE_KEY); localStorage.removeItem(keyFor(null)) } catch { /* ignore */ }
    if (saved) { router.push('/train?view=dial-in'); return }   // leave the reopened session
    setS(fresh()); setPendingResume(null); setReady(true); setRecipeMsg(null); setSaveError(null); setSaveMsg(null); setScanMsg(null)
  }

  const discardLocal = () => {
    try { localStorage.removeItem(keyFor(savedId)) } catch { /* ignore */ }
    setPendingResume(null); setReady(true)
  }

  // Just opening a brew to look at or add TDS isn't an edit.
  const editBrew = (i: number) => { setS(p => ({ ...p, step: 'brew', brewIndex: i })); window.scrollTo({ top: 0 }) }
  const finished = s.status === 'complete'
  const saveStatus = s.savedAt
    ? `Saved ${fmtTime(s.savedAt)}${s.dirty ? '. You have unsaved changes.' : '.'}`
    : s.savedId ? (s.dirty ? 'You have unsaved changes.' : `Opened from history${finished ? '' : ' (in progress)'}.`)
      : 'Not saved to your account yet. Progress is kept on this device.'

  const stepIdx = STEPS.indexOf(s.step)
  const back = () => {
    if (s.step === 'brew' && s.brewIndex > 0) { update(p => ({ ...p, brewIndex: p.brewIndex - 1 })); return }
    if (stepIdx > 0) go(STEPS[stepIdx - 1])
  }

  // ── Render ──

  const header = (title: string, sub?: string) => (
    <header className="mb-8 text-center">
      <h1 className="text-4xl md:text-5xl font-black italic uppercase tracking-tighter leading-none text-zinc-900">{title}</h1>
      {sub && <p className="mt-3 text-[11px] font-bold uppercase tracking-[0.25em] text-zinc-600">{sub}</p>}
    </header>
  )

  return (
    <div className="max-w-2xl mx-auto" data-testid="dial-in">
      <nav className="mb-8 flex flex-wrap items-center justify-between gap-3">
        {s.step !== 'setup' && s.step !== 'done' ? (
          <button type="button" onClick={back} className="inline-flex items-center gap-2 text-[11px] font-black uppercase tracking-[0.2em] text-zinc-600 hover:text-zinc-900 group">
            <ArrowLeft size={14} aria-hidden="true" className="group-hover:-translate-x-1 transition-transform" /> Back
          </button>
        ) : (
          <Link href="/dashboard" className="inline-flex items-center gap-2 text-[11px] font-black uppercase tracking-[0.2em] text-zinc-600 hover:text-zinc-900 group">
            <ArrowLeft size={14} aria-hidden="true" className="group-hover:-translate-x-1 transition-transform" /> Dashboard
          </Link>
        )}
        <TrainViewSelector currentView="dial-in" showDialIn />
      </nav>

      {notFound && (
        <p role="alert" className="mb-6 rounded-2xl border-2 border-red-300 bg-red-50 p-4 text-sm font-bold text-red-900" data-testid="not-found">
          That session couldn&apos;t be found. You can start a new one below.
        </p>
      )}

      {pendingResume && (
        <div role="status" className="mb-6 rounded-2xl border-2 border-amber-300 bg-amber-50 p-4 space-y-3" data-testid="resume">
          <p className="text-sm font-bold text-amber-950">
            {saved
              ? 'This device has changes to this session that were never saved to your account.'
              : <>You have an unfinished session from {fmtTime(pendingResume.startedAt)}{pendingResume.coffee.name ? ` (${pendingResume.coffee.name})` : ''}.</>}
          </p>
          <div className="flex flex-wrap gap-2">
            <button type="button" className={PRIMARY} onClick={() => { setS(pendingResume); setPendingResume(null); setReady(true) }}>{saved ? 'Use those changes' : 'Resume'}</button>
            <button type="button" className={SECONDARY} onClick={saved ? discardLocal : startOver}>{saved ? 'Use the saved version' : 'Start over'}</button>
          </div>
        </div>
      )}

      {!saved && !pendingResume && inProgress && inProgress.id !== s.savedId && offerInProgress && !hasProgress(s) && (
        <div role="status" className="mb-6 rounded-2xl border-2 border-zinc-300 bg-white p-4 space-y-3" data-testid="in-progress">
          <p className="text-sm font-bold text-zinc-900">
            You have a session in progress{inProgress.name ? ` (${inProgress.name})` : ''}, saved {fmtTime(inProgress.savedAt)}.
          </p>
          <div className="flex flex-wrap gap-2">
            <Link href={`/train?view=dial-in&session=${inProgress.id}`} className={PRIMARY}>Continue it</Link>
            <button type="button" className={SECONDARY} onClick={() => setOfferInProgress(false)}>Start a new one</button>
          </div>
        </div>
      )}

      <ol className="flex gap-1.5 justify-center mb-8" aria-label={`Step ${stepIdx + 1} of ${STEPS.length}`}>
        {STEPS.map((id, i) => (
          <li key={id} aria-hidden="true" className={`h-1.5 rounded-full transition-[width,background-color] ${i < stepIdx ? 'w-4 bg-zinc-400' : i === stepIdx ? 'w-6 bg-zinc-900' : 'w-2 bg-zinc-200'}`} />
        ))}
      </ol>

      {!pendingResume && s.step === 'setup' && (
        <div className="space-y-6">
          <header className="mb-8 text-center">
            <div className="inline-flex p-4 bg-zinc-900 rounded-[2rem] text-white mb-5 shadow-xl rotate-3"><Target size={30} aria-hidden="true" /></div>
            <h1 className="text-5xl md:text-6xl font-black italic uppercase tracking-tighter leading-none text-zinc-900">Dial-in</h1>
            <p className="mt-3 text-[11px] font-bold uppercase tracking-[0.25em] text-zinc-600">Hario Switch · one change per brew</p>
          </header>

          <section className={CARD}>
            <h2 className={LABEL}>Today&apos;s coffee</h2>
            <div className="space-y-2">
              <p className="text-sm font-medium text-zinc-700">Link a coffee from your journal (optional, lets you save the final recipe to it):</p>
              <CoffeeSearch side="A" name="dialin_coffee" onSelect={c => update(p => ({ ...p, coffee: { ...p.coffee, entryId: c?.id ?? null, name: c ? c.coffee_name : p.coffee.name, roaster: c ? c.roaster_name : p.coffee.roaster } }))} />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Field id="di-name" label="Coffee name">
                <input id="di-name" className={INPUT} value={s.coffee.name} placeholder="e.g. Advent day 3" onChange={e => { const v = e.target.value; update(p => ({ ...p, coffee: { ...p.coffee, name: v } })) }} />
              </Field>
              <Field id="di-roaster" label="Roaster">
                <input id="di-roaster" className={INPUT} value={s.coffee.roaster} placeholder="e.g. Onyx" onChange={e => { const v = e.target.value; update(p => ({ ...p, coffee: { ...p.coffee, roaster: v } })) }} />
              </Field>
            </div>
          </section>

          <section className={CARD}>
            <h2 className={LABEL}>Coffee budget</h2>
            <div className="grid grid-cols-2 gap-3">
              <Field id="di-day" label="Coffee today (g)">
                <input id="di-day" inputMode="decimal" className={INPUT} value={s.dayG} onChange={e => { const v = e.target.value; update(p => ({ ...p, dayG: v })) }} />
              </Field>
              <Field id="di-reserve" label="Keep in reserve (g)">
                <input id="di-reserve" inputMode="decimal" className={INPUT} value={s.reserveG} onChange={e => { const v = e.target.value; update(p => ({ ...p, reserveG: v })) }} />
              </Field>
            </div>
            <BudgetBar dayG={dayG} reserveG={reserveG} usedG={usedG} />
            <label className="flex items-start gap-3 text-sm font-medium text-zinc-800">
              <input type="checkbox" className="mt-1 h-5 w-5 accent-zinc-900" checked={s.providedWater} onChange={e => { const v = e.target.checked; update(p => ({ ...p, providedWater: v })) }} />
              <span>Practising with event water (85 TDS): start 2 clicks finer</span>
            </label>
          </section>

          <div className="flex flex-wrap gap-3 justify-end">
            <button type="button" className={SECONDARY} onClick={() => { update(p => ({ ...p, cupped: false })); go('reveal') }}>Skip cupping</button>
            <button type="button" className={PRIMARY} onClick={() => { update(p => ({ ...p, cupped: true })); go('cupping') }}>Blind cupping <ArrowRight size={14} aria-hidden="true" /></button>
          </div>
        </div>
      )}

      {!pendingResume && s.step === 'cupping' && (
        <div className="space-y-6">
          {header('Blind cupping', 'Nothing revealed yet')}
          <BudgetBar dayG={dayG} reserveG={reserveG} usedG={usedG} />
          <section className={CARD}>
            <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
              <dt className="font-black text-zinc-600">Recipe</dt><dd className="font-bold text-zinc-900">{CUPPING.doseG} g : {CUPPING.waterG} g at {CUPPING.tempC} °C</dd>
              <dt className="font-black text-zinc-600">Grind</dt><dd className="font-bold text-zinc-900">About {CUPPING.grind}</dd>
            </dl>
          </section>
          <Timer cues={CUPPING_CUES} testId="cupping-timer" />
          <DescriptorForm descriptors={s.descriptors} onChange={(k, v) => update(p => ({ ...p, descriptors: { ...p.descriptors, [k]: v } }))} intro="Write your descriptors for each attribute. You can refine them after brewing." />
          <Field id="di-cup-notes" label="Cupping notes">
            <textarea id="di-cup-notes" rows={3} className={`${INPUT} h-auto py-2`} value={s.cuppingNotes} onChange={e => { const v = e.target.value; update(p => ({ ...p, cuppingNotes: v })) }} />
          </Field>
          <div className="flex justify-end">
            <button type="button" className={PRIMARY} onClick={() => go('reveal')}>Reveal origin, variety, process <ArrowRight size={14} aria-hidden="true" /></button>
          </div>
        </div>
      )}

      {!pendingResume && s.step === 'reveal' && (
        <div className="space-y-6">
          {header('The coffee', 'Origin, variety and process only')}
          <section className={CARD}>
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className={LABEL}>Scan the info sheet</h2>
                <p className="text-sm font-medium text-zinc-700">Fills the details. Roaster tasting notes stay hidden.</p>
              </div>
              <ImageCapture onExtracted={onScan} />
            </div>
            {scanMsg && <p role="status" className="flex items-center gap-2 text-sm font-bold text-zinc-900"><EyeOff size={14} aria-hidden="true" /> {scanMsg}</p>}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {([
                ['origin', 'Origin', 'e.g. Ethiopia'], ['variety', 'Variety', 'e.g. Gesha, 74110'], ['process', 'Process', 'e.g. Anaerobic natural'],
                ['altitude', 'Altitude', 'e.g. 1,950–2,100 m'], ['roastLevel', 'Roast level', 'e.g. Light'],
              ] as const).map(([k, l, ph]) => (
                <Field key={k} id={`di-${k}`} label={l}>
                  <input id={`di-${k}`} className={INPUT} placeholder={ph} value={s.coffee[k]} onChange={e => { const v = e.target.value; update(p => ({ ...p, coffee: { ...p.coffee, [k]: v } })) }} />
                </Field>
              ))}
              <Field id="di-roastDate" label="Roast date" hint={roastedDaysAgo !== null ? `${roastedDaysAgo} day${roastedDaysAgo === 1 ? '' : 's'} ago` : undefined}>
                <input id="di-roastDate" type="date" className={INPUT} value={s.coffee.roastDate} onChange={e => { const v = e.target.value; update(p => ({ ...p, coffee: { ...p.coffee, roastDate: v } })) }} />
              </Field>
            </div>
          </section>

          <section className={CARD}>
            <Choice legend="1 · Process" testId="choice-process" value={s.profile.process} suggested={suggestions.process}
              options={(Object.keys(PROCESS_LABEL) as Process[]).map(v => ({ value: v, label: PROCESS_LABEL[v] }))}
              onChange={v => update(p => ({ ...p, profile: { ...p.profile, process: v } }))} />
            <Choice legend="2 · Density" testId="choice-density" value={s.profile.density} suggested={suggestions.density}
              options={(Object.keys(DENSITY_LABEL) as Density[]).map(v => ({ value: v, label: DENSITY_LABEL[v] }))}
              onChange={v => update(p => ({ ...p, profile: { ...p.profile, density: v } }))} />
            {eff.density && eff.density !== 'medium' && (
              <Choice legend="Density adjustment uses" testId="choice-lever" value={s.profile.densityLever}
                options={[{ value: 'auto', label: 'Automatic (temperature if step 1 moved the grind 5+ clicks)' }, { value: 'grind', label: 'Grind' }, { value: 'temp', label: 'Temperature' }] as { value: DensityLever; label: string }[]}
                onChange={v => update(p => ({ ...p, profile: { ...p.profile, densityLever: v } }))} />
            )}
            <Choice legend="3 · Roast" testId="choice-roast" value={s.profile.roast} suggested={suggestions.roast}
              options={(Object.keys(ROAST_LABEL) as Roast[]).map(v => ({ value: v, label: ROAST_LABEL[v] }))}
              onChange={v => update(p => ({ ...p, profile: { ...p.profile, roast: v } }))} />
          </section>

          {s.brews.length > 0 && <p className="text-sm font-medium text-zinc-700">Planning brew 1 again replaces the brews you&apos;ve logged.</p>}
          <div className="flex justify-end">
            <button type="button" className={PRIMARY} disabled={!eff.process || !eff.density || !eff.roast} onClick={() => {
              if (s.brews.some(b => b.taste || b.drainEnd) && !window.confirm('This replaces the brews you\'ve logged. Continue?')) return
              planBrew1()
            }}>Plan brew 1 <ArrowRight size={14} aria-hidden="true" /></button>
          </div>
        </div>
      )}

      {!pendingResume && s.step === 'brew' && brew && (
        <BrewStep
          key={s.brewIndex}
          index={s.brewIndex}
          brew={brew}
          isLatest={isLatest}
          budgetBar={<BudgetBar dayG={dayG} reserveG={reserveG} usedG={usedG} />}
          canBrewAgain={left >= brew.recipe.doseG && s.brews.length < MAX_BREWS}
          onChange={setBrew}
          onMeasure={patch => setMeasure(s.brewIndex, patch)}
          onOverride={applyOverride}
          onNext={computeNext}
          onStartNext={startNextBrew}
          onForward={() => update(p => ({ ...p, brewIndex: p.brewIndex + 1 }))}
          onEdit={editEarlierBrew}
          onFinish={() => go('descriptors')}
          header={header}
        />
      )}

      {!pendingResume && s.step === 'descriptors' && (
        <div className="space-y-6">
          {header('Your descriptors', 'Final answers before the reveal')}
          <DescriptorForm descriptors={s.descriptors} onChange={(k, v) => update(p => ({ ...p, descriptors: { ...p.descriptors, [k]: v } }))} intro="Refine what you'd tell the judges, now that you've brewed it." />
          <div className="flex justify-end">
            <button type="button" className={PRIMARY} onClick={() => go('notes')}>Reveal the roaster&apos;s notes <ArrowRight size={14} aria-hidden="true" /></button>
          </div>
        </div>
      )}

      {!pendingResume && s.step === 'notes' && (
        <div className="space-y-6">
          {header('The reveal', 'Score your descriptors 0–3')}
          <section className={CARD}>
            <Field id="di-roaster-notes" label="Roaster's tasting notes" hint="Separate with commas.">
              <input id="di-roaster-notes" className={INPUT} value={s.roasterNotes} placeholder="e.g. Raspberry, jasmine, cocoa" onChange={e => { const v = e.target.value; update(p => ({ ...p, roasterNotes: v })) }} aria-describedby="di-roaster-notes-hint" />
            </Field>
          </section>
          <ScoreForm
            descriptors={s.descriptors}
            roasterNotes={splitList(s.roasterNotes)}
            scores={s.descriptorScores}
            onChange={(k, v) => update(p => ({ ...p, descriptorScores: { ...p.descriptorScores, [k]: v } }))}
          />
          <Field id="di-reflection" label="Takeaways">
            <textarea id="di-reflection" rows={3} className={`${INPUT} h-auto py-2`} placeholder="What would you change on day one of the event?" value={s.reflection} onChange={e => { const v = e.target.value; update(p => ({ ...p, reflection: v })) }} />
          </Field>
          <div className="flex justify-end">
            <button type="button" className={PRIMARY} onClick={() => go('done')}>Review and save <ArrowRight size={14} aria-hidden="true" /></button>
          </div>
        </div>
      )}

      {!pendingResume && s.step === 'done' && (
        <div className="space-y-6">
          {header(finished && !s.dirty ? 'Saved' : finished ? 'Save changes' : 'Finish the session',
            `${s.brews.length} brew${s.brews.length === 1 ? '' : 's'} · descriptors ${Object.values(s.descriptorScores).reduce((a, b) => a + b, 0)} / 18`)}
          {bestBrew && (
            <section className={CARD}>
              <h2 className={LABEL}>{bestBrew.taste === 'good' ? 'Your dialled-in recipe' : 'Your last recipe'}</h2>
              <RecipeCard recipe={bestBrew.recipe} />
            </section>
          )}
          <section className={CARD}>
            <h2 className={LABEL}>The pathway</h2>
            <DialInPathway brews={s.brews.map(toPath)} onEdit={editBrew} />
          </section>
          {saveError && <p role="alert" className="text-sm font-bold text-red-700">{saveError}</p>}
          {!finished || s.dirty ? (
            <div className="flex flex-wrap justify-end gap-3">
              <button type="button" className={SECONDARY} onClick={() => go('notes')}>Back</button>
              <button type="button" className={PRIMARY} onClick={() => save('complete')} disabled={saving}>
                {saving ? <Loader2 size={14} className="animate-spin" aria-hidden="true" /> : <Check size={14} aria-hidden="true" />} {finished ? 'Save changes' : 'Save session'}
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              <p role="status" className="text-sm font-bold text-zinc-900">Saved to your training history. Reopen it from History any time to add TDS or notes.</p>
              {s.coffee.entryId && <p className="text-sm font-medium text-zinc-700">This coffee is in <Link href="/archive" className="underline underline-offset-4">your journal</Link> too.</p>}
              {s.coffee.entryId && (
                <div className="space-y-2">
                  <button type="button" className={SECONDARY} onClick={saveRecipe} disabled={recipeSaving}>
                    {recipeSaving && <Loader2 size={14} className="animate-spin" aria-hidden="true" />} Save recipe to {s.coffee.name || 'this coffee'}
                  </button>
                  {recipeMsg && <p role="status" className="text-sm font-medium text-zinc-800">{recipeMsg}</p>}
                </div>
              )}
              <div className="flex flex-wrap gap-3">
                <Link href="/train?view=history" className={SECONDARY}>View history</Link>
                <button type="button" className={PRIMARY} onClick={startOver}>Start another dial-in</button>
              </div>
            </div>
          )}
        </div>
      )}

      {!pendingResume && s.step !== 'done' && hasProgress(s) && (
        <div className="mt-10 border-t border-zinc-200 pt-4 space-y-2" data-testid="save-bar">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm font-medium text-zinc-700" data-testid="save-status">{saveStatus}</p>
            <button type="button" className={SECONDARY} onClick={() => save(finished ? 'complete' : 'in_progress')} disabled={saving || (!!s.savedId && !s.dirty)}>
              {saving && <Loader2 size={14} className="animate-spin" aria-hidden="true" />} {finished ? 'Save changes' : 'Save & finish later'}
            </button>
          </div>
          {saveMsg && (
            <p role="status" className="text-sm font-bold text-zinc-900">
              {saveMsg} <Link href="/train?view=history" className="underline underline-offset-4">Go to History</Link>
            </p>
          )}
          {saveError && <p role="alert" className="text-sm font-bold text-red-700">{saveError}</p>}
        </div>
      )}
    </div>
  )
}

// ── Steps ───────────────────────────────────────────────────────────────────

function DescriptorForm({ descriptors, onChange, intro }: { descriptors: Record<string, string>; onChange: (k: string, v: string) => void; intro: string }) {
  return (
    <section className={CARD} data-testid="descriptor-form">
      <h2 className={LABEL}>Descriptors</h2>
      <p className="text-sm font-medium text-zinc-700">{intro}</p>
      <div className="grid gap-3">
        {DESCRIPTOR_ATTRS.map(a => (
          <Field key={a.key} id={`di-desc-${a.key}`} label={a.label}>
            <input id={`di-desc-${a.key}`} className={INPUT} value={descriptors[a.key] ?? ''} onChange={e => onChange(a.key, e.target.value)} />
          </Field>
        ))}
      </div>
    </section>
  )
}

const MATCH_TEXT = { exact: 'matches', close: 'close to', family: 'same family as', none: '' } as const

function ScoreForm({ descriptors, roasterNotes, scores, onChange }: {
  descriptors: Record<string, string>; roasterNotes: string[]; scores: Record<string, number>; onChange: (k: string, v: number) => void
}) {
  const total = Object.values(scores).reduce((a, b) => a + b, 0)
  return (
    <section className={CARD} data-testid="score-form">
      <div className="flex items-baseline justify-between">
        <h2 className={LABEL}>Descriptor score</h2>
        <p className="text-2xl font-black text-zinc-900" data-testid="score-total">{total} <span className="text-[11px] font-bold text-zinc-600">/ 18</span></p>
      </div>
      <div className="space-y-5">
        {DESCRIPTOR_ATTRS.map(a => {
          const mine = descriptors[a.key] ?? ''
          const hints = mine.split(',').map(x => x.trim()).filter(Boolean)
            .map(m => ({ m, ...matchDescriptor(m, roasterNotes) }))
            .filter(h => h.match !== 'none')
          return (
            <fieldset key={a.key} className="space-y-2">
              <legend className="text-sm font-black text-zinc-900">{a.label}: <span className="font-medium text-zinc-700">{mine || 'no descriptor'}</span></legend>
              {hints.length > 0 && (
                <p className="text-[11px] font-bold text-emerald-800">
                  {hints.map(h => `"${h.m}" ${MATCH_TEXT[h.match]} "${h.with}"`).join(' · ')}
                </p>
              )}
              <div className="flex gap-2">
                {[0, 1, 2, 3].map(n => (
                  <button key={n} type="button" aria-pressed={scores[a.key] === n} aria-label={`${a.label}: ${n} of 3`}
                    onClick={() => onChange(a.key, n)}
                    className={`h-11 w-11 rounded-full text-sm font-black transition ${scores[a.key] === n ? 'bg-zinc-900 text-white' : 'border-2 border-zinc-200 text-zinc-700 hover:border-zinc-500'}`}>
                    {n}
                  </button>
                ))}
              </div>
            </fieldset>
          )
        })}
      </div>
    </section>
  )
}

function BrewStep({ index, brew, isLatest, budgetBar, canBrewAgain, onChange, onMeasure, onOverride, onNext, onStartNext, onForward, onEdit, onFinish, header }: {
  index: number
  brew: BrewState
  isLatest: boolean
  budgetBar: React.ReactNode
  canBrewAgain: boolean
  onChange: (f: (b: BrewState) => BrewState) => void
  onMeasure: (patch: Partial<Pick<BrewState, 'tds' | 'beverage'>>) => void
  onOverride: (recipe: Recipe, note: string) => void
  onNext: () => void
  onStartNext: () => void
  onForward: () => void
  onEdit: () => void
  onFinish: () => void
  header: (t: string, s?: string) => React.ReactNode
}) {
  const r = brew.recipe
  const drainS = brew.drainEnd.trim() ? parseTime(brew.drainEnd) : null
  const drain = drainS !== null ? drainVerdict(r, drainS) : null
  const tds = toNum(brew.tds)
  const bev = toNum(brew.beverage) ?? estimateBeverage(r)
  const ey = tds !== null ? extractionYield(tds, bev, r.doseG) : null
  const bypass = tds !== null ? bypassFor(tds, bev) : 0
  const locked = !isLatest
  const [editing, setEditing] = useState(false)
  const overrides = recipeDiff(brew.suggested, r)
  const drainText: Record<string, string> = {
    fast: 'too fast', borderline_fast: 'a little fast (keep the grind)', on_target: 'on target',
    borderline_slow: 'a little slow (keep the grind)', slow: 'too slow',
  }

  return (
    <div className="space-y-6" data-testid={`brew-${index + 1}`}>
      {header(`Brew ${index + 1}`, index === 0 ? 'From the decision tree' : 'One change from the last brew')}
      {budgetBar}

      <section className={CARD}>
        <h2 className={LABEL}>{index === 0 ? 'Why this recipe' : 'What changed'}</h2>
        <ul className="space-y-1" data-testid="plan">
          {brew.plan.map(p => <li key={p} className="text-sm font-bold text-zinc-900">{p}</li>)}
        </ul>
        {overrides.length > 0 && (
          <div className="rounded-xl bg-amber-50 border border-amber-300 p-3 space-y-1" data-testid="override">
            <p className="text-[11px] font-black uppercase tracking-widest text-amber-950">Changed by hand</p>
            <ul className="space-y-0.5">
              {overrides.map(o => <li key={o.key} className="text-sm font-bold text-amber-950">{o.label}: {o.to} <span className="font-medium">(suggested {o.from})</span></li>)}
            </ul>
            {brew.overrideNote && <p className="text-sm font-medium text-amber-950 hang-quote">&ldquo;{brew.overrideNote}&rdquo;</p>}
          </div>
        )}
        {editing ? (
          <OverrideEditor
            recipe={r}
            suggested={brew.suggested}
            note={brew.overrideNote}
            onCancel={() => setEditing(false)}
            onApply={(rec, note) => { onOverride(rec, note); setEditing(false) }}
          />
        ) : (
          <>
            <RecipeCard recipe={r} testId="recipe" />
            {!locked && (
              <button type="button" className="inline-flex items-center gap-2 text-[11px] font-black uppercase tracking-widest text-zinc-800 underline underline-offset-4 hover:text-zinc-950" onClick={() => setEditing(true)}>
                <PencilLine size={14} aria-hidden="true" /> {overrides.length > 0 ? 'Edit your changes' : 'Change something by hand'}
              </button>
            )}
          </>
        )}
        <Warnings items={recipeWarnings(r)} />
      </section>

      {!locked && !editing && <Timer cues={brewCues(r)} testId="brew-timer" onDrained={sec => onChange(b => ({ ...b, drainEnd: formatTime(sec) }))} />}

      <section className={CARD}>
        <h2 className={LABEL}>Result</h2>
        <fieldset disabled={locked} className="space-y-4">
          {locked && <p className="text-sm font-medium text-zinc-700">Later brews were based on this result. You can still add TDS and cup weight.</p>}
          <Field id={`di-drain-${index}`} label="Drain finished at (m:ss)" hint={drain ? `${drain.drainS} s from opening: ${drainText[drain.verdict]} (target ${DRAIN_TARGET.minS}–${DRAIN_TARGET.maxS} s)` : 'Tap "Drained" on the timer, or type it.'}>
            <input id={`di-drain-${index}`} inputMode="numeric" className={INPUT} placeholder="e.g. 2:55" value={brew.drainEnd} aria-describedby={`di-drain-${index}-hint`}
              onChange={e => { const v = e.target.value; onChange(b => ({ ...b, drainEnd: v })) }} />
          </Field>
          <fieldset className="space-y-2" data-testid="taste">
            <legend className={`${LABEL} mb-2`}>How does it taste?</legend>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {(Object.keys(TASTE_LABEL) as Taste[]).map(t => (
                <button key={t} type="button" aria-pressed={brew.taste === t} onClick={() => onChange(b => ({ ...b, taste: t }))}
                  className={`min-h-11 rounded-xl border-2 px-4 py-2 text-left text-sm font-bold ${brew.taste === t ? 'border-zinc-900 bg-zinc-900 text-white' : 'border-zinc-200 bg-white text-zinc-800 hover:border-zinc-500'}`}>
                  {TASTE_LABEL[t]}
                </button>
              ))}
            </div>
          </fieldset>
        </fieldset>
        <div className="grid grid-cols-2 gap-3">
          <Field id={`di-tds-${index}`} label="TDS % (optional)">
            <input id={`di-tds-${index}`} inputMode="decimal" className={INPUT} placeholder="e.g. 1.40" value={brew.tds} onChange={e => onMeasure({ tds: e.target.value })} />
          </Field>
          <Field id={`di-bev-${index}`} label="Cup weight (g)" hint={`Blank = about ${estimateBeverage(r)} g`}>
            <input id={`di-bev-${index}`} inputMode="decimal" className={INPUT} aria-describedby={`di-bev-${index}-hint`} value={brew.beverage} onChange={e => onMeasure({ beverage: e.target.value })} />
          </Field>
        </div>
        {ey !== null && (
          <p className="text-sm font-bold text-zinc-900" data-testid="ey">
            Extraction {ey.toFixed(1)}%{bypass > 0 ? ` · over the ${TDS_LIMIT.toFixed(1)}% TDS limit: add about ${bypass} g bypass water` : ''}
          </p>
        )}
      </section>

      {!brew.next && !locked && (
        <div className="flex justify-end">
          <button type="button" className={PRIMARY} onClick={onNext} disabled={!brew.taste && drainS === null}>Get the next change <ArrowRight size={14} aria-hidden="true" /></button>
        </div>
      )}

      {brew.next && (
        <section className="rounded-[1.5rem] border-2 border-zinc-900 bg-white p-5 space-y-2" data-testid="next-change" aria-live="polite">
          <h2 className={LABEL}>{brew.next.kind === 'keep' ? 'Verdict' : 'The one change for the next brew'}</h2>
          <p className="text-lg font-black text-zinc-900">{brew.next.change}</p>
          <p className="text-sm font-medium text-zinc-800">{brew.next.why}</p>
          {brew.next.notes.map(n => <p key={n} className="text-sm font-medium text-zinc-700">{n}</p>)}
        </section>
      )}

      <div className="flex flex-wrap justify-end gap-3">
        {locked ? (
          <>
            <button type="button" className={SECONDARY} onClick={onEdit}>Edit this brew</button>
            <button type="button" className={PRIMARY} onClick={onForward}>Brew {index + 2} <ArrowRight size={14} aria-hidden="true" /></button>
          </>
        ) : brew.next ? (
          <>
            <button type="button" className={SECONDARY} onClick={onFinish}>Finish: descriptors</button>
            {canBrewAgain ? (
              <button type="button" className={PRIMARY} onClick={onStartNext}>Start brew {index + 2} <ArrowRight size={14} aria-hidden="true" /></button>
            ) : (
              <p className="self-center text-sm font-medium text-zinc-700">No coffee left in today&apos;s budget for another brew.</p>
            )}
          </>
        ) : null}
      </div>
    </div>
  )
}

const editValue = (key: RecipeField, v: number) => {
  const f = RECIPE_FIELDS.find(x => x.key === key)!
  return f.unit === 'grind' ? formatGrind(v) : f.unit === 'time' ? formatTime(v) : String(v)
}
const FIELD_HINT: Record<string, string> = { grind: 'e.g. 0.6.5', time: 'm:ss', g: 'grams', c: '°C' }

/** Change any recipe value by hand. The change is logged against the suggestion. */
function OverrideEditor({ recipe, suggested, note, onApply, onCancel }: {
  recipe: Recipe; suggested: Recipe; note: string; onApply: (r: Recipe, note: string) => void; onCancel: () => void
}) {
  const [vals, setVals] = useState<Record<string, string>>(() => Object.fromEntries(RECIPE_FIELDS.map(f => [f.key, editValue(f.key, recipe[f.key])])))
  const [why, setWhy] = useState(note)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [problems, setProblems] = useState<string[]>([])

  const apply = () => {
    const errs: Record<string, string> = {}
    const next = { ...recipe }
    for (const f of RECIPE_FIELDS) {
      const v = parseField(f.key, vals[f.key] ?? '')
      if (v === null) errs[f.key] = f.unit === 'grind' ? 'Use rotation.number.click, e.g. 0.6.5' : f.unit === 'time' ? 'Use m:ss, e.g. 2:00' : 'Enter a number'
      else next[f.key] = v
    }
    setErrors(errs)
    if (Object.keys(errs).length > 0) { setProblems([]); return }
    const p = recipeProblems(next)
    setProblems(p)
    if (p.length === 0) onApply(next, why)
  }

  return (
    <div className="rounded-xl border-2 border-zinc-900 p-4 space-y-4" data-testid="override-editor">
      <p className="text-sm font-medium text-zinc-800">Change any value. It&apos;s logged as a hand change next to the suggestion, and the next suggestion starts from what you actually brewed.</p>
      <div className="grid grid-cols-2 gap-3">
        {RECIPE_FIELDS.map(f => {
          const changed = parseField(f.key, vals[f.key] ?? '') !== suggested[f.key]
          return (
            <Field key={f.key} id={`di-ov-${f.key}`} label={f.label} hint={errors[f.key] ?? (changed ? `Suggested ${editValue(f.key, suggested[f.key])}` : FIELD_HINT[f.unit])}>
              <input id={`di-ov-${f.key}`} className={errors[f.key] ? INPUT.replace('border-zinc-200', 'border-red-600') : changed ? INPUT.replace('border-zinc-200', 'border-amber-500') : INPUT}
                inputMode={f.unit === 'grind' ? 'decimal' : f.unit === 'time' ? 'numeric' : 'decimal'}
                aria-invalid={!!errors[f.key]} aria-describedby={`di-ov-${f.key}-hint`}
                value={vals[f.key] ?? ''} onChange={e => { const v = e.target.value; setVals(p => ({ ...p, [f.key]: v })) }} />
            </Field>
          )
        })}
      </div>
      <Field id="di-ov-note" label="Why? (optional)">
        <input id="di-ov-note" className={INPUT} placeholder="e.g. Kettle only reaches 93 °C" value={why} onChange={e => setWhy(e.target.value)} />
      </Field>
      {problems.length > 0 && (
        <ul role="alert" className="space-y-1">{problems.map(p => <li key={p} className="text-sm font-bold text-red-700">{p}</li>)}</ul>
      )}
      <div className="flex flex-wrap justify-end gap-3">
        <button type="button" className={SECONDARY} onClick={() => setVals(Object.fromEntries(RECIPE_FIELDS.map(f => [f.key, editValue(f.key, suggested[f.key])])))}>Back to the suggestion</button>
        <button type="button" className={SECONDARY} onClick={onCancel}>Cancel</button>
        <button type="button" className={PRIMARY} onClick={apply}>Use this recipe</button>
      </div>
    </div>
  )
}
