'use client'

import { useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import { Camera, Loader2, RotateCcw, Search, Wrench, X, Check, Thermometer, Scale, Timer, Droplets, Gauge, Coffee } from 'lucide-react'
import { suggestBrewRecipe, type BrewInput } from '@/app/actions/brew-buddy'
import { compressImageFile } from '@/lib/image-compress'
import {
  BREW_DESCRIPTION_MIN, BREW_DESCRIPTION_MAX, BREW_MAX_IMAGES, CONDITIONS_MAX, type BrewRecipe,
} from '@/lib/brew-buddy'

export interface JournalOption {
  id: string
  name: string | null
  roaster: string | null
  method: string | null
  rating: number | null
  date: string | null
}

type Source = 'text' | 'photo' | 'entry'
const SOURCES: { id: Source; label: string }[] = [
  { id: 'text', label: 'Describe it' },
  { id: 'photo', label: 'Photo of the bag' },
  { id: 'entry', label: 'From my journal' },
]

export default function BrewBuddy({ equipment, entries }: { equipment: string | null; entries: JournalOption[] }) {
  const [source, setSource] = useState<Source>('text')
  const [description, setDescription] = useState('')
  const [images, setImages] = useState<string[]>([])
  const [query, setQuery] = useState('')
  const [entryId, setEntryId] = useState<string | null>(null)
  const [conditions, setConditions] = useState('')
  const [phase, setPhase] = useState<'idle' | 'loading' | 'done'>('idle')
  const [recipe, setRecipe] = useState<BrewRecipe | null>(null)
  const [error, setError] = useState<string | null>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  // Bumped on every new request or cancel, so a late reply is ignored.
  const attemptRef = useRef(0)

  const chosen = entries.find(e => e.id === entryId) ?? null
  const matches = useMemo(() => {
    const q = query.trim().toLowerCase()
    const list = q ? entries.filter(e => `${e.name ?? ''} ${e.roaster ?? ''}`.toLowerCase().includes(q)) : entries
    return list.slice(0, 8)
  }, [entries, query])

  const ready =
    source === 'text' ? description.trim().length >= BREW_DESCRIPTION_MIN
    : source === 'photo' ? images.length > 0
    : entryId !== null

  async function addPhotos(files: FileList | null) {
    if (!files || files.length === 0) return
    setError(null)
    try {
      const room = BREW_MAX_IMAGES - images.length
      const next = await Promise.all(Array.from(files).slice(0, Math.max(0, room)).map(compressImageFile))
      setImages(prev => [...prev, ...next].slice(0, BREW_MAX_IMAGES))
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not read that photo.')
    } finally {
      if (inputRef.current) inputRef.current.value = ''
    }
  }

  async function submit(e?: React.FormEvent) {
    e?.preventDefault()
    if (!ready || phase === 'loading') return
    const cond = conditions.trim() || undefined
    const input: BrewInput =
      source === 'text' ? { source, description: description.trim(), conditions: cond }
      : source === 'photo' ? { source, images, conditions: cond }
      : { source, entryId: entryId!, conditions: cond }
    const attempt = ++attemptRef.current
    setError(null); setRecipe(null); setPhase('loading')
    try {
      const res = await suggestBrewRecipe(input)
      if (attempt !== attemptRef.current) return
      if (res.error !== undefined) { setError(res.error); setPhase('idle') }
      else { setRecipe(res.recipe); setPhase('done') }
    } catch {
      if (attempt !== attemptRef.current) return
      setError('Something went wrong — try again.'); setPhase('idle')
    }
  }

  function backToForm() {
    attemptRef.current++
    setPhase('idle'); setRecipe(null)
  }

  const chip = (on: boolean) =>
    `px-4 py-2 rounded-xl border text-[10px] font-black uppercase tracking-widest transition-colors ${on ? 'bg-primary text-primary-foreground border-primary' : 'bg-muted/40 text-muted-foreground border-border hover:border-primary/40'}`

  return (
    <div className="space-y-6">
      {/* Gear in use */}
      <div className="flex items-start justify-between gap-4 rounded-[1.75rem] border border-border bg-muted/30 px-5 py-4" data-testid="gear-summary">
        <div className="space-y-1 min-w-0">
          <p className="text-[9px] font-black uppercase tracking-[0.3em] text-muted-foreground/60 italic flex items-center gap-2"><Wrench size={11} /> Your gear</p>
          {equipment
            ? <p className="text-xs text-muted-foreground whitespace-pre-line line-clamp-3">{equipment}</p>
            : <p className="text-xs text-muted-foreground">No gear saved yet. Recipes will assume a standard pourover setup.</p>}
        </div>
        <Link href="/settings" className="shrink-0 text-[9px] font-black uppercase tracking-widest text-primary hover:underline">{equipment ? 'Edit' : 'Add gear'}</Link>
      </div>

      {phase !== 'done' && (
        <form onSubmit={submit} className="p-6 md:p-8 bg-card border border-border rounded-[2.5rem] shadow-sm space-y-6" aria-label="Brew Buddy">
          {/* Coffee source */}
          <div className="space-y-3">
            <p className="text-[9px] font-black uppercase tracking-[0.3em] text-muted-foreground/60 italic">Which coffee?</p>
            <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Which coffee?">
              {SOURCES.map(s => (
                <button key={s.id} type="button" role="radio" aria-checked={source === s.id} disabled={phase === 'loading'}
                  onClick={() => { setSource(s.id); setError(null) }} className={chip(source === s.id)}>
                  {s.label}
                </button>
              ))}
            </div>

            {source === 'text' && (
              <textarea
                value={description} onChange={e => setDescription(e.target.value)} maxLength={BREW_DESCRIPTION_MAX} rows={3}
                aria-label="Describe the coffee" disabled={phase === 'loading'}
                placeholder="e.g. Sey Guji Hambela, Ethiopia natural, light roast — blueberry, bergamot"
                className="w-full resize-none rounded-[1.5rem] border border-border bg-muted/40 p-4 text-sm font-medium text-foreground placeholder:text-muted-foreground/40 outline-none focus:border-primary"
              />
            )}

            {source === 'photo' && (
              <div className="space-y-3">
                <input ref={inputRef} type="file" accept="image/*" multiple className="sr-only" aria-label="Photo of the coffee bag" onChange={e => addPhotos(e.target.files)} />
                {images.length > 0 && (
                  <div className="flex gap-3">
                    {images.map((b64, i) => (
                      <div key={i} className="relative">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={`data:image/jpeg;base64,${b64}`} alt={`Bag photo ${i + 1}`} className="h-20 w-20 object-cover rounded-2xl border border-border" />
                        <button type="button" aria-label={`Remove photo ${i + 1}`} disabled={phase === 'loading'}
                          onClick={() => setImages(prev => prev.filter((_, j) => j !== i))}
                          className="absolute -top-2 -right-2 h-6 w-6 rounded-full bg-card border border-border flex items-center justify-center text-muted-foreground hover:text-foreground">
                          <X size={12} />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
                {images.length < BREW_MAX_IMAGES && (
                  <button type="button" disabled={phase === 'loading'} onClick={() => inputRef.current?.click()}
                    className="w-full flex items-center justify-center gap-3 py-4 rounded-[1.5rem] border border-dashed border-border text-[10px] font-black uppercase tracking-[0.2em] text-muted-foreground hover:border-primary/40">
                    <Camera size={16} /> {images.length ? 'Add another photo' : 'Take or choose a photo'}
                  </button>
                )}
              </div>
            )}

            {source === 'entry' && (
              <div className="space-y-2">
                {entries.length === 0 ? (
                  <p className="text-xs text-muted-foreground">No coffees in your journal yet.</p>
                ) : chosen ? (
                  <div className="flex items-center justify-between gap-3 rounded-[1.5rem] border border-primary bg-muted/40 px-4 py-3" data-testid="chosen-entry">
                    <div className="min-w-0">
                      <p className="text-sm font-black uppercase tracking-tight truncate">{chosen.name ?? 'Untitled'}</p>
                      <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground truncate">
                        {[chosen.roaster, chosen.method, chosen.rating !== null ? `rated ${chosen.rating}` : null].filter(Boolean).join(' · ')}
                      </p>
                    </div>
                    <button type="button" disabled={phase === 'loading'} onClick={() => setEntryId(null)} className="text-[9px] font-black uppercase tracking-widest text-primary hover:underline">Change</button>
                  </div>
                ) : (
                  <>
                    <div className="flex items-center gap-2 rounded-[1.5rem] border border-border bg-muted/40 px-4">
                      <Search size={14} className="text-muted-foreground/60" />
                      <input value={query} onChange={e => setQuery(e.target.value)} aria-label="Search your journal" placeholder="Search by coffee or roaster"
                        className="flex-1 bg-transparent py-3 text-sm font-medium outline-none text-foreground placeholder:text-muted-foreground/40" />
                    </div>
                    <ul className="rounded-[1.5rem] border border-border overflow-hidden divide-y divide-border" aria-label="Your coffees">
                      {matches.length === 0 && <li className="px-4 py-3 text-xs text-muted-foreground">No matches.</li>}
                      {matches.map(e => (
                        <li key={e.id}>
                          <button type="button" onClick={() => setEntryId(e.id)} className="w-full text-left px-4 py-3 hover:bg-muted/50">
                            <span className="block text-xs font-black uppercase tracking-tight">{e.name ?? 'Untitled'}</span>
                            <span className="block text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                              {[e.roaster, e.method, e.rating !== null ? `rated ${e.rating}` : null, e.date].filter(Boolean).join(' · ')}
                            </span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  </>
                )}
              </div>
            )}
          </div>

          {/* Conditions */}
          <div className="space-y-2">
            <label htmlFor="brew-conditions" className="text-[9px] font-black uppercase tracking-[0.3em] text-muted-foreground/60 italic">
              Anything for this brew? <span className="normal-case tracking-normal not-italic font-bold text-muted-foreground/40">(optional)</span>
            </label>
            <textarea
              id="brew-conditions" value={conditions} onChange={e => setConditions(e.target.value)} maxLength={CONDITIONS_MAX} rows={2} disabled={phase === 'loading'}
              placeholder="e.g. On the Origami, aiming for clarity over sweetness, 15g dose"
              className="w-full resize-none rounded-[1.5rem] border border-border bg-muted/40 p-4 text-sm font-medium text-foreground placeholder:text-muted-foreground/40 outline-none focus:border-primary"
            />
          </div>

          {error && <p className="text-[10px] font-black uppercase tracking-wider text-red-400" role="alert">{error}</p>}

          {phase === 'loading' ? (
            <div className="flex items-center justify-between gap-3">
              <p className="flex items-center gap-2 text-[10px] font-black uppercase tracking-[0.2em] text-muted-foreground" role="status">
                <Loader2 size={14} className="animate-spin" /> Working out your recipe…
              </p>
              <button type="button" onClick={backToForm} className="text-[10px] font-black uppercase tracking-widest text-muted-foreground hover:text-foreground">Cancel</button>
            </div>
          ) : (
            <button type="submit" disabled={!ready}
              className="w-full flex items-center justify-center gap-3 py-5 bg-primary text-primary-foreground rounded-[2rem] text-[10px] font-black uppercase tracking-[0.2em] hover:opacity-90 shadow-xl disabled:opacity-40 disabled:pointer-events-none">
              <Coffee size={16} /> Get a recipe
            </button>
          )}
        </form>
      )}

      {phase === 'done' && recipe && <RecipeCard recipe={recipe} onBack={backToForm} />}
    </div>
  )
}

function Stat({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-border bg-muted/30 px-4 py-3 space-y-1">
      <p className="text-[8px] font-black uppercase tracking-[0.25em] text-muted-foreground/60 flex items-center gap-1.5">{icon} {label}</p>
      <p className="text-sm font-black text-foreground">{value}</p>
    </div>
  )
}

function RecipeCard({ recipe: r, onBack }: { recipe: BrewRecipe; onBack: () => void }) {
  const coffeeLine = [r.coffee.roaster, r.coffee.origin?.join(', '), r.coffee.process?.join(', ')].filter(Boolean).join(' · ')
  return (
    <div className="p-6 md:p-10 bg-card border border-border rounded-[2.5rem] shadow-sm space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500" data-testid="recipe">
      <div className="space-y-1">
        <p className="text-[9px] font-black uppercase tracking-[0.3em] text-muted-foreground/60 italic">{r.coffee.name ?? 'Your coffee'}{coffeeLine ? ` · ${coffeeLine}` : ''}</p>
        <h2 className="text-3xl font-black italic uppercase tracking-tighter text-foreground leading-none">{r.method}</h2>
        {r.summary && <p className="text-sm text-muted-foreground leading-relaxed pt-1">{r.summary}</p>}
      </div>

      <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
        <Stat icon={<Scale size={10} />} label="Dose" value={`${r.dose_g} g`} />
        <Stat icon={<Droplets size={10} />} label={r.is_espresso ? 'Yield' : 'Water'} value={`${r.water_g} g`} />
        <Stat icon={<Gauge size={10} />} label="Ratio" value={`1:${r.ratio}`} />
        <Stat icon={<Coffee size={10} />} label="Grind" value={r.grind.setting ?? r.grind.description ?? '—'} />
        <Stat icon={<Thermometer size={10} />} label="Water temp" value={r.water_temp_c !== null ? `${r.water_temp_c}°C / ${r.water_temp_f}°F` : '—'} />
        <Stat icon={<Timer size={10} />} label="Total time" value={r.total_time ?? '—'} />
      </div>
      {r.grind.setting && r.grind.description && <p className="text-[11px] text-muted-foreground -mt-3">Grind: {r.grind.description}</p>}
      {(r.filter || r.water) && (
        <div className="text-[11px] text-muted-foreground space-y-1">
          {r.filter && <p><span className="font-black uppercase tracking-widest text-[9px]">Filter</span> · {r.filter}</p>}
          {r.water && <p><span className="font-black uppercase tracking-widest text-[9px]">Water</span> · {r.water}</p>}
        </div>
      )}

      <div className="space-y-3">
        <p className="text-[9px] font-black uppercase tracking-[0.3em] text-muted-foreground/60 italic">Steps</p>
        <ol className="space-y-2">
          {r.steps.map((s, i) => (
            <li key={i} className="flex gap-3 text-sm">
              <span className="shrink-0 w-12 text-[11px] font-black text-foreground tabular-nums">{s.at ?? `${i + 1}.`}</span>
              <span className="flex-1 text-muted-foreground leading-relaxed">{s.action}</span>
              {s.water_g !== null && <span className="shrink-0 text-[11px] font-black text-foreground tabular-nums">{s.water_g} g</span>}
            </li>
          ))}
        </ol>
      </div>

      {r.why.length > 0 && (
        <div className="space-y-2">
          <p className="text-[9px] font-black uppercase tracking-[0.3em] text-muted-foreground/60 italic">Why this recipe</p>
          <ul className="space-y-1.5">
            {r.why.map((w, i) => <li key={i} className="text-sm text-muted-foreground flex gap-2"><Check size={14} className="shrink-0 mt-0.5" />{w}</li>)}
          </ul>
        </div>
      )}

      {r.adjust.length > 0 && (
        <div className="space-y-2">
          <p className="text-[9px] font-black uppercase tracking-[0.3em] text-muted-foreground/60 italic">If it tastes…</p>
          <ul className="space-y-1.5">
            {r.adjust.map((a, i) => (
              <li key={i} className="text-sm text-muted-foreground"><span className="font-black text-foreground">{a.if}</span> → {a.then}</li>
            ))}
          </ul>
        </div>
      )}

      {r.equipment_notes && <p className="text-[11px] text-muted-foreground border-l-2 border-border pl-3">{r.equipment_notes}</p>}

      <p className="text-[9px] font-bold uppercase tracking-widest text-muted-foreground/40">A starting point. Taste and adjust.</p>

      <button type="button" onClick={onBack}
        className="flex items-center gap-2 mx-auto px-6 py-3 bg-card border border-border rounded-2xl text-[10px] font-black uppercase tracking-[0.2em] hover:bg-primary hover:text-primary-foreground transition-all">
        <RotateCcw size={12} /> Try another
      </button>
    </div>
  )
}
