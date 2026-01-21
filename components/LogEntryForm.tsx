'use client'

import { useState, useActionState, useEffect, useRef, useCallback, useMemo } from 'react'
import {
  upsertCoffeeLog,
  deleteCoffeeLog,
  getGlobalSuggestions,
  getUserCafeSuggestions,
  getUserCoffeeNames,
  getLatestEntryByName
} from '@/app/actions'
import { BREW_METHODS, VARIETIES, PROCESSES, LEXICON_NOTES, SPECIALTY_REGIONS } from '@/lib/coffee-data'
import { fuzzyMatch } from '@/lib/utils'
import countries from 'world-countries'
import {
  X, Plus, Tag, PencilLine, Trash2, Zap, Heart, ChevronRight,
  MessageSquare, Calendar, Bookmark, Layers, Mountain, Beaker, Loader2, MapPin, History
} from 'lucide-react'

// --- Interfaces ---
interface CoffeeLog {
  id: string;
  coffee_name: string | null;
  roaster_name: string;
  origin_country: string;
  entry_type: string;
  cafe_name: string | null;
  brewing_type: string | null;
  logged_at: string;
  buy_again: string | null;
  rating: number;
  flavor_notes: string[];
  notes: string;
  metadata: {
    variety: string | null;
    elevation: string | null;
    process: string | null;
    caffeine: string;
  };
}

interface LogEntryFormProps {
  initialData?: CoffeeLog | null;
  experienceLevel: string;
  onClose: () => void;
}

const COMBINED_ORIGINS = Array.from(
  new Set([...countries.map(c => c.name.common), ...SPECIALTY_REGIONS])
).sort((a, b) => a.localeCompare(b))

const CAFFEINE_LEVELS = [
  { label: 'Decaf', value: '0' },
  { label: '25% Caf', value: '1' },
  { label: 'Half Caf', value: '2' },
  { label: '75% Caf', value: '3' },
  { label: 'Full Caf', value: '4' }
]

