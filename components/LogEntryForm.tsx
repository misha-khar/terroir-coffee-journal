'use client'

import { useState, useActionState, useEffect, useRef, useCallback, useMemo } from 'react'
import {
  upsertCoffeeLog,
  deleteCoffeeLog,
  getGlobalSuggestions,
  getUserCafeSuggestions,
  getUserCoffeeNames,
  getLatestEntryByName,
  fetchCoffeeByCode
} from '@/app/actions'
import { BREW_METHODS, VARIETIES, PROCESSES, LEXICON_NOTES, SPECIALTY_REGIONS } from '@/lib/coffee-data'
import { fuzzyMatch } from '@/lib/utils'
import countries from 'world-countries'
import {
  X, Plus, Tag, PencilLine, Trash2, Zap, Heart, ChevronRight,
  MessageSquare, Calendar, Bookmark, Layers, Mountain, Beaker, Loader2, MapPin, History, Hash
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
  share_code?: string;
  metadata: {
    variety: string | null;
    elevation: string | null;
    process: string | null;
    caffeine: string;
  };
}

interface LogEntryFormProps {
  initialData?: CoffeeLog | null;
  initialImportCode?: string | null;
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

export default function LogEntryForm({ initialData, experienceLevel, initialImportCode, onClose }: LogEntryFormProps) {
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

  // --- Vault Discovery State ---
  const [showCodeInput, setShowCodeInput] = useState(false)
  const [shareCodeInput, setShareCodeInput] = useState('')
  const [isSearchingCode, setIsSearchingCode] = useState(false)
  const [codeSearchResult, setCodeSearchResult] = useState<any>(null)
  const [codeError, setCodeError] = useState<string | null>(null)

  // --- Visibility & Refs ---
  const [showCoffeeMenu, setShowCoffeeMenu] = useState(false)
  const [showRoasterMenu, setShowRoasterMenu] = useState(false)
  const [showCafeMenu, setShowCafeMenu] = useState(false)
  const roasterRef = useRef<HTMLDivElement>(null)
  const cafeRef = useRef<HTMLDivElement>(null)
  const coffeeRef = useRef<HTMLDivElement>(null)
  const codeRef = useRef<HTMLDivElement>(null)
  const textareaRef = useRef<HTMLTextAreaElement>(null)

  // --- Data States ---
  const [allUserCoffees, setAllUserCoffees] = useState<{ name: string; method: string | null }[]>([])
  const [allUserCafes, setAllUserCafes] = useState<string[]>([])
  const [roasterSuggestions, setRoasterSuggestions] = useState<string[]>([])
  const [isSearchingRoaster, setIsSearchingRoaster] = useState(false)

  const isPowerUser = ['Home Pro', 'Barista'].includes(experienceLevel)
  const [showAdvanced, setShowAdvanced] = useState(isPowerUser || !!initialData?.metadata?.variety)
  const [currentNote, setCurrentNote] = useState('')

  const [shouldShake, setShouldShake] = useState(false);

  // Initial Data Fetch
  useEffect(() => {
    getUserCoffeeNames().then(setAllUserCoffees)
    getUserCafeSuggestions().then(setAllUserCafes)
  }, [])

  useEffect(() => {
    if (initialImportCode) {
      // 1. Put the code in the input field
      setShareCodeInput(initialImportCode.toUpperCase());

      // 2. Open the dropdown so the user sees the "Bag Data Found" suggestion
      setShowCodeInput(true);
    }
  }, [initialImportCode]);

  // --- THE FIX: Derived Suggestion Logic ---
  const coffeeSuggestions = useMemo(() => {
    if (coffeeName.length < 2) return []
    return allUserCoffees.filter(item => fuzzyMatch(coffeeName, item.name)).slice(0, 5)
  }, [coffeeName, allUserCoffees])

  // Added the missing cafeSuggestionsFiltered logic here
  const cafeSuggestionsFiltered = useMemo(() => {
    if (cafeName.length < 2) return []
    return allUserCafes.filter(cafe => fuzzyMatch(cafeName, cafe)).slice(0, 5)
  }, [cafeName, allUserCafes])

  const reLogHint = useMemo(() => {
    if (coffeeSuggestions.length > 0 && coffeeSuggestions[0].name !== coffeeName) {
      return coffeeSuggestions[0]
    }
    return null
  }, [coffeeName, coffeeSuggestions])

  // --- VAULT IMPORT ENGINE ---
  useEffect(() => {
    const lookupCode = async () => {
      if (shareCodeInput.length !== 5) {
        setCodeSearchResult(null);
        setCodeError(null);
        return;
      }

      setIsSearchingCode(true);
      const response = await fetchCoffeeByCode(shareCodeInput);

      if (response.success && response.data) {
        setCodeSearchResult(response.data);
        setCodeError(null);
        setShouldShake(false); // No shake on success
      } else {
        setCodeError(response.error || "Vault connection failed");
        setCodeSearchResult(null);

        // TRIGGER THE SHAKE
        setShouldShake(true);
        setTimeout(() => setShouldShake(false), 400); // Reset after animation
      }
      setIsSearchingCode(false);
    }

    const timer = setTimeout(lookupCode, 300);
    return () => clearTimeout(timer);
  }, [shareCodeInput]);

  const applyDiscoveryData = (data: any) => {
    setCoffeeName(data.coffee_name || '')
    setRoasterName(data.roaster_name || '')
    setOriginCountry(data.origin_country || '')
    setProcess(data.process || '')
    setVariety(data.variety || '')
    setElevation(data.elevation || '')
    setFlavorNotes(data.flavor_notes || [])
    setCaffeine(data.caffeine || '4')
    setShowCodeInput(false)
    setShareCodeInput('')
    setCodeSearchResult(null)
    if (data.variety || data.elevation) setShowAdvanced(true)
  }

  const handleReLog = useCallback(async (name: string) => {
    const latest = await getLatestEntryByName(name)
    if (latest) applyDiscoveryData({
      ...latest,
      process: latest.metadata?.process,
      variety: latest.metadata?.variety,
      elevation: latest.metadata?.elevation,
      caffeine: latest.metadata?.caffeine
    })
    setShowCoffeeMenu(false)
  }, [])

  const handleAddNote = () => {
    const trimmed = currentNote.trim()
    if (trimmed && !flavorNotes.includes(trimmed)) {
      setFlavorNotes([...flavorNotes, trimmed]); setCurrentNote('')
    }
  }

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

  useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      const target = e.target as Node
      if (roasterRef.current && !roasterRef.current.contains(target)) setShowRoasterMenu(false)
      if (cafeRef.current && !cafeRef.current.contains(target)) setShowCafeMenu(false)
      if (coffeeRef.current && !coffeeRef.current.contains(target)) setShowCoffeeMenu(false)
      if (codeRef.current && !codeRef.current.contains(target)) setShowCodeInput(false)
    }
    document.addEventListener('mousedown', handleClick)
    return () => document.removeEventListener('mousedown', handleClick)
  }, [])

  useEffect(() => { if (state?.success) onClose() }, [state, onClose])

  return (
    <div className="relative w-full max-w-xl rounded-t-[2.5rem] md:rounded-[3.5rem] bg-card shadow-2xl border border-border h-[95dvh] flex flex-col font-sans overflow-hidden animate-in slide-in-from-bottom duration-500">

      <header className="flex justify-between items-center p-6 md:p-8 border-b border-border bg-card shrink-0 z-30">
        <h2 className="text-xl md:text-2xl font-black text-foreground italic tracking-tighter uppercase flex items-center gap-3">
          {initialData ? <PencilLine size={24} /> : <Zap size={24} />}
          {initialData ? 'Update Record' : 'Log Coffee'}
        </h2>

        <div className="flex items-center gap-2">
          {!initialData && (
            <div className="relative" ref={codeRef}>
              <button
                type="button"
                onClick={() => setShowCodeInput(!showCodeInput)}
                className={`h-12 px-5 rounded-full flex items-center gap-2 text-[10px] font-black uppercase tracking-widest transition-all ${showCodeInput ? 'bg-primary text-primary-foreground shadow-lg' : 'bg-muted text-muted-foreground/40 hover:text-foreground'}`}
              >
                <Hash size={16} /> {showCodeInput ? 'Close' : 'Import'}
              </button>

              {showCodeInput && (
                <div className="absolute top-14 right-0 w-80 bg-card border border-border rounded-[2rem] shadow-2xl p-5 space-y-4 animate-in fade-in zoom-in-95 duration-200 z-50">
                  <div className="space-y-2">
                    <label className="text-[8px] font-black uppercase tracking-[0.3em] text-muted-foreground/60 italic ml-1">Archive Identity Code</label>
                    <div className="relative">
                      <input
                        autoFocus
                        value={shareCodeInput}
                        onChange={(e) => setShareCodeInput(e.target.value.toUpperCase())}
                        maxLength={5}
                        placeholder="•••••"
                        className="w-full bg-muted/50 rounded-2xl px-5 py-4 text-xl font-mono font-black tracking-[0.4em] uppercase outline-none border border-border focus:border-primary/40 transition-all placeholder:text-muted-foreground/20"
                      />
                      {isSearchingCode && <Loader2 size={18} className="absolute right-5 top-1/2 -translate-y-1/2 animate-spin text-primary" />}
                    </div>
                  </div>

                  {codeError && (
                    <div className="p-3 bg-destructive/10 border border-destructive/20 rounded-xl">
                      <p className="text-[9px] font-black text-destructive uppercase tracking-widest text-center italic leading-tight">
                        {codeError}
                      </p>
                    </div>
                  )}

                  {codeSearchResult && (
                    <button
                      type="button"
                      onClick={() => applyDiscoveryData(codeSearchResult)}
                      className="w-full bg-primary/5 border border-primary/20 rounded-2xl p-4 text-left group hover:bg-primary transition-all active:scale-[0.97]"
                    >
                      <p className="text-[8px] font-black text-primary group-hover:text-primary-foreground/60 uppercase tracking-widest mb-1 italic">Bag Data Found</p>
                      <p className="text-sm font-black text-foreground group-hover:text-primary-foreground italic uppercase truncate">
                        {codeSearchResult.coffee_name || "Unknown Coffee"}
                      </p>
                      <p className="text-[9px] font-bold text-muted-foreground group-hover:text-primary-foreground/80 uppercase tracking-tight">
                        By {codeSearchResult.roaster_name}
                      </p>
                    </button>
                  )}
                </div>
              )}
            </div>
          )}
          <button type="button" onClick={onClose} className="h-12 w-12 flex items-center justify-center rounded-full bg-muted text-muted-foreground/40 active:text-foreground transition-colors"><X size={24} /></button>
        </div>
      </header>

      <form action={formAction} className="flex-1 overflow-y-auto no-scrollbar scroll-smooth flex flex-col">
        {(initialData?.share_code || initialImportCode) && (
          <input
            type="hidden"
            name="share_code"
            value={initialData?.share_code || initialImportCode || ''}
          />
        )}

        <div className="p-6 md:p-8 space-y-12 flex-1">
          <section className="space-y-8">
            <div className="flex gap-2 p-1 bg-muted rounded-2xl w-fit">
              {['Cafe', 'At Home'].map((type) => (
                <label key={type} className="cursor-pointer">
                  <input type="radio" name="entry_type" value={type} onChange={() => setEntryType(type)} checked={entryType === type} className="peer hidden" />
                  <div className="px-5 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all peer-checked:bg-card peer-checked:text-foreground text-muted-foreground/60">{type}</div>
                </label>
              ))}
            </div>

            <div className="relative space-y-1.5 border-b border-border pb-4" ref={coffeeRef}>
              <label className="text-[9px] font-black uppercase tracking-[0.2em] text-muted-foreground/40 flex items-center gap-2"><Bookmark size={10} />Coffee Name</label>
              <input
                name="coffee_name"
                value={coffeeName}
                onFocus={() => setShowCoffeeMenu(true)}
                onChange={(e) => { setCoffeeName(e.target.value); setShowCoffeeMenu(true); }}
                placeholder="e.g. Ethiopia Guji..."
                autoComplete="off"
                className="w-full text-2xl font-black italic uppercase tracking-tighter outline-none bg-transparent placeholder:text-muted-foreground/20 text-foreground"
              />

              {showCoffeeMenu && coffeeSuggestions.length > 0 && coffeeName !== coffeeSuggestions[0].name && (
                <div className="absolute z-50 w-full mt-1 bg-card border border-border rounded-2xl shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-200">
                  {coffeeSuggestions.map((item) => (
                    <button
                      key={item.name}
                      type="button"
                      onClick={() => handleReLog(item.name)}
                      className="w-full text-left px-5 py-4 hover:bg-primary hover:text-primary-foreground transition-colors border-b border-border last:border-0 group/item"
                    >
                      <div className="flex justify-between items-center w-full gap-4">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <History size={12} className="text-muted-foreground/30 group-hover/item:text-primary-foreground/50 transition-colors shrink-0" />
                          <span className="text-[10px] font-black uppercase tracking-widest truncate">
                            <span className="opacity-50 italic font-medium mr-1.5 lowercase">re-log</span>
                            {item.name}
                          </span>
                        </div>
                        {item.method && <span className="text-[8px] font-bold uppercase tracking-tight opacity-30 group-hover/item:opacity-60 italic shrink-0">Last noted as {item.method}</span>}
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-8">
              {entryType === 'Cafe' && (
                <div className="md:col-span-2 relative space-y-1.5" ref={cafeRef}>
                  <label className="text-[9px] font-black uppercase tracking-[0.2em] text-muted-foreground/40 flex items-center gap-2"><MapPin size={10} /> Cafe Location</label>
                  <input
                    name="cafe_name"
                    value={cafeName}
                    onFocus={() => setShowCafeMenu(true)}
                    onChange={(e) => { setCafeName(e.target.value); setShowCafeMenu(true); }}
                    autoComplete="off"
                    placeholder="e.g. Orbis Caffe..."
                    className="w-full text-lg font-bold outline-none border-b border-border pb-2 bg-transparent transition-all focus:border-primary text-foreground"
                  />
                  {showCafeMenu && cafeSuggestionsFiltered.length > 0 && (
                    <div className="absolute z-50 w-full mt-1 bg-card border border-border rounded-2xl shadow-2xl overflow-hidden">
                      {cafeSuggestionsFiltered.map((name) => (
                        <button key={name} type="button" onClick={() => { setCafeName(name); setShowCafeMenu(false); }} className="w-full text-left px-5 py-4 text-[10px] font-black uppercase tracking-widest hover:bg-primary hover:text-primary-foreground transition-colors border-b border-border last:border-0">{name}</button>
                      ))}
                    </div>
                  )}
                </div>
              )}

              <div className="relative space-y-1.5" ref={roasterRef}>
                <label className="text-[9px] font-black uppercase tracking-[0.2em] text-muted-foreground/40">Roaster Name</label>
                <input
                  name="roaster_name"
                  value={roasterName}
                  onFocus={() => setShowRoasterMenu(true)}
                  onChange={(e) => { setRoasterName(e.target.value); setShowRoasterMenu(true); }}
                  required
                  autoComplete="off"
                  className="w-full text-lg font-bold outline-none border-b border-border pb-2 bg-transparent transition-all focus:border-primary text-foreground"
                  placeholder="e.g. The Boredom Set"
                />
                {showRoasterMenu && roasterSuggestions.length > 0 && (
                  <div className="absolute z-50 w-full mt-1 bg-card border border-border rounded-2xl shadow-2xl overflow-hidden max-h-60 overflow-y-auto">
                    {roasterSuggestions.map((name) => (
                      <button key={name} type="button" onClick={() => { setRoasterName(name); setShowRoasterMenu(false); }} className="w-full text-left px-5 py-4 text-[10px] font-black uppercase tracking-widest hover:bg-primary hover:text-primary-foreground transition-colors border-b border-border last:border-0">{name}</button>
                    ))}
                  </div>
                )}
              </div>

              <div className="space-y-1.5">
                <label className="text-[9px] font-black uppercase tracking-[0.2em] text-muted-foreground/40">Origin</label>
                <input name="origin_country" value={originCountry} onChange={(e) => setOriginCountry(e.target.value)} list="origin-list" placeholder="Panama, Kenya..." className="w-full text-lg font-bold outline-none border-b border-border pb-2 bg-transparent text-foreground" required />
                <datalist id="origin-list">{COMBINED_ORIGINS.map(origin => <option key={origin} value={origin} />)}</datalist>
              </div>

              <div className="space-y-1.5">
                <label className="text-[9px] font-black uppercase tracking-[0.2em] text-muted-foreground/40 flex items-center gap-2"><Beaker size={10} /> Processing</label>
                <input name="process" value={process} onChange={(e) => setProcess(e.target.value)} list="process-list" placeholder="Washed, Natural..." className="w-full text-lg font-bold outline-none border-b border-border pb-2 bg-transparent text-foreground" />
                <datalist id="process-list">{PROCESSES.map(p => <option key={p} value={p} />)}</datalist>
              </div>

              <div className="space-y-1.5">
                <label className="text-[9px] font-black uppercase tracking-[0.2em] text-muted-foreground/40">Brew Method</label>
                <input name="brewing_type" value={brewMethod} onChange={(e) => setBrewMethod(e.target.value)} list="brewing-list" placeholder="V60, Aeropress..." className="w-full text-lg font-bold outline-none border-b border-border pb-2 bg-transparent text-foreground" />
                <datalist id="brewing-list">{BREW_METHODS.map(p => <option key={p} value={p} />)}</datalist>
              </div>
            </div>
          </section>

          <section className="space-y-6">
            <button type="button" onClick={() => setShowAdvanced(!showAdvanced)} className="flex items-center gap-2 text-[10px] font-black uppercase tracking-widest text-muted-foreground/60 hover:text-foreground transition-colors"><Layers size={14} /> {showAdvanced ? 'Hide Additional Info' : 'Show Additional Info'}</button>
            {showAdvanced && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-8 p-6 bg-muted rounded-3xl animate-in fade-in zoom-in-95">
                <div className="space-y-1.5">
                  <label className="text-[9px] font-black uppercase tracking-[0.2em] text-muted-foreground/40 flex items-center gap-2"><Tag size={10} /> Variety</label>
                  <input name="variety" value={variety} onChange={(e) => setVariety(e.target.value)} placeholder="SL28, Gesha..." list="variety-list" className="w-full text-lg font-bold outline-none border-b border-border pb-2 bg-transparent text-foreground" />
                  <datalist id="variety-list">{VARIETIES.map(v => <option key={v} value={v} />)}</datalist>
                </div>
                <div className="space-y-1.5">
                  <label className="text-[9px] font-black uppercase tracking-[0.2em] text-muted-foreground/40 flex items-center gap-2"><Mountain size={10} /> Altitude (MASL)</label>
                  <input name="elevation" value={elevation} onChange={(e) => setElevation(e.target.value)} placeholder='1500' type="text" className="w-full text-lg font-bold outline-none border-b border-border pb-2 bg-transparent text-foreground" />
                </div>
                <div className="md:col-span-2 space-y-4 pt-4 border-t border-border/50">
                  <div className="flex justify-between items-center">
                    <label className="text-[9px] font-black uppercase tracking-[0.2em] text-muted-foreground/40 flex items-center gap-2"><Zap size={10} /> Caffeine Content</label>
                    <span className="text-[10px] font-black uppercase tracking-widest text-foreground bg-card px-3 py-1 rounded-lg border border-border shadow-sm">{CAFFEINE_LEVELS[parseInt(caffeine)].label}</span>
                  </div>
                  <input type="range" name="caffeine" min="0" max="4" step="1" value={caffeine} onChange={(e) => setCaffeine(e.target.value)} className="w-full h-2 bg-muted-foreground/10 rounded-lg appearance-none cursor-pointer accent-primary" />
                </div>
              </div>
            )}
          </section>

          <section className="space-y-6">
            <label className="text-[10px] font-black uppercase tracking-[0.3em] text-muted-foreground/40 flex items-center gap-2 italic"><Tag size={14} /> Sensory Palette</label>
            <div className="flex flex-wrap gap-2">
              {flavorNotes.map((note) => (
                <div key={note} className="flex items-center gap-2 rounded-xl bg-primary text-primary-foreground px-4 py-2 text-[10px] font-black uppercase tracking-widest">
                  <span>{note}</span>
                  <button type="button" onClick={() => setFlavorNotes(n => n.filter(x => x !== note))} className="opacity-60 hover:opacity-100 transition-opacity"><X size={12} strokeWidth={3} /></button>
                  <input type="hidden" name="flavor_notes" value={note} />
                </div>
              ))}
            </div>
            <div className="flex gap-2 bg-muted rounded-2xl p-2 border border-border focus-within:ring-2 focus-within:ring-primary/20 transition-all shadow-inner">
              <input type="text" list="lexicon-suggestions" value={currentNote} onChange={(e) => setCurrentNote(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), handleAddNote())} placeholder="Add Flavor Note..." className="flex-1 bg-transparent px-4 py-2 text-sm font-bold outline-none placeholder:text-muted-foreground/30 text-foreground" />
              <datalist id="lexicon-suggestions">{LEXICON_NOTES.map(note => <option key={note} value={note} />)}</datalist>
              <button type="button" onClick={handleAddNote} className="h-10 w-10 flex items-center justify-center rounded-xl bg-primary text-primary-foreground active:scale-95 transition-all"><Plus size={20} /></button>
            </div>
          </section>

          <section className="space-y-4 pt-4">
            <div className="flex items-center gap-3 text-muted-foreground/30"><MessageSquare size={14} /><label className="text-[10px] font-black uppercase tracking-[0.3em] italic">Discovery Notes</label></div>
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
              className="w-full text-base font-bold text-foreground outline-none bg-transparent placeholder:text-muted-foreground/20 resize-none overflow-hidden min-h-[40px] leading-relaxed"
            />
          </section>

          <section className="flex items-center justify-between border-t border-border pt-8">
            <div className="flex items-center gap-2 text-muted-foreground/30"><Calendar size={14} /><label className="text-[10px] font-black uppercase tracking-[0.3em] italic">Service Date</label></div>
            <input type="date" name="logged_at" value={loggedAt} onChange={(e) => setLoggedAt(e.target.value)} className="text-[10px] font-black uppercase tracking-widest text-foreground bg-muted px-4 py-2 rounded-xl border border-border outline-none cursor-pointer" />
          </section>
        </div>

        <section className="bg-primary p-8 md:p-12 space-y-12 text-primary-foreground shrink-0">
          <div className="space-y-10">
            <div className="flex justify-between items-center">
              <label className="text-[10px] font-black uppercase tracking-[0.3em] opacity-40 italic flex items-center gap-2"><Heart size={14} className="fill-current" /> Buy Again?</label>
              <div className="flex gap-2 p-1 bg-primary-foreground/10 rounded-2xl">
                {['No', 'Maybe', 'Yes'].map((opt) => (
                  <label key={opt} className="cursor-pointer">
                    <input type="radio" name="buy_again" value={opt} onChange={() => setBuyAgain(opt)} checked={buyAgain === opt} className="peer hidden" />
                    <div className="px-6 py-3 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all peer-checked:bg-primary-foreground peer-checked:text-primary opacity-40 peer-checked:opacity-100">{opt}</div>
                  </label>
                ))}
              </div>
            </div>

            <div className="space-y-6">
              <div className="flex justify-between items-end">
                <label className="text-[10px] font-black uppercase tracking-[0.3em] opacity-40 italic text-left">Personal Score</label>
                <div className="flex items-baseline gap-1">
                  <span className="text-6xl font-black italic tracking-tighter text-primary-foreground">{Math.floor(rating)}</span>
                  <span className="text-xl font-bold opacity-30">{rating % 1 === 0 ? '.0' : '.5'}</span>
                </div>
              </div>
              <input name="rating" type="range" min="1" max="10" step="0.5" value={rating} onChange={(e) => setRating(parseFloat(e.target.value))} className="w-full h-3 rounded-lg bg-primary-foreground/20 appearance-none accent-primary-foreground cursor-pointer" />
            </div>
          </div>

          <div className="flex gap-4">
            {initialData && (
              <button type="button" onClick={async () => { if (confirm('Purge Record?')) { await deleteCoffeeLog(initialData.id); onClose(); } }} className="flex h-16 w-16 shrink-0 items-center justify-center rounded-[2rem] bg-primary-foreground/10 text-primary-foreground hover:bg-destructive hover:text-white active:scale-95 transition-all"><Trash2 size={24} /></button>
            )}
            <button disabled={isPending} className="flex-1 rounded-[2.25rem] bg-primary-foreground py-6 text-xs font-black uppercase tracking-[0.3em] text-primary active:scale-[0.98] disabled:opacity-50 transition-all shadow-xl">
              {isPending ? 'Syncing...' : initialData ? 'Update Archive' : 'Commit to Vault'}
            </button>
          </div>
        </section>
        <div className="h-10 bg-primary shrink-0" />
      </form>
    </div>
  )
}