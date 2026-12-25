'use client'

import { useEffect, useState } from 'react'
import { AlertCircle, Loader2, PencilLine, Plus, Trash2, Trophy, FlaskConical } from 'lucide-react'
import { deleteBrew, getBrews, saveBrew } from '@/app/actions/brews'
import { BREW_TEXT_MAX, bestBrew, brewSpecs, formatTime, newestFirst, type Brew, type BrewFields } from '@/lib/brews'
import { BREW_METHODS } from '@/lib/coffee-data'
import { formatDay, localToday } from '@/lib/dates'

type Draft = Record<keyof BrewFields, string>
const RECIPE: (keyof BrewFields)[] = ['method', 'grinder', 'grind_setting', 'dose_g', 'water_g', 'temp_c']

const EMPTY: Draft = {
  brewed_on: '', method: '', grinder: '', grind_setting: '', dose_g: '', water_g: '', yield_g: '', temp_c: '', time_s: '',
  tds: '', extraction: '', rating: '', taste: '', next_try: '', notes: '',
}

/** A saved brew as form text. A calculated extraction stays blank, so it keeps following the TDS. */
function toDraft(b: Brew, keys = Object.keys(EMPTY) as (keyof BrewFields)[]): Draft {
  const d = { ...EMPTY }
  for (const k of keys) {
    if (k === 'time_s') d[k] = b.time_s === null ? '' : formatTime(b.time_s)
    else if (k === 'extraction' && b.extraction_calculated) d[k] = ''
    else d[k] = b[k] === null ? '' : String(b[k])
  }
  return d
}

const LABEL = 'block text-[11px] font-black uppercase tracking-widest text-muted-foreground'
const INPUT = 'mt-1 w-full min-w-0 rounded-xl border border-border bg-card px-3 py-2.5 text-sm font-medium text-foreground placeholder:text-muted-foreground'
const SMALL_BUTTON = 'flex items-center gap-1.5 rounded-xl border border-border px-3 py-2.5 text-[11px] font-black uppercase tracking-widest text-foreground hover:bg-muted'

