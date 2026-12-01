'use client'

import { useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import { Camera, Loader2, RotateCcw, Search, Wrench, X, Coffee, History, Star, Trash2 } from 'lucide-react'
import { formatDistanceToNow } from 'date-fns'
import { suggestBrewRecipe, saveRecipeToCoffee, removeSavedRecipe, type BrewInput } from '@/app/actions/brew-buddy'
import LogEntryForm, { type CoffeeLog } from '@/components/LogEntryForm'
import { SAVED_NOTE_MAX, SAVED_PER_COFFEE_MAX, coffeeKey, matchEntry, type SavedRecipe } from '@/lib/saved-recipes'
import { compressImageFile } from '@/lib/image-compress'
import { BREW_HISTORY_MAX, addToHistory, type BrewHistoryItem } from '@/lib/brew-history'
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

interface Props {
  equipment: string | null
  entries: JournalOption[]
  initialHistory?: BrewHistoryItem[]
  initialSaved?: SavedRecipe[]
  /** Open this saved recipe on load (e.g. from a journal entry's link). */
  openSavedId?: string | null
  experienceLevel?: string
}

/** What the recipe on screen is tied to. */
interface RecipeContext { entryId: string | null; savedId: string | null; conditions: string | null }

function prefillFromRecipe(r: BrewRecipe): CoffeeLog {
  return {
    id: '', coffee_name: r.coffee.name ?? '', roaster_name: r.coffee.roaster ?? '',
    origin_country: (r.coffee.origin ?? []).join(', '), entry_type: 'At Home', cafe_name: null,
    brewing_type: r.method, logged_at: new Date().toISOString().slice(0, 10), buy_again: null, rating: null,
    flavor_notes: r.coffee.flavor_notes ?? [], notes: '',
    metadata: { variety: (r.coffee.variety ?? []).join(', ') || null, process: (r.coffee.process ?? []).join(', ') || null, caffeine: '4' },
  }
}

export default function BrewBuddy({ equipment, entries: initialEntries, initialHistory = [], initialSaved = [], openSavedId = null, experienceLevel = 'Beginner' }: Props) {
  // The user's two latest recipes (saved on the server).
  const [history, setHistory] = useState<BrewHistoryItem[]>(initialHistory)
  // Starred recipes, kept until removed.
  const [saved, setSaved] = useState<SavedRecipe[]>(initialSaved)
  // Journal coffees (grows if the user logs one from here).
  const [entries, setEntries] = useState<JournalOption[]>(initialEntries)
  const startSaved = openSavedId ? initialSaved.find(s => s.id === openSavedId) ?? null : null
  const [ctx, setCtx] = useState<RecipeContext>(startSaved
    ? { entryId: startSaved.entryId, savedId: startSaved.id, conditions: startSaved.conditions }
    : { entryId: null, savedId: null, conditions: null })
  const [note, setNote] = useState('')
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)
  const [logFor, setLogFor] = useState<BrewRecipe | null>(null)
  const topRef = useRef<HTMLDivElement>(null)

  const [source, setSource] = useState<Source>('text')
  const [description, setDescription] = useState('')
  const [images, setImages] = useState<string[]>([])
  const [query, setQuery] = useState('')
  const [entryId, setEntryId] = useState<string | null>(null)
  const [conditions, setConditions] = useState('')
  const [phase, setPhase] = useState<'idle' | 'loading' | 'done'>(startSaved ? 'done' : 'idle')
  const [recipe, setRecipe] = useState<BrewRecipe | null>(startSaved?.recipe ?? null)
  const [error, setError] = useState<string | null>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  // Bumped on every new request or cancel, so a late reply is ignored.
  const attemptRef = useRef(0)

  const chosen = entries.find(e => e.id === entryId) ?? null
  const chosenSaved = chosen ? saved.filter(s => coffeeKey(s.roaster, s.coffeeName) === coffeeKey(chosen.roaster, chosen.name)) : []

  // Saved recipes grouped by coffee, newest first.
  const savedGroups = useMemo(() => {
    const groups = new Map<string, { name: string | null; roaster: string | null; items: SavedRecipe[] }>()
    for (const s of saved) {
      const k = coffeeKey(s.roaster, s.coffeeName)
      if (!groups.has(k)) groups.set(k, { name: s.coffeeName, roaster: s.roaster, items: [] })
      groups.get(k)!.items.push(s)
    }
    return [...groups.values()]
  }, [saved])

  // The journal coffee this recipe would be saved to, if we know or can match it.
  const target = recipe
    ? (ctx.entryId ? entries.find(e => e.id === ctx.entryId) ?? null : null) ?? matchEntry(entries, recipe.coffee)
    : null

  function resetSaveUi() { setNote(''); setSaveError(null); setSaving(false) }

  async function saveTo(entryId: string, r: BrewRecipe) {
    setSaving(true); setSaveError(null)
    try {
      const res = await saveRecipeToCoffee({ recipe: r, entryId, conditions: ctx.conditions, note: note.trim() || null })
      if (res.error !== undefined) { setSaveError(res.error); return }
      setSaved(prev => [res.saved, ...prev])
      setCtx(c => ({ ...c, entryId, savedId: res.saved.id }))
      setNote('')
    } catch {
      setSaveError("Couldn't save — try again.")
    } finally {
      setSaving(false)
    }
  }

  async function removeSaved() {
    if (!ctx.savedId) return
    const id = ctx.savedId
    setSaving(true); setSaveError(null)
    try {
      const res = await removeSavedRecipe(id)
      if ('error' in res) { setSaveError(res.error); return }
      setSaved(prev => prev.filter(s => s.id !== id))
      setCtx(c => ({ ...c, savedId: null }))
    } catch {
      setSaveError("Couldn't remove it — try again.")
    } finally {
      setSaving(false)
    }
  }

  function onLogged(newId: string | null) {
    const r = logFor
    setLogFor(null)
    if (!r || !newId) { setSaveError("Couldn't link the new entry — open it from your journal and try again."); return }
    setEntries(prev => [{ id: newId, name: r.coffee.name, roaster: r.coffee.roaster, method: r.method, rating: null, date: new Date().toISOString().slice(0, 10) }, ...prev])
    void saveTo(newId, r)
  }

  function openSaved(s: SavedRecipe) {
    attemptRef.current++
    resetSaveUi()
    setError(null); setRecipe(s.recipe); setPhase('done')
    setCtx({ entryId: s.entryId, savedId: s.id, conditions: s.conditions })
    topRef.current?.scrollIntoView?.({ behavior: 'smooth', block: 'start' })
  }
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
      else {
        resetSaveUi()
        setCtx({ entryId: source === 'entry' ? entryId : null, savedId: null, conditions: cond ?? null })
        setRecipe(res.recipe); setPhase('done')
        const saved = res.saved
        if (saved) setHistory(prev => addToHistory(prev, saved))
      }
    } catch {
      if (attempt !== attemptRef.current) return
      setError('Something went wrong — try again.'); setPhase('idle')
    }
  }

  function openPast(item: BrewHistoryItem) {
    attemptRef.current++
    resetSaveUi()
    setCtx({ entryId: null, savedId: null, conditions: item.conditions })
    setError(null); setRecipe(item.recipe); setPhase('done')
    topRef.current?.scrollIntoView?.({ behavior: 'smooth', block: 'start' })
  }

  function backToForm() {
    attemptRef.current++
    setPhase('idle'); setRecipe(null)
  }


  const savedHere = ctx.savedId ? saved.find(s => s.id === ctx.savedId) ?? null : null
  const saveBar = recipe ? (
    <div className="rounded-[1.5rem] border border-border bg-muted/30 px-4 py-3 space-y-2" data-testid="save-bar">
      {savedHere ? (
        <div className="flex items-center justify-between gap-3">
          <p className="text-[10px] font-black uppercase tracking-widest text-foreground flex items-center gap-1.5 min-w-0">
            <Star size={12} className="fill-current shrink-0" />
            <span className="truncate">Saved to {savedHere.coffeeName ?? 'your coffee'}{savedHere.note ? ` · “${savedHere.note}”` : ''}</span>
          </p>
          <button type="button" onClick={removeSaved} disabled={saving} className="shrink-0 flex items-center gap-1 text-[9px] font-black uppercase tracking-widest text-muted-foreground hover:text-red-500 disabled:opacity-40">
            <Trash2 size={11} /> Remove
          </button>
        </div>
      ) : target ? (
        <div className="space-y-2">
          <input value={note} onChange={e => setNote(e.target.value)} maxLength={SAVED_NOTE_MAX} aria-label="Note for this recipe (optional)"
            placeholder="Add a note (optional), e.g. nailed it"
            className="w-full bg-transparent text-xs font-medium outline-none border-b border-border pb-1 text-foreground placeholder:text-muted-foreground/40" />
          <button type="button" onClick={() => saveTo(target.id, recipe)} disabled={saving}
            className="w-full flex items-center justify-center gap-2 py-3 rounded-2xl bg-primary text-primary-foreground text-[10px] font-black uppercase tracking-[0.2em] hover:opacity-90 disabled:opacity-40">
            {saving ? <Loader2 size={12} className="animate-spin" /> : <Star size={12} />} Save to {target.name ?? 'this coffee'}{target.roaster ? ` (${target.roaster})` : ''}
          </button>
        </div>
      ) : (
        <div className="space-y-1">
          <button type="button" onClick={() => { setSaveError(null); setLogFor(recipe) }} disabled={saving}
            className="w-full flex items-center justify-center gap-2 py-3 rounded-2xl border border-primary text-primary text-[10px] font-black uppercase tracking-[0.2em] hover:bg-primary hover:text-primary-foreground disabled:opacity-40">
            {saving ? <Loader2 size={12} className="animate-spin" /> : <Star size={12} />} Log this coffee to save
          </button>
          <p className="text-[10px] text-muted-foreground/70 text-center">Recipes are saved to a coffee in your journal. You can log it as not tasted yet.</p>
        </div>
      )}
      {saveError && <p role="alert" className="text-[10px] font-black uppercase tracking-wider text-red-400">{saveError}</p>}
    </div>
  ) : null

  const chip = (on: boolean) =>
    `px-4 py-2 rounded-xl border text-[10px] font-black uppercase tracking-widest transition-colors ${on ? 'bg-primary text-primary-foreground border-primary' : 'bg-muted/40 text-muted-foreground border-border hover:border-primary/40'}`

  return (
    <div className="space-y-6" ref={topRef}>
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
                ) : null}
                {chosen && chosenSaved.length > 0 && (
                  <div className="rounded-[1.25rem] border border-border bg-muted/20 px-4 py-3 space-y-2" data-testid="chosen-saved">
                    <p className="text-[10px] font-black uppercase tracking-widest text-muted-foreground flex items-center gap-1.5">
                      <Star size={11} className="fill-current" /> You have {chosenSaved.length} saved {chosenSaved.length === 1 ? 'recipe' : 'recipes'} for this coffee
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {chosenSaved.map(s => (
                        <button key={s.id} type="button" onClick={() => openSaved(s)} className="px-3 py-1.5 rounded-xl border border-border bg-card text-[10px] font-bold text-foreground hover:border-primary/40">
                          {s.recipe.method} · {s.recipe.dose_g} g : {s.recipe.water_g} g{s.note ? ` · ${s.note}` : ''}
                        </button>
                      ))}
                    </div>
                    <p className="text-[10px] text-muted-foreground/70">Or get a new one below — your saved recipes are used as a starting point.</p>
                  </div>
                )}
                {entries.length > 0 && !chosen && (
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

      {phase === 'done' && recipe && <RecipeCard recipe={recipe} onBack={backToForm} saveBar={saveBar} />}

      {/* Saved (starred) recipes, kept until removed */}
      {savedGroups.length > 0 && (
        <section className="space-y-3 pt-4" aria-labelledby="brew-saved" data-testid="brew-saved">
          <h3 id="brew-saved" className="text-[9px] font-black uppercase tracking-[0.3em] text-muted-foreground/60 italic flex items-center gap-2">
            <Star size={11} /> Saved recipes
          </h3>
          {savedGroups.map(g => (
            <div key={coffeeKey(g.roaster, g.name)} className="space-y-2">
              <p className="text-[10px] font-black uppercase tracking-widest text-foreground">{g.name ?? 'Coffee'}{g.roaster ? <span className="text-muted-foreground"> · {g.roaster}</span> : null}</p>
              <ul className="space-y-2">
                {g.items.map(s => {
                  const open = ctx.savedId === s.id && phase === 'done'
                  return (
                    <li key={s.id}>
                      <button type="button" onClick={() => openSaved(s)} aria-current={open ? 'true' : undefined}
                        className={`w-full text-left rounded-[1.25rem] border px-4 py-3 transition-colors ${open ? 'border-primary bg-muted/40' : 'border-border bg-card hover:border-primary/40'}`}>
                        <span className="block text-xs font-black uppercase tracking-tight text-foreground truncate">{s.recipe.method} · {s.recipe.dose_g} g : {s.recipe.water_g} g</span>
                        <span className="block text-[10px] text-muted-foreground truncate" suppressHydrationWarning>
                          {[s.note ? `“${s.note}”` : null, `saved ${formatDistanceToNow(new Date(s.at), { addSuffix: true })}`].filter(Boolean).join(' · ')}
                        </span>
                      </button>
                    </li>
                  )
                })}
              </ul>
            </div>
          ))}
          <p className="text-[9px] font-bold uppercase tracking-widest text-muted-foreground/50">Up to {SAVED_PER_COFFEE_MAX} per coffee. Also shown on the coffee in your journal.</p>
        </section>
      )}

      {/* Recent recipes (this device only) */}
      <section className="space-y-3 pt-4" aria-labelledby="brew-history" data-testid="brew-history">
        <h3 id="brew-history" className="text-[9px] font-black uppercase tracking-[0.3em] text-muted-foreground/60 italic flex items-center gap-2">
          <History size={11} /> Recent recipes
        </h3>
        {history.length === 0 ? (
          <p className="text-xs text-muted-foreground">Your recipes will show here.</p>
        ) : (
          <ul className="space-y-2">
            {history.map(h => {
              const open = recipe === h.recipe && phase === 'done'
              return (
                <li key={h.id}>
                  <button type="button" onClick={() => openPast(h)} aria-current={open ? 'true' : undefined}
                    className={`w-full text-left rounded-[1.5rem] border px-5 py-4 transition-colors ${open ? 'border-primary bg-muted/40' : 'border-border bg-card hover:border-primary/40'}`}>
                    <span className="block text-xs font-black uppercase tracking-tight text-foreground truncate">
                      {[h.recipe.coffee.name ?? 'Coffee', h.recipe.method].join(' · ')}
                    </span>
                    <span className="block text-[10px] font-bold uppercase tracking-widest text-muted-foreground truncate" suppressHydrationWarning>
                      {[`${h.recipe.dose_g} g : ${h.recipe.water_g} g`, formatDistanceToNow(new Date(h.at), { addSuffix: true })].join(' · ')}
                    </span>
                    {h.conditions && <span className="block text-[11px] text-muted-foreground/80 truncate pt-0.5">“{h.conditions}”</span>}
                  </button>
                </li>
              )
            })}
          </ul>
        )}
        <p className="text-[9px] font-bold uppercase tracking-widest text-muted-foreground/50">
          Only your {BREW_HISTORY_MAX} latest recipes are saved.
        </p>
      </section>

      {logFor && (
        <div className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-background/60 backdrop-blur-md p-4" role="dialog" aria-label="Log this coffee">
          <LogEntryForm
            experienceLevel={experienceLevel}
            prefillData={prefillFromRecipe(logFor)}
            prefillNote="Log this coffee to save your recipe — adjust as needed"
            defaultUntasted
            onSaved={onLogged}
            onClose={() => setLogFor(null)}
          />
        </div>
      )}
    </div>
  )
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4 py-3">
      <dt className="text-[9px] font-black uppercase tracking-[0.25em] text-muted-foreground/70 pt-1">{label}</dt>
      <dd className="text-right">{children}</dd>
    </div>
  )
}

