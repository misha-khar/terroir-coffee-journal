'use client'

import { useState, useActionState, useEffect, useRef } from 'react'
import { upsertCoffeeLog, deleteCoffeeLog, getGlobalSuggestions, getUserCafeSuggestions } from '@/app/actions'
import { BREW_METHODS, VARIETIES, PROCESSES, LEXICON_NOTES, SPECIALTY_REGIONS } from '@/lib/coffee-data'
import countries from 'world-countries'
import {
  X, Plus, Tag, PencilLine, Trash2, Zap, Heart,
  MessageSquare, Calendar, Bookmark, Layers, Mountain, Beaker, Loader2, MapPin
} from 'lucide-react'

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

function fuzzyMatch(term: string, target: string) {
  const s1 = term.toLowerCase().trim();
  const s2 = (target || '').toLowerCase().trim();
  if (s2.includes(s1)) return true;
  const distance = (a: string, b: string) => {
    const matrix = Array.from({ length: a.length + 1 }, (_, i) => [i]);
    for (let j = 1; j <= b.length; j++) matrix[0][j] = j;
    for (let i = 1; i <= a.length; i++) {
      for (let j = 1; j <= b.length; j++) {
        const cost = a[i - 1] === b[j - 1] ? 0 : 1;
        matrix[i][j] = Math.min(matrix[i - 1][j] + 1, matrix[i][j - 1] + 1, matrix[i - 1][j - 1] + cost);
      }
    }
    return matrix[a.length][b.length];
  };
  return distance(s1, s2) <= (s1.length > 5 ? 2 : 1);
}