export default function BrewLog({ entryId }: { entryId: string }) {
  const [brews, setBrews] = useState<Brew[] | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [attempt, setAttempt] = useState(0)
  // What the form is editing: a brew's id, 'new', or nothing.
  const [editing, setEditing] = useState<string | null>(null)
  const [draft, setDraft] = useState<Draft>(EMPTY)
  const [confirming, setConfirming] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    getBrews(entryId)
      .then(r => {
        if (cancelled) return
        if (r.error !== undefined) setLoadError(r.error)
        else setBrews(r.brews)
      })
      .catch(() => { if (!cancelled) setLoadError("Couldn't load your brews. Check your connection.") })
    return () => { cancelled = true }
  }, [entryId, attempt])

  const best = brews ? bestBrew(brews) : null
  const latest = brews?.[0] ?? null
  // Start from the best brew, else the last one.
  const startFrom = best ?? latest

  const openNew = () => {
    setDraft({ ...(startFrom ? toDraft(startFrom, RECIPE) : EMPTY), brewed_on: localToday() })
    setError(null); setConfirming(null); setEditing('new')
  }
  const openEdit = (b: Brew) => { setDraft(toDraft(b)); setError(null); setConfirming(null); setEditing(b.id) }

  const save = async () => {
    if (busy || !brews) return
    setBusy(true); setError(null)
    try {
      const r = await saveBrew(entryId, editing === 'new' ? null : editing, draft)
      if (r.error !== undefined) setError(r.error)
      else {
        setBrews([r.brew, ...brews.filter(b => b.id !== r.brew.id)].sort(newestFirst))
        setEditing(null)
      }
    } catch {
      setError("Couldn't save the brew. Check your connection and try again.")
    } finally {
      setBusy(false)
    }
  }

  const remove = async (id: string) => {
    if (busy || !brews) return
    setBusy(true); setError(null)
    try {
      const r = await deleteBrew(id)
      if (r.error !== undefined) setError(r.error)
      else { setBrews(brews.filter(b => b.id !== id)); setConfirming(null) }
    } catch {
      setError("Couldn't delete the brew. Check your connection and try again.")
    } finally {
      setBusy(false)
    }
  }

  const field = (k: keyof BrewFields, label: string, props: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <label className={LABEL}>
      {label}
      <input {...props} value={draft[k]} onChange={e => { const v = e.target.value; setDraft(d => ({ ...d, [k]: v })) }} className={INPUT} />
    </label>
  )
  const longField = (k: 'taste' | 'next_try' | 'notes', label: string, placeholder: string) => (
    <label className={LABEL}>
      {label}
      <textarea rows={2} maxLength={BREW_TEXT_MAX[k]} placeholder={placeholder} value={draft[k]}
        onChange={e => { const v = e.target.value; setDraft(d => ({ ...d, [k]: v })) }} className={`${INPUT} resize-none`} />
    </label>
  )
  const errorLine = error && (
    <p role="alert" className="flex items-start gap-2 text-sm text-destructive">
      <AlertCircle size={14} className="shrink-0 mt-0.5" aria-hidden="true" /> {error}
    </p>
  )

  const form = (
    <form onSubmit={e => { e.preventDefault(); save() }} className="space-y-4 rounded-2xl border border-border bg-muted/30 p-4" aria-label={editing === 'new' ? 'Add a brew' : 'Edit brew'}>
      <div className="grid grid-cols-2 gap-3">
        {field('brewed_on', 'Date', { type: 'date', required: true })}
        {field('method', 'Brewer', { maxLength: BREW_TEXT_MAX.method, placeholder: 'V60', list: `brewers-${entryId}` })}
        {field('grinder', 'Grinder', { maxLength: BREW_TEXT_MAX.grinder, placeholder: 'K-Ultra' })}
        {field('grind_setting', 'Grind setting', { maxLength: BREW_TEXT_MAX.grind_setting, placeholder: '6.2' })}
        {field('dose_g', 'Coffee (g)', { inputMode: 'decimal', placeholder: '15' })}
        {field('water_g', 'Water (g)', { inputMode: 'decimal', placeholder: '240' })}
        {field('temp_c', 'Temp (°C or °F)', { inputMode: 'decimal', placeholder: '94' })}
        {field('time_s', 'Time', { placeholder: '2:45' })}
        {field('yield_g', 'Drink weight (g)', { inputMode: 'decimal', placeholder: '210' })}
        {field('tds', 'TDS (%)', { inputMode: 'decimal', placeholder: '1.40' })}
        {field('extraction', 'Extraction (%)', { inputMode: 'decimal', placeholder: 'From TDS' })}
        {field('rating', 'Score (1–10)', { inputMode: 'decimal', placeholder: '8' })}
      </div>
      <datalist id={`brewers-${entryId}`}>{BREW_METHODS.map(m => <option key={m} value={m} />)}</datalist>
      {longField('taste', 'How it tasted', 'Sweet, a little sharp at the end')}
      {longField('next_try', 'Next time', 'Two clicks finer')}
      {longField('notes', 'Notes', 'Pours, water, filter')}
      {errorLine}
      <div className="flex gap-2">
        <button type="submit" disabled={busy} className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-primary px-4 py-3 text-[11px] font-black uppercase tracking-widest text-primary-foreground disabled:opacity-50">
          {busy && <Loader2 size={12} className="animate-spin" aria-hidden="true" />} Save brew
        </button>
        <button type="button" disabled={busy} onClick={() => { setEditing(null); setError(null) }} className={SMALL_BUTTON}>Cancel</button>
      </div>
    </form>
  )

  return (
    <section className="space-y-4" data-testid="brew-log">
      <div className="flex items-center justify-between gap-3">
        <h3 className="text-[11px] font-black uppercase tracking-widest text-muted-foreground flex items-center gap-2 italic">
          <FlaskConical size={12} aria-hidden="true" /> Brews{brews && brews.length > 0 ? ` (${brews.length})` : ''}
        </h3>
        {brews && editing === null && (
          <button type="button" onClick={openNew} className={SMALL_BUTTON}><Plus size={12} aria-hidden="true" /> Add brew</button>
        )}
      </div>

      {loadError ? (
        <div role="alert" className="flex items-center justify-between gap-3 text-sm text-destructive">
          <span>{loadError}</span>
          <button type="button" onClick={() => { setLoadError(null); setAttempt(a => a + 1) }} className={SMALL_BUTTON}>Try again</button>
        </div>
      ) : brews === null ? (
        <p role="status" className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 size={14} className="animate-spin" aria-hidden="true" /> Loading brews</p>
      ) : (
        <>
          {editing === 'new' && form}
          {brews.length === 0 && editing === null && (
            <p className="text-sm text-muted-foreground">No brews yet. Add how you made it, and your best one will be here next time.</p>
          )}
          {startFrom && editing === null && (best || latest?.next_try) && (
            <div className="rounded-2xl border border-primary/30 bg-muted/30 px-4 py-3 space-y-1" data-testid="brew-start">
              <p className={LABEL}>{best ? `Your best so far (${best.rating}/10)` : 'From last time'}</p>
              {best && <p className="text-sm font-bold text-foreground break-words">{[best.method, brewSpecs(best)].filter(Boolean).join(' · ') || 'No recipe saved'}</p>}
              {latest?.next_try && <p className="text-sm text-foreground break-words">Try next: {latest.next_try}</p>}
            </div>
          )}
          {errorLine && editing === null && errorLine}
          <ul className="space-y-2">
            {brews.map(b => editing === b.id ? <li key={b.id}>{form}</li> : (
              <li key={b.id} className="rounded-2xl border border-border px-4 py-3 space-y-2">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 space-y-1">
                    <p className="text-sm font-black text-foreground break-words">
                      {b.method ?? 'Brew'}
                      {b.id === best?.id && <span className="ml-2 inline-flex items-center gap-1 rounded-full bg-primary px-2 py-0.5 align-middle text-[11px] uppercase tracking-widest text-primary-foreground"><Trophy size={10} aria-hidden="true" /> Best</span>}
                    </p>
                    <p className="text-[11px] text-muted-foreground">
                      {formatDay(b.brewed_on, { month: 'short', day: 'numeric', year: 'numeric' })}{b.source === 'claude' ? ' · via Claude' : ''}
                    </p>
                  </div>
                  {b.rating !== null && <p className="shrink-0 text-sm font-black text-foreground">{b.rating}<span className="text-muted-foreground">/10</span></p>}
                </div>
                {brewSpecs(b) && <p className="text-sm text-foreground break-words">{brewSpecs(b)}</p>}
                {b.taste && <p className="text-sm text-muted-foreground break-words">{b.taste}</p>}
                {b.next_try && <p className="text-sm text-foreground break-words"><span className="font-bold">Next:</span> {b.next_try}</p>}
                {b.notes && <p className="text-sm text-muted-foreground break-words">{b.notes}</p>}
                {editing === null && (confirming === b.id ? (
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm text-foreground">Delete this brew?</span>
                    <button type="button" disabled={busy} onClick={() => remove(b.id)} className={`${SMALL_BUTTON} text-destructive`}>{busy ? 'Deleting' : 'Delete'}</button>
                    <button type="button" disabled={busy} onClick={() => setConfirming(null)} className={SMALL_BUTTON}>Keep</button>
                  </div>
                ) : (
                  <div className="flex gap-2">
                    <button type="button" disabled={busy} onClick={() => openEdit(b)} className={SMALL_BUTTON}><PencilLine size={12} aria-hidden="true" /> Edit</button>
                    <button type="button" disabled={busy} onClick={() => { setError(null); setConfirming(b.id) }} aria-label="Delete brew" className={SMALL_BUTTON}><Trash2 size={12} aria-hidden="true" /></button>
                  </div>
                ))}
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  )
}