function RecipeCard({ recipe: r, onBack, saveBar }: { recipe: BrewRecipe; onBack: () => void; saveBar?: React.ReactNode }) {
  const coffeeLine = [r.coffee.name, r.coffee.roaster].filter(Boolean).join(' · ')
  return (
    <div className="p-6 md:p-10 bg-card border border-border rounded-[2.5rem] shadow-sm space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500" data-testid="recipe">
      <div className="space-y-1">
        {coffeeLine && <p className="text-[9px] font-black uppercase tracking-[0.3em] text-muted-foreground/60 italic">{coffeeLine}</p>}
        <h2 className="text-3xl font-black italic uppercase tracking-tighter text-foreground leading-none">{r.method}</h2>
        {r.summary && <p className="text-sm text-muted-foreground leading-relaxed pt-1">{r.summary}</p>}
      </div>

      {saveBar}

      {/* 1. The settings */}
      <section className="space-y-2" aria-labelledby="recipe-settings">
        <h3 id="recipe-settings" className="text-[9px] font-black uppercase tracking-[0.3em] text-muted-foreground/60 italic">Settings</h3>
        <dl className="divide-y divide-border border-y border-border" data-testid="recipe-settings">
          <Row label="Water temp">
            <span className="text-base font-black text-foreground">{r.water_temp_c !== null ? `${r.water_temp_c}°C` : 'Just off the boil'}</span>
            {r.water_temp_f !== null && <span className="block text-[11px] text-muted-foreground">{r.water_temp_f}°F</span>}
          </Row>
          <Row label="Grind">
            <span className="text-base font-black text-foreground">{r.grind.setting ?? r.grind.description ?? 'Medium'}</span>
            {r.grind.setting && r.grind.description && <span className="block text-[11px] text-muted-foreground">{r.grind.description}</span>}
            {r.grind.setting && (
              <span className="block text-[10px] text-muted-foreground/70 max-w-[16rem] ml-auto pt-1" data-testid="grind-calibration">
                Settings vary with grinder calibration, so treat this as a starting point.
              </span>
            )}
          </Row>
          <Row label={r.is_espresso ? 'Coffee in : out' : 'Coffee : water'}>
            <span className="text-base font-black text-foreground">{r.dose_g} g : {r.water_g} g</span>
            <span className="block text-[11px] text-muted-foreground">1:{r.ratio}{r.is_espresso ? ' (yield)' : ''}</span>
          </Row>
          {r.total_time && (
            <Row label={r.is_espresso ? 'Shot time' : 'Total time'}>
              <span className="text-base font-black text-foreground">{r.total_time}</span>
            </Row>
          )}
          {r.filter && <Row label="Filter"><span className="text-sm font-bold text-foreground">{r.filter}</span></Row>}
          {r.water && <Row label="Water"><span className="text-sm text-muted-foreground max-w-[16rem] block">{r.water}</span></Row>}
        </dl>
      </section>

      {/* 2. The pours */}
      <section className="space-y-3" aria-labelledby="recipe-steps">
        <h3 id="recipe-steps" className="text-[9px] font-black uppercase tracking-[0.3em] text-muted-foreground/60 italic">{r.is_espresso ? 'The shot' : 'The pours'}</h3>
        <ol className="space-y-2" data-testid="recipe-steps">
          {r.steps.map((s, i) => (
            <li key={i} className="flex gap-4 rounded-2xl border border-border bg-muted/30 px-4 py-3">
              <span className="shrink-0 w-12 text-sm font-black text-foreground tabular-nums">{s.at ?? `${i + 1}.`}</span>
              <span className="flex-1 space-y-0.5">
                <span className="block text-sm font-bold text-foreground">{s.action}</span>
                {typeof s.pour_g === 'number' && typeof s.water_g === 'number' && (
                  <span className="block text-[11px] text-muted-foreground tabular-nums">Pour {s.pour_g} g · {s.water_g} g total</span>
                )}
              </span>
            </li>
          ))}
        </ol>
      </section>

      {r.adjust.length > 0 && (
        <section className="space-y-2" aria-labelledby="recipe-adjust">
          <h3 id="recipe-adjust" className="text-[9px] font-black uppercase tracking-[0.3em] text-muted-foreground/60 italic">If it tastes…</h3>
          <ul className="space-y-1">
            {r.adjust.map((a, i) => (
              <li key={i} className="text-sm text-muted-foreground"><span className="font-black text-foreground">{a.if}</span> → {a.then}</li>
            ))}
          </ul>
        </section>
      )}

      {r.equipment_notes && <p className="text-[11px] text-muted-foreground border-l-2 border-border pl-3">{r.equipment_notes}</p>}

      <button type="button" onClick={onBack}
        className="flex items-center gap-2 mx-auto px-6 py-3 bg-card border border-border rounded-2xl text-[10px] font-black uppercase tracking-[0.2em] hover:bg-primary hover:text-primary-foreground transition-all">
        <RotateCcw size={12} /> Try another
      </button>
    </div>
  )
}