export default function LogEntryForm({ initialData, experienceLevel, onClose }: any) {
  const boundAction = upsertCoffeeLog.bind(null, initialData?.id || null)
  const [state, formAction, isPending] = useActionState(boundAction, null)

  const [entryType, setEntryType] = useState(initialData?.entry_type || 'Cafe')
  const [rating, setRating] = useState(initialData?.rating || 7)
  const [flavorNotes, setFlavorNotes] = useState<string[]>(initialData?.flavor_notes || [])
  const [currentNote, setCurrentNote] = useState('')
  const [caffeine, setCaffeine] = useState(initialData?.metadata?.caffeine || '4')

  const isPowerUser = experienceLevel === 'Home Pro' || experienceLevel === 'Barista'
  const [showAdvanced, setShowAdvanced] = useState(isPowerUser || !!initialData?.metadata?.variety)

  const today = new Date().toISOString().split('T')[0]
  const [loggedAt, setLoggedAt] = useState(initialData?.logged_at || today)

  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const roasterRef = useRef<HTMLDivElement>(null) // FIX: Ref for outside clicks

  // ROASTER SUGGESTION STATE
  const [roasterValue, setRoasterValue] = useState(initialData?.roaster_name || '')
  const [suggestions, setSuggestions] = useState<string[]>([])
  const [isSearching, setIsSearching] = useState(false)

  const [cafeValue, setCafeValue] = useState(initialData?.cafe_name || '');
  const [allUserCafes, setAllUserCafes] = useState<string[]>([]);
  const [cafeSuggestions, setCafeSuggestions] = useState<string[]>([]);
  const cafeRef = useRef<HTMLDivElement>(null);

  // 1. Fetch all unique cafes on mount
  useEffect(() => {
    getUserCafeSuggestions().then(setAllUserCafes);
  }, []);

  // 2. Filter using fuzzy matching whenever cafeValue changes
  useEffect(() => {
    if (cafeValue.length < 2) {
      setCafeSuggestions([]);
      return;
    }
    const matches = allUserCafes.filter(cafe => fuzzyMatch(cafeValue, cafe));
    setCafeSuggestions(matches.slice(0, 5)); // Limit to top 5 matches
  }, [cafeValue, allUserCafes]);

  // 3. Add outside-click listener (similar to roasterRef)
  useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      if (cafeRef.current && !cafeRef.current.contains(e.target as Node)) setCafeSuggestions([]);
    };
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, []);

  const handleTextareaChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    if (e.target) {
      e.target.style.height = 'auto'
      e.target.style.height = `${e.target.scrollHeight}px`
    }
  }

  const searchCache = useRef<Record<string, string[]>>({}); // Persistent cache for the session

  useEffect(() => {
    const fetchSuggestions = async () => {
      if (roasterValue.length < 2) {
        setSuggestions([]);
        return;
      }

      // Check cache first
      if (searchCache.current[roasterValue]) {
        setSuggestions(searchCache.current[roasterValue]);
        return;
      }

      setIsSearching(true);
      const results = await getGlobalSuggestions(roasterValue, 'roaster_name');

      // Save to cache
      searchCache.current[roasterValue] = results;

      setSuggestions(results);
      setIsSearching(false);
    };

    const timer = setTimeout(fetchSuggestions, 300);
    return () => clearTimeout(timer);
  }, [roasterValue]);

  // CLOSE DROPDOWN ON OUTSIDE CLICK
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (roasterRef.current && !roasterRef.current.contains(event.target as Node)) {
        setSuggestions([])
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  // DEBOUNCED ROASTER SEARCH
  useEffect(() => {
    const fetchSuggestions = async () => {
      if (roasterValue.length < 2) {
        setSuggestions([])
        return
      }
      setIsSearching(true)
      const results = await getGlobalSuggestions(roasterValue, 'roaster_name')
      setSuggestions(results)
      setIsSearching(false)
    }

    const timer = setTimeout(fetchSuggestions, 300)
    return () => clearTimeout(timer)
  }, [roasterValue])

  useEffect(() => {
    if (state?.success) {
      onClose()
    }
  }, [state, onClose])

  const handleAddNote = (e?: React.MouseEvent | React.KeyboardEvent) => {
    if (e) e.preventDefault()
    const trimmed = currentNote.trim()
    if (trimmed && !flavorNotes.includes(trimmed)) {
      setFlavorNotes([...flavorNotes, trimmed])
      setCurrentNote('')
    }
  }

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

            {entryType === 'Cafe' && (
              <div className="md:col-span-2 relative space-y-1.5" ref={cafeRef}>
                <label className="text-[9px] font-black uppercase tracking-[0.2em] text-zinc-300 flex items-center gap-2">
                  <MapPin size={10} /> Cafe Location
                </label>
                <input
                  name="cafe_name"
                  value={cafeValue}
                  onChange={(e) => setCafeValue(e.target.value)}
                  autoComplete="off"
                  placeholder="e.g. Orbis Caffe..."
                  className="w-full text-lg font-bold outline-none border-b border-zinc-100 pb-2 bg-transparent placeholder:text-zinc-200 transition-all focus:border-zinc-900"
                />

                {cafeSuggestions.length > 0 && (
                  <div className="absolute z-50 w-full mt-1 bg-white border border-zinc-200 rounded-2xl shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-200">
                    {cafeSuggestions.map((name) => (
                      <button
                        key={name}
                        type="button"
                        onClick={() => {
                          setCafeValue(name);
                          setCafeSuggestions([]);
                        }}
                        className="w-full text-left px-5 py-4 text-[10px] font-black uppercase tracking-widest hover:bg-zinc-900 hover:text-white transition-colors border-b border-zinc-50 last:border-0"
                      >
                        {name}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-8">
              <div className="md:col-span-2 space-y-1.5 border-b border-zinc-900/5 pb-4">
                <label className="text-[9px] font-black uppercase tracking-[0.2em] text-zinc-300 flex items-center gap-2"><Bookmark size={10} /> Coffee Name</label>
                <input name="coffee_name" defaultValue={initialData?.coffee_name} placeholder="e.g. Ethiopia Guji..." className="w-full text-2xl font-black italic uppercase tracking-tighter outline-none bg-transparent placeholder:text-zinc-100" />
              </div>

              <div className="relative space-y-1.5" ref={roasterRef}>
                <label className="text-[9px] font-black uppercase tracking-[0.2em] text-zinc-300">
                  Roaster Name
                </label>
                <div className="relative">
                  <input
                    name="roaster_name"
                    value={roasterValue}
                    onChange={(e) => setRoasterValue(e.target.value)}
                    required
                    autoComplete="off"
                    className="w-full text-lg font-bold outline-none border-b border-zinc-100 pb-2 bg-transparent placeholder:text-zinc-200 transition-all focus:border-zinc-900"
                    placeholder="e.g. The Boredom Set"
                  />
                  {isSearching && (
                    <div className="absolute right-0 top-1/2 -translate-y-1/2 text-zinc-200">
                      <Loader2 size={16} className="animate-spin" />
                    </div>
                  )}
                </div>

                {suggestions.length > 0 && (
                  <div className="absolute z-50 w-full mt-1 bg-white border border-zinc-200 rounded-2xl shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-200 max-h-60 overflow-y-auto">
                    {suggestions.map((name) => (
                      <button
                        key={name}
                        type="button"
                        onClick={() => {
                          setRoasterValue(name)
                          setSuggestions([])
                        }}
                        className="w-full text-left px-5 py-4 text-[10px] font-black uppercase tracking-widest hover:bg-zinc-900 hover:text-white transition-colors border-b border-zinc-50 last:border-0"
                      >
                        {name}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div className="space-y-1.5">
                <label className="text-[9px] font-black uppercase tracking-[0.2em] text-zinc-300">Origin</label>
                <input name="origin_country" defaultValue={initialData?.origin_country} list="origin-list" placeholder="Panama, Kenya..." className="w-full text-lg font-bold outline-none border-b border-zinc-100 pb-2 bg-transparent" required />
                <datalist id="origin-list">{COMBINED_ORIGINS.map(origin => <option key={origin} value={origin} />)}</datalist>
              </div>
              <div className="space-y-1.5">
                <label className="text-[9px] font-black uppercase tracking-[0.2em] text-zinc-300 flex items-center gap-2"><Beaker size={10} /> Processing</label>
                <input name="process" defaultValue={initialData?.metadata?.process} list="process-list" placeholder="Washed, Natural..." className="w-full text-lg font-bold outline-none border-b border-zinc-100 pb-2 bg-transparent" />
                <datalist id="process-list">{PROCESSES.map(p => <option key={p} value={p} />)}</datalist>
              </div>
              <div className="space-y-1.5">
                <label className="text-[9px] font-black uppercase tracking-[0.2em] text-zinc-300">Brew Method</label>
                <input name="brewing_type" defaultValue={initialData?.brewing_type} list="brewing-list" placeholder="V60, Espresso..." className="w-full text-lg font-bold outline-none border-b border-zinc-100 pb-2 bg-transparent" />
                <datalist id="brewing-list">{BREW_METHODS.map(p => <option key={p} value={p} />)}</datalist>
              </div>
            </div>
          </section>

          <section className="space-y-6">
            <button type="button" onClick={() => setShowAdvanced(!showAdvanced)} className="flex items-center gap-2 text-[10px] font-black uppercase tracking-widest text-zinc-400 hover:text-zinc-900 transition-colors">
              <Layers size={14} /> {showAdvanced ? 'Hide Additional Info' : 'Show Additional Info'}
            </button>
            {showAdvanced && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-8 p-6 bg-zinc-50 rounded-3xl animate-in fade-in zoom-in-95">
                <div className="space-y-1.5">
                  <label className="text-[9px] font-black uppercase tracking-[0.2em] text-zinc-300 flex items-center gap-2"><Tag size={10} /> Variety</label>
                  <input name="variety" placeholder="SL28, Typica..." defaultValue={initialData?.metadata?.variety} list="variety-list" className="w-full text-lg font-bold outline-none border-b border-zinc-100 pb-2 bg-transparent" />
                  <datalist id="variety-list">{VARIETIES.map(v => <option key={v} value={v} />)}</datalist>
                </div>
                <div className="space-y-1.5">
                  <label className="text-[9px] font-black uppercase tracking-[0.2em] text-zinc-300 flex items-center gap-2"><Mountain size={10} /> Elevation (MASL)</label>
                  <input name="elevation" placeholder='1500' type="number" defaultValue={initialData?.metadata?.elevation} className="w-full text-lg font-bold outline-none border-b border-zinc-100 pb-2 bg-transparent" />
                </div>
                <div className="md:col-span-2 space-y-4 pt-4 border-t border-zinc-200/50">
                  <div className="flex justify-between items-center">
                    <label className="text-[9px] font-black uppercase tracking-[0.2em] text-zinc-300 flex items-center gap-2"><Zap size={10} /> Caffeine Content</label>
                    <span className="text-[10px] font-black uppercase tracking-widest text-zinc-900 bg-white px-3 py-1 rounded-lg border border-zinc-100 shadow-sm">
                      {CAFFEINE_LEVELS[parseInt(caffeine)].label}
                    </span>
                  </div>
                  <input type="range" name="caffeine" min="0" max="4" step="1" value={caffeine} onChange={(e) => setCaffeine(e.target.value)} className="w-full h-2 bg-zinc-200 rounded-lg appearance-none cursor-pointer accent-zinc-900" />
                </div>
              </div>
            )}
          </section>

          <section className="space-y-6">
            <label className="text-[10px] font-black uppercase tracking-[0.3em] text-zinc-300 flex items-center gap-2 italic">
              <Tag size={14} /> Flavor Notes
            </label>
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
              <input type="text" list="lexicon-suggestions" value={currentNote} onChange={(e) => setCurrentNote(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && handleAddNote(e)} placeholder="Citrus, Jasmine, Plum..." className="flex-1 bg-transparent px-4 py-2 text-sm font-bold outline-none placeholder:text-zinc-200" />
              <datalist id="lexicon-suggestions">{LEXICON_NOTES.map(note => <option key={note} value={note} />)}</datalist>
              <button type="button" onClick={handleAddNote} className="h-10 w-10 flex items-center justify-center rounded-xl bg-zinc-900 text-white active:scale-95"><Plus size={20} /></button>
            </div>
          </section>

          <section className="space-y-4 pt-4">
            <div className="flex items-center gap-3 text-zinc-300">
              <MessageSquare size={14} />
              <label className="text-[10px] font-black uppercase tracking-[0.3em] italic">Additional Thoughts</label>
            </div>
            <textarea name="notes" ref={textareaRef} defaultValue={initialData?.notes} onChange={handleTextareaChange} rows={1} placeholder="Sensory info..." className="w-full text-base font-bold text-zinc-800 outline-none bg-transparent placeholder:text-zinc-100 resize-none overflow-hidden min-h-[40px] leading-relaxed" />
          </section>

          <section className="flex items-center justify-between border-t border-zinc-50 pt-8">
            <div className="flex items-center gap-2 text-zinc-300">
              <Calendar size={14} />
              <label className="text-[10px] font-black uppercase tracking-[0.3em] italic">Discovery Date</label>
            </div>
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
                    <input type="radio" name="buy_again" value={opt} defaultChecked={initialData?.buy_again === opt} className="peer hidden" />
                    <div className="px-6 py-3 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all peer-checked:bg-white peer-checked:text-zinc-900 text-zinc-500">{opt}</div>
                  </label>
                ))}
              </div>
            </div>

            <div className="space-y-6">
              <div className="flex justify-between items-end">
                <label className="text-[10px] font-black uppercase tracking-[0.3em] text-zinc-500 italic text-left">Personal Rating</label>
                <div className="flex items-baseline gap-1">
                  <span className="text-6xl font-black italic tracking-tighter text-white">{rating}</span>
                  <span className="text-xl font-bold text-zinc-600">.0</span>
                </div>
              </div>
              <input name="rating" type="range" min="1" max="10" step="1" value={rating} onChange={(e) => setRating(parseFloat(e.target.value))} className="w-full h-3 rounded-lg bg-zinc-800 appearance-none accent-white cursor-pointer" />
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