export default function LogEntryForm({ initialData, experienceLevel, onClose }: LogEntryFormProps) {
  const boundAction = upsertCoffeeLog.bind(null, initialData?.id || null)
  const [state, formAction, isPending] = useActionState(boundAction, null)

  // --- Controlled Form State ---
  const [entryType, setEntryType] = useState(initialData?.entry_type || 'Cafe')
  const [coffeeName, setCoffeeName] = useState(initialData?.coffee_name || '')
  const [roasterName, setRoasterName] = useState(initialData?.roaster_name || '')
  const [originCountry, setOriginCountry] = useState(initialData?.origin_country || '')
  const [cafeName, setCafeName] = useState(initialData?.cafe_name || '')
  const [process, setProcess] = useState(initialData?.metadata?.process || '')
  const [brewMethod, setBrewMethod] = useState(initialData?.brewing_type || '')
  const [variety, setVariety] = useState(initialData?.metadata?.variety || '')
  const [elevation, setElevation] = useState(initialData?.metadata?.elevation || '')
  const [rating, setRating] = useState(initialData?.rating || 5)
  const [flavorNotes, setFlavorNotes] = useState<string[]>(initialData?.flavor_notes || [])
  const [notes, setNotes] = useState(initialData?.notes || '')
  const [caffeine, setCaffeine] = useState(initialData?.metadata?.caffeine || '4')
  const [loggedAt, setLoggedAt] = useState(initialData?.logged_at || new Date().toISOString().split('T')[0])
  const [buyAgain, setBuyAgain] = useState(initialData?.buy_again || 'Maybe')

  // --- Visibility States ---
  const [showCoffeeMenu, setShowCoffeeMenu] = useState(false)
  const [showRoasterMenu, setShowRoasterMenu] = useState(false)
  const [showCafeMenu, setShowCafeMenu] = useState(false)

  // --- Individual Refs (Fixes "Cannot access during render" error) ---
  const roasterRef = useRef<HTMLDivElement>(null)
  const cafeRef = useRef<HTMLDivElement>(null)
  const coffeeRef = useRef<HTMLDivElement>(null)
  const textareaRef = useRef<HTMLTextAreaElement>(null)

  // --- Data States ---
  const [allUserCoffees, setAllUserCoffees] = useState<{ name: string; method: string | null }[]>([])
  const [allUserCafes, setAllUserCafes] = useState<string[]>([])
  const [roasterSuggestions, setRoasterSuggestions] = useState<string[]>([])
  const [isSearchingRoaster, setIsSearchingRoaster] = useState(false)

  const isPowerUser = experienceLevel === 'Home Pro' || experienceLevel === 'Barista'
  const [showAdvanced, setShowAdvanced] = useState(isPowerUser || !!initialData?.metadata?.variety)
  const [currentNote, setCurrentNote] = useState('')

  // Initial Data Fetch
  useEffect(() => {
    getUserCoffeeNames().then(setAllUserCoffees)
    getUserCafeSuggestions().then(setAllUserCafes)
  }, [])

  const coffeeSuggestions = useMemo(() => {
    if (coffeeName.length < 2) return []
    return allUserCoffees
      .filter(item => fuzzyMatch(coffeeName, item.name))
      .slice(0, 5)
  }, [coffeeName, allUserCoffees])

  // 3. Update the reLogHint to store the whole object (Name + Method)
  const reLogHint = useMemo(() => {
    if (coffeeSuggestions.length > 0 && coffeeSuggestions[0].name !== coffeeName) {
      return coffeeSuggestions[0]
    }
    return null
  }, [coffeeName, coffeeSuggestions])

  const cafeSuggestionsFiltered = useMemo(() => {
    if (cafeName.length < 2) return []
    return allUserCafes.filter(cafe => fuzzyMatch(cafeName, cafe)).slice(0, 5)
  }, [cafeName, allUserCafes])

  // --- ASYNC EFFECTS ---
  useEffect(() => {
    const fetchRoasters = async () => {
      if (roasterName.length < 2) {
        setRoasterSuggestions([])
        return
      }
      setIsSearchingRoaster(true)
      const results = await getGlobalSuggestions(roasterName, 'roaster_name')
      setRoasterSuggestions(results)
      setIsSearchingRoaster(false)
    }
    const timer = setTimeout(fetchRoasters, 300)
    return () => clearTimeout(timer)
  }, [roasterName])

  // --- Handlers ---
  const handleReLog = useCallback(async (name: string) => {
    const latest = await getLatestEntryByName(name)
    if (!latest) return

    setCoffeeName(latest.coffee_name || '')
    setRoasterName(latest.roaster_name)
    setOriginCountry(latest.origin_country)
    setProcess(latest.metadata?.process || '')
    // setBrewMethod(latest.brewing_type || '')
    setVariety(latest.metadata?.variety || '')
    setElevation(latest.metadata?.elevation || '')
    // setRating(latest.rating)
    setFlavorNotes(latest.flavor_notes || [])
    setCaffeine(latest.metadata?.caffeine || '4')
    // setBuyAgain(latest.buy_again || 'Maybe')
    setEntryType(latest.entry_type)
    setCafeName(latest.cafe_name || '')

    setShowCoffeeMenu(false)
  }, [])

  useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      const target = e.target as Node
      if (roasterRef.current && !roasterRef.current.contains(target)) setShowRoasterMenu(false)
      if (cafeRef.current && !cafeRef.current.contains(target)) setShowCafeMenu(false)
      if (coffeeRef.current && !coffeeRef.current.contains(target)) setShowCoffeeMenu(false)
    }
    document.addEventListener('mousedown', handleClick)
    return () => document.removeEventListener('mousedown', handleClick)
  }, [])

  const handleAddNote = () => {
    const trimmed = currentNote.trim()
    if (trimmed && !flavorNotes.includes(trimmed)) {
      setFlavorNotes([...flavorNotes, trimmed])
      setCurrentNote('')
    }
  }

  // Auto-close on success
  useEffect(() => {
    if (state?.success) onClose()
  }, [state, onClose])

  return (
    <div className="relative w-full max-w-xl rounded-t-[2.5rem] md:rounded-[3.5rem] bg-white shadow-2xl border border-zinc-200 h-[95dvh] flex flex-col font-sans overflow-hidden animate-in slide-in-from-bottom duration-500">
      <header className="flex justify-between items-center p-6 md:p-8 border-b border-zinc-50 bg-white shrink-0 z-20">
        <h2 className="text-xl md:text-2xl font-black text-zinc-900 italic tracking-tighter uppercase flex items-center gap-3">
          {initialData ? <PencilLine size={24} /> : <Zap size={24} />}
          {initialData ? 'Update Record' : 'Log Coffee'}
        </h2>
        <button type="button" onClick={onClose} className="h-12 w-12 flex items-center justify-center rounded-full bg-zinc-50 text-zinc-300 active:text-zinc-900"><X size={24} /></button>
      </header>

      <form action={formAction} className="flex-1 overflow-y-auto no-scrollbar scroll-smooth flex flex-col">
        <div className="p-6 md:p-8 space-y-12 flex-1">
          <section className="space-y-8">
            <div className="flex gap-2 p-1 bg-zinc-100 rounded-2xl w-fit">
              {['Cafe', 'At Home'].map((type) => (
                <label key={type} className="cursor-pointer">
                  <input type="radio" name="entry_type" value={type} onChange={() => setEntryType(type)} checked={entryType === type} className="peer hidden" />
                  <div className="px-5 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all peer-checked:bg-white peer-checked:text-zinc-900 text-zinc-400">{type}</div>
                </label>
              ))}
            </div>

            {/* Coffee Name with Re-Log Engine */}
            <div className="relative space-y-1.5 border-b border-zinc-900/5 pb-4" ref={coffeeRef}>
              <label className="text-[9px] font-black uppercase tracking-[0.2em] text-zinc-300 flex items-center gap-2"><Bookmark size={10} />Coffee Name</label>
              <input
                name="coffee_name"
                value={coffeeName}
                onFocus={() => setShowCoffeeMenu(true)}
                onChange={(e) => { setCoffeeName(e.target.value); setShowCoffeeMenu(true); }}
                placeholder="e.g. Ethiopia Guji..."
                autoComplete="off"
                className="w-full text-2xl font-black italic uppercase tracking-tighter outline-none bg-transparent placeholder:text-zinc-100"
              />

              {showCoffeeMenu && coffeeSuggestions.length > 0 && coffeeName !== coffeeSuggestions[0].name && (
                <div className="absolute z-50 w-full mt-1 bg-white border border-zinc-200 rounded-2xl shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-200">
                  {coffeeSuggestions.map((item) => (
                    <button
                      key={item.name}
                      type="button"
                      onClick={() => handleReLog(item.name)}
                      className="w-full text-left px-5 py-4 hover:bg-zinc-900 hover:text-white transition-colors border-b last:border-0 group/item"
                    >
                      <div className="flex justify-between items-center w-full gap-4">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <History
                            size={12}
                            className="text-zinc-300 group-hover/item:text-zinc-500 transition-colors shrink-0"
                          />
                          <span className="text-[10px] font-black uppercase tracking-widest truncate">
                            <span className="opacity-50 italic font-medium mr-1.5 lowercase">re-log</span>
                            {item.name}
                          </span>
                        </div>

                        {item.method && (
                          <span className="text-[8px] font-bold uppercase tracking-tight opacity-30 group-hover/item:opacity-60 italic shrink-0">
                            Last noted as {item.method}
                          </span>
                        )}
                      </div>
                    </button>
                  ))}
                </div>
              )}

              {reLogHint && (
                <div className="mt-2 animate-in fade-in slide-in-from-top-1 duration-300">
                  <button
                    type="button"
                    onClick={() => handleReLog(reLogHint.name)}
                    className="group flex items-center gap-2 px-3 py-1.5 bg-zinc-900 rounded-full text-[9px] font-black uppercase tracking-widest text-zinc-400 hover:text-white transition-all"
                  >
                    <Zap size={10} className="text-yellow-500" />
                    Re-log <span className="text-white italic">&quot;{reLogHint.name}&quot;</span>
                    {reLogHint.method && (
                      <span className="text-zinc-600 group-hover:text-zinc-400 transition-colors ml-1">
                        ({reLogHint.method})
                      </span>
                    )}
                    ?
                    <ChevronRight size={10} className="group-hover:translate-x-1 transition-transform" />
                  </button>
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-8">
              {entryType === 'Cafe' && (
                <div className="md:col-span-2 relative space-y-1.5" ref={cafeRef}>
                  <label className="text-[9px] font-black uppercase tracking-[0.2em] text-zinc-300 flex items-center gap-2"><MapPin size={10} /> Cafe Location</label>
                  <input
                    name="cafe_name"
                    value={cafeName}
                    onFocus={() => setShowCafeMenu(true)}
                    onChange={(e) => { setCafeName(e.target.value); setShowCafeMenu(true); }}
                    autoComplete="off"
                    placeholder="e.g. Orbis Caffe..."
                    className="w-full text-lg font-bold outline-none border-b border-zinc-100 pb-2 bg-transparent transition-all focus:border-zinc-900"
                  />
                  {showCafeMenu && cafeSuggestionsFiltered.length > 0 && (
                    <div className="absolute z-50 w-full mt-1 bg-white border border-zinc-200 rounded-2xl shadow-2xl overflow-hidden">
                      {cafeSuggestionsFiltered.map((name) => (
                        <button key={name} type="button" onClick={() => { setCafeName(name); setShowCafeMenu(false); }} className="w-full text-left px-5 py-4 text-[10px] font-black uppercase tracking-widest hover:bg-zinc-900 hover:text-white transition-colors border-b last:border-0">
                          {name}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}

              <div className="relative space-y-1.5" ref={roasterRef}>
                <label className="text-[9px] font-black uppercase tracking-[0.2em] text-zinc-300">Roaster Name</label>
                <div className="relative">
                  <input
                    name="roaster_name"
                    value={roasterName}
                    onFocus={() => setShowRoasterMenu(true)}
                    onChange={(e) => { setRoasterName(e.target.value); setShowRoasterMenu(true); }}
                    required
                    autoComplete="off"
                    className="w-full text-lg font-bold outline-none border-b border-zinc-100 pb-2 bg-transparent transition-all focus:border-zinc-900"
                    placeholder="e.g. The Boredom Set"
                  />
                  {isSearchingRoaster && <div className="absolute right-0 top-1/2 -translate-y-1/2 text-zinc-200"><Loader2 size={16} className="animate-spin" /></div>}
                </div>
                {showRoasterMenu && roasterSuggestions.length > 0 && (
                  <div className="absolute z-50 w-full mt-1 bg-white border border-zinc-200 rounded-2xl shadow-2xl overflow-hidden max-h-60 overflow-y-auto">
                    {roasterSuggestions.map((name) => (
                      <button key={name} type="button" onClick={() => { setRoasterName(name); setShowRoasterMenu(false); }} className="w-full text-left px-5 py-4 text-[10px] font-black uppercase tracking-widest hover:bg-zinc-900 hover:text-white transition-colors border-b last:border-0">
                        {name}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div className="space-y-1.5">
                <label className="text-[9px] font-black uppercase tracking-[0.2em] text-zinc-300">Origin</label>
                <input name="origin_country" value={originCountry} onChange={(e) => setOriginCountry(e.target.value)} list="origin-list" placeholder="Panama, Kenya..." className="w-full text-lg font-bold outline-none border-b border-zinc-100 pb-2 bg-transparent" required />
                <datalist id="origin-list">{COMBINED_ORIGINS.map(origin => <option key={origin} value={origin} />)}</datalist>
              </div>

              <div className="space-y-1.5">
                <label className="text-[9px] font-black uppercase tracking-[0.2em] text-zinc-300 flex items-center gap-2"><Beaker size={10} /> Processing</label>
                <input name="process" value={process} onChange={(e) => setProcess(e.target.value)} list="process-list" placeholder="Washed, Natural..." className="w-full text-lg font-bold outline-none border-b border-zinc-100 pb-2 bg-transparent" />
                <datalist id="process-list">{PROCESSES.map(p => <option key={p} value={p} />)}</datalist>
              </div>

              <div className="space-y-1.5">
                <label className="text-[9px] font-black uppercase tracking-[0.2em] text-zinc-300">Brew Method</label>
                <input name="brewing_type" value={brewMethod} onChange={(e) => setBrewMethod(e.target.value)} list="brewing-list" placeholder="Drip, Espresso..." className="w-full text-lg font-bold outline-none border-b border-zinc-100 pb-2 bg-transparent" />
                <datalist id="brewing-list">{BREW_METHODS.map(p => <option key={p} value={p} />)}</datalist>
              </div>
            </div>
          </section>

          <section className="space-y-6">
            <button type="button" onClick={() => setShowAdvanced(!showAdvanced)} className="flex items-center gap-2 text-[10px] font-black uppercase tracking-widest text-zinc-400 hover:text-zinc-900 transition-colors"><Layers size={14} /> {showAdvanced ? 'Hide Additional Info' : 'Show Additional Info'}</button>
            {showAdvanced && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-8 p-6 bg-zinc-50 rounded-3xl animate-in fade-in zoom-in-95">
                <div className="space-y-1.5">
                  <label className="text-[9px] font-black uppercase tracking-[0.2em] text-zinc-300 flex items-center gap-2"><Tag size={10} /> Variety</label>
                  <input name="variety" value={variety} onChange={(e) => setVariety(e.target.value)} placeholder="SL28, Typica..." list="variety-list" className="w-full text-lg font-bold outline-none border-b border-zinc-100 pb-2 bg-transparent" />
                  <datalist id="variety-list">{VARIETIES.map(v => <option key={v} value={v} />)}</datalist>
                </div>
                <div className="space-y-1.5">
                  <label className="text-[9px] font-black uppercase tracking-[0.2em] text-zinc-300 flex items-center gap-2"><Mountain size={10} /> Elevation (MASL)</label>
                  <input name="elevation" value={elevation} onChange={(e) => setElevation(e.target.value)} placeholder='1500' type="number" className="w-full text-lg font-bold outline-none border-b border-zinc-100 pb-2 bg-transparent" />
                </div>
                <div className="md:col-span-2 space-y-4 pt-4 border-t border-zinc-200/50">
                  <div className="flex justify-between items-center">
                    <label className="text-[9px] font-black uppercase tracking-[0.2em] text-zinc-300 flex items-center gap-2"><Zap size={10} /> Caffeine Content</label>
                    <span className="text-[10px] font-black uppercase tracking-widest text-zinc-900 bg-white px-3 py-1 rounded-lg border border-zinc-100 shadow-sm">{CAFFEINE_LEVELS[parseInt(caffeine)].label}</span>
                  </div>
                  <input type="range" name="caffeine" min="0" max="4" step="1" value={caffeine} onChange={(e) => setCaffeine(e.target.value)} className="w-full h-2 bg-zinc-200 rounded-lg appearance-none cursor-pointer accent-zinc-900" />
                </div>
              </div>
            )}
          </section>

          <section className="space-y-6">
            <label className="text-[10px] font-black uppercase tracking-[0.3em] text-zinc-300 flex items-center gap-2 italic"><Tag size={14} /> Flavor Notes</label>
            <div className="flex flex-wrap gap-2">
              {flavorNotes.map((note) => (
                <div key={note} className="flex items-center gap-2 rounded-xl bg-zinc-900 text-white px-4 py-2 text-[10px] font-black uppercase tracking-widest">
                  <span>{note}</span>
                  <button type="button" onClick={() => setFlavorNotes(n => n.filter(x => x !== note))} className="text-zinc-400 hover:text-white"><X size={12} strokeWidth={3} /></button>
                  <input type="hidden" name="flavor_notes" value={note} />
                </div>
              ))}
            </div>
            <div className="flex gap-2 bg-zinc-50 rounded-2xl p-2 border border-zinc-100 focus-within:ring-2 focus-within:ring-zinc-900 transition-all shadow-inner">
              <input type="text" list="lexicon-suggestions" value={currentNote} onChange={(e) => setCurrentNote(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), handleAddNote())} placeholder="Add Flavor Note..." className="flex-1 bg-transparent px-4 py-2 text-sm font-bold outline-none placeholder:text-zinc-200" />
              <datalist id="lexicon-suggestions">{LEXICON_NOTES.map(note => <option key={note} value={note} />)}</datalist>
              <button type="button" onClick={handleAddNote} className="h-10 w-10 flex items-center justify-center rounded-xl bg-zinc-900 text-white active:scale-95"><Plus size={20} /></button>
            </div>
          </section>

          <section className="space-y-4 pt-4">
            <div className="flex items-center gap-3 text-zinc-300"><MessageSquare size={14} /><label className="text-[10px] font-black uppercase tracking-[0.3em] italic">Additional Thoughts</label></div>
            <textarea
              name="notes"
              value={notes}
              onChange={(e) => {
                setNotes(e.target.value);
                if (textareaRef.current) {
                  textareaRef.current.style.height = 'auto';
                  textareaRef.current.style.height = `${textareaRef.current.scrollHeight}px`;
                }
              }}
              ref={textareaRef}
              rows={1}
              placeholder="Sensory info..."
              className="w-full text-base font-bold text-zinc-800 outline-none bg-transparent placeholder:text-zinc-100 resize-none overflow-hidden min-h-[40px] leading-relaxed"
            />
          </section>

          <section className="flex items-center justify-between border-t border-zinc-50 pt-8">
            <div className="flex items-center gap-2 text-zinc-300"><Calendar size={14} /><label className="text-[10px] font-black uppercase tracking-[0.3em] italic">Discovery Date</label></div>
            <input type="date" name="logged_at" value={loggedAt} onChange={(e) => setLoggedAt(e.target.value)} className="text-[10px] font-black uppercase tracking-widest text-zinc-900 bg-zinc-50 px-4 py-2 rounded-xl border border-zinc-100 outline-none cursor-pointer" />
          </section>
        </div>

        <section className="bg-zinc-900 p-8 md:p-12 space-y-12 text-white shrink-0">
          <div className="space-y-10">
            <div className="flex justify-between items-center">
              <label className="text-[10px] font-black uppercase tracking-[0.3em] text-zinc-500 italic flex items-center gap-2"><Heart size={14} className="text-red-500" /> Buy Again?</label>
              <div className="flex gap-2 p-1 bg-white/5 rounded-2xl">
                {['No', 'Maybe', 'Yes'].map((opt) => (
                  <label key={opt} className="cursor-pointer">
                    <input type="radio" name="buy_again" value={opt} onChange={() => setBuyAgain(opt)} checked={buyAgain === opt} className="peer hidden" />
                    <div className="px-6 py-3 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all peer-checked:bg-white peer-checked:text-zinc-900 text-zinc-500">{opt}</div>
                  </label>
                ))}
              </div>
            </div>

            <div className="space-y-6">
              <div className="flex justify-between items-end">
                <label className="text-[10px] font-black uppercase tracking-[0.3em] text-zinc-500 italic text-left">
                  Personal Rating
                </label>
                <div className="flex items-baseline gap-1">
                  {/* Show the whole number (e.g., 8) */}
                  <span className="text-6xl font-black italic tracking-tighter text-white">
                    {Math.floor(rating)}
                  </span>
                  {/* Show .0 or .5 based on the remainder */}
                  <span className="text-xl font-bold text-zinc-600">
                    {rating % 1 === 0 ? '.0' : '.5'}
                  </span>
                </div>
              </div>
              <input
                name="rating"
                type="range"
                min="1"
                max="10"
                step="0.5"
                value={rating}
                onChange={(e) => setRating(parseFloat(e.target.value))}
                className="w-full h-3 rounded-lg bg-zinc-800 appearance-none accent-white cursor-pointer"
              />
            </div>
          </div>

          <div className="flex gap-4">
            {initialData && (
              <button type="button" onClick={async () => { if (confirm('Purge?')) { await deleteCoffeeLog(initialData.id); onClose(); } }} className="flex h-16 w-16 shrink-0 items-center justify-center rounded-[2rem] bg-zinc-800 text-red-500 active:scale-95 transition-all"><Trash2 size={24} /></button>
            )}
            <button disabled={isPending} className="flex-1 rounded-[2.25rem] bg-white py-6 text-xs font-black uppercase tracking-[0.3em] text-zinc-900 active:bg-zinc-100 disabled:opacity-50 transition-all shadow-xl active:scale-[0.98]">
              {isPending ? 'Syncing...' : initialData ? 'Update Archive' : 'Commit to Vault'}
            </button>
          </div>
        </section>
        <div className="h-10 bg-zinc-900 shrink-0" />
      </form>
    </div>
  )
}