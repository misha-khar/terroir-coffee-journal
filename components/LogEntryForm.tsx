'use client'

import { useState, useActionState, useEffect, useLayoutEffect, useRef, useCallback, useMemo } from 'react'
import {
  upsertCoffeeLog,
  deleteCoffeeLog,
  getGlobalSuggestions,
  getUserCafeSuggestions,
  getUserCoffeeNames,
  getCoffeePresets,
  fetchCoffeeByCode
} from '@/app/actions'
import { applyPresetToBase, matchPresets, presetCollectionLabel, type CoffeePreset } from '@/lib/coffee-presets'
import { BREW_METHODS, VARIETIES, PROCESSES, LEXICON_NOTES, SPECIALTY_REGIONS } from '@/lib/coffee-data'
import { fuzzyMatch } from '@/lib/utils'
import countries from 'world-countries'
import {
  X, Plus, Tag, PencilLine, Trash2, Zap, Heart,
  MessageSquare, Calendar, Bookmark, Layers, Beaker, Loader2, MapPin, Hash, Check, AlertCircle, ScanLine, RotateCcw, Coffee
} from 'lucide-react'
import ImageCapture from '@/components/ImageCapture'
import type { ExtractedCoffeeData } from '@/app/actions/image-extract'
import VoiceCapture from '@/components/VoiceCapture'
import LinkCapture from '@/components/LinkCapture'
import type { LinkExtraction } from '@/lib/link-extract'
import { MERGE_LABEL, applySuggestion, describeSuggestion, mergeExtraction, type MergeBase, type MergeFill, type MergeSuggestion } from '@/lib/entry-merge'
import type { VoiceExtractedData } from '@/lib/coffee-extract'
import { localToday } from '@/lib/dates'

export interface CoffeeLog {
  id: string;
  coffee_name: string | null;
  roaster_name: string;
  origin_country: string;
  entry_type: string;
  cafe_name: string | null;
  brewing_type: string | null;
  logged_at: string;
  buy_again: string | null;
  rating: number | null;
  flavor_notes: string[];
  notes: string;
  share_code?: string;
  metadata: {
    variety: string | null;
    process: string | null;
    caffeine: string;
  };
}

interface LogEntryFormProps {
  initialData?: CoffeeLog | null;
  prefillData?: CoffeeLog | null;
  initialImportCode?: string | null;
  experienceLevel: string;
  onClose: () => void;
  /** Called with the saved entry's id after a successful save (before onClose). */
  onSaved?: (entryId: string | null) => void;
  /** Start with "Haven't tasted yet" switched on (e.g. logging a bag to save a recipe). */
  defaultUntasted?: boolean;
  /** Replaces the "Relogging …" banner text when prefilling for another reason. */
  prefillNote?: string;
  /** Editing: details read from a bag photo to merge in (blanks filled, the rest offered). */
  mergeData?: ExtractedCoffeeData | null;
}

const splitList = (s: string | null | undefined) => (s ? s.split(',').map(x => x.trim()).filter(Boolean) : [])
const baseFromLog = (log: CoffeeLog): MergeBase => ({
  coffeeName: log.coffee_name ?? '', roasterName: log.roaster_name ?? '',
  origins: splitList(log.origin_country), varieties: splitList(log.metadata?.variety), processes: splitList(log.metadata?.process),
  flavorNotes: log.flavor_notes ?? [], notes: log.notes ?? '',
})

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

export default function LogEntryForm({ initialData, prefillData, experienceLevel, initialImportCode, onClose, onSaved, defaultUntasted = false, prefillNote, mergeData = null }: LogEntryFormProps) {
  const boundAction = upsertCoffeeLog.bind(null, initialData?.id || null)
  const [state, formAction, isPending] = useActionState(boundAction, null)

  // fillSource provides field defaults: editing uses initialData, relogging uses prefillData
  const fillSource = initialData ?? prefillData ?? null
  // Opened from "Add details from a photo": the scan is merged in up front.
  const [initialMerge] = useState(() => (initialData && mergeData ? mergeExtraction(baseFromLog(initialData), mergeData) : null))
  const m0 = initialMerge?.base

  // --- Multi-Select States ---
  const [originCountries, setOriginCountries] = useState<string[]>(m0 ? m0.origins : fillSource?.origin_country ? fillSource.origin_country.split(', ') : [])
  const [varieties, setVarieties] = useState<string[]>(m0 ? m0.varieties : fillSource?.metadata?.variety ? fillSource.metadata.variety.split(', ') : [])
  const [processes, setProcesses] = useState<string[]>(m0 ? m0.processes : fillSource?.metadata?.process ? fillSource.metadata.process.split(', ') : [])
  const [flavorNotes, setFlavorNotes] = useState<string[]>(m0 ? m0.flavorNotes : fillSource?.flavor_notes || [])

  // --- Input Buffer States ---
  const [currentOriginInput, setCurrentOriginInput] = useState('')
  const [currentVarietyInput, setCurrentVarietyInput] = useState('')
  const [currentProcessInput, setCurrentProcessInput] = useState('')
  const [currentNote, setCurrentNote] = useState('')

  // --- Standard Form State ---
  const [entryType, setEntryType] = useState(fillSource?.entry_type || 'Cafe')
  const [coffeeName, setCoffeeName] = useState(m0 ? m0.coffeeName : fillSource?.coffee_name || '')
  const [roasterName, setRoasterName] = useState(m0 ? m0.roasterName : fillSource?.roaster_name || '')
  const [cafeName, setCafeName] = useState(fillSource?.cafe_name || '')
  const [brewMethod, setBrewMethod] = useState(fillSource?.brewing_type || '')
  // "Other" shows a text box. It's open when chosen, or whenever the value
  // isn't one of the buttons (e.g. an older entry, or a scan that read "V60").
  const [otherChosen, setOtherChosen] = useState(false)
  const otherRef = useRef<HTMLInputElement>(null)
  const presetMethod = BREW_METHODS.find(m => m.toLowerCase() === brewMethod.trim().toLowerCase()) ?? null
  const otherOpen = otherChosen || (brewMethod.trim() !== '' && !presetMethod)
  const [rating, setRating] = useState(fillSource?.rating || 5)
  const [ratingText, setRatingText] = useState(String(fillSource?.rating || 5))
  // Editing an unrated entry keeps it unrated until the user switches this off.
  const [untasted, setUntasted] = useState(initialData ? initialData.rating == null : defaultUntasted)
  // Relogging copies the notes too: they often hold coffee details that have no
  // field of their own (producer, farm, altitude). They're flagged for review.
  const copiedNotesText = !initialData && prefillData?.notes?.trim() ? prefillData.notes : ''
  const [notes, setNotes] = useState(m0 ? m0.notes : initialData?.notes || copiedNotesText)
  const [reviewCopiedNotes, setReviewCopiedNotes] = useState(copiedNotesText !== '')
  const [caffeine, setCaffeine] = useState(fillSource?.metadata?.caffeine || '4')
  const [loggedAt, setLoggedAt] = useState(initialData?.logged_at || localToday())   // today for relog
  const [buyAgain, setBuyAgain] = useState(fillSource?.buy_again || 'Maybe')

  // --- Image Extraction ---
  const [extractionApplied, setExtractionApplied] = useState(false)
  const [extractionSource, setExtractionSource] = useState<'image' | 'voice' | 'link'>('image')
  // Fields a link's page only implied (e.g. the country, from a region).
  const [inferredFields, setInferredFields] = useState<string[]>([])

  const applyExtraction = (data: ExtractedCoffeeData) => {
    if (data.coffee_name)              setCoffeeName(data.coffee_name)
    if (data.roaster_name)             setRoasterName(data.roaster_name)
    if (data.origin_country?.length)   setOriginCountries(data.origin_country)
    if (data.variety?.length)          setVarieties(data.variety)
    if (data.process?.length)          setProcesses(data.process)
    if (data.flavor_notes?.length)     setFlavorNotes(data.flavor_notes)
    if (data.notes)                    setNotes(prev => prev ? prev : data.notes!)
    if (data.variety?.length || data.process?.length) setShowAdvanced(true)
    setExtractionSource('image')
    setInferredFields([])
    setExtractionApplied(true)
  }
  const applyLinkExtraction = ({ data, inferred }: LinkExtraction) => {
    applyExtraction(data)
    setExtractionSource('link')
    setInferredFields(inferred)
  }

  // Editing: a photo merges in. Blanks are filled; anything already entered
  // stays, and differences are offered one by one (see lib/entry-merge).
  const [mergeReport, setMergeReport] = useState<{ filled: MergeFill[]; suggestions: MergeSuggestion[] } | null>(
    initialMerge ? { filled: initialMerge.filled, suggestions: initialMerge.suggestions } : null)
  const currentBase = (): MergeBase => ({ coffeeName, roasterName, origins: originCountries, varieties, processes, flavorNotes, notes })
  const setBase = (b: MergeBase) => {
    setCoffeeName(b.coffeeName); setRoasterName(b.roasterName); setOriginCountries(b.origins)
    setVarieties(b.varieties); setProcesses(b.processes); setFlavorNotes(b.flavorNotes); setNotes(b.notes)
    if (b.varieties.length || b.processes.length) setShowAdvanced(true)
  }
  const applyMerge = (data: ExtractedCoffeeData) => {
    const r = mergeExtraction(currentBase(), data)
    setBase(r.base)
    setMergeReport({ filled: r.filled, suggestions: r.suggestions })
  }
  const acceptSuggestion = (sg: MergeSuggestion) => {
    setBase(applySuggestion(currentBase(), sg))
    setMergeReport(r => (r ? { ...r, suggestions: r.suggestions.filter(x => x !== sg) } : r))
  }
  const dismissSuggestion = (sg: MergeSuggestion) => setMergeReport(r => (r ? { ...r, suggestions: r.suggestions.filter(x => x !== sg) } : r))

  // Voice fills the same fields as a photo, plus what only speech carries.
  // Only fields the speaker actually mentioned are changed.
  const applyVoiceExtraction = (data: VoiceExtractedData) => {
    if (data.coffee_name)              setCoffeeName(data.coffee_name)
    if (data.roaster_name)             setRoasterName(data.roaster_name)
    if (data.origin_country?.length)   setOriginCountries(data.origin_country)
    if (data.variety?.length)          setVarieties(data.variety)
    if (data.process?.length)          setProcesses(data.process)
    if (data.flavor_notes?.length)     setFlavorNotes(data.flavor_notes)
    if (data.notes)                    setNotes(prev => prev ? `${prev}\n${data.notes}` : data.notes!)
    if (data.rating !== null)          { setRating(data.rating); setRatingText(String(data.rating)) }
    if (data.brewing_type)             setBrewMethod(data.brewing_type)
    if (data.entry_type)               setEntryType(data.entry_type)
    if (data.cafe_name)                setCafeName(data.cafe_name)
    if (data.buy_again)                setBuyAgain(data.buy_again)
    if (data.variety?.length || data.process?.length) setShowAdvanced(true)
    setExtractionSource('voice')
    setInferredFields([])
    setExtractionApplied(true)
  }

  // --- UI Visibility Logic ---
  const isAdvancedUser = ['Home Pro', 'Barista'].includes(experienceLevel)
  const hasAdvancedData = varieties.length > 0 || processes.length > 0
  const [showAdvanced, setShowAdvanced] = useState(isAdvancedUser || hasAdvancedData)

  const [showCoffeeMenu, setShowCoffeeMenu] = useState(false)
  const [showRoasterMenu, setShowRoasterMenu] = useState(false)
  const [showCafeMenu, setShowCafeMenu] = useState(false)
  
  const cafeRef = useRef<HTMLDivElement>(null)
  const roasterRef = useRef<HTMLDivElement>(null)
  const coffeeRef = useRef<HTMLDivElement>(null)
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  // Grow the notes box to fit its text, including text that was filled in
  // (editing, relogging, a scan) rather than typed.
  useLayoutEffect(() => {
    const el = textareaRef.current
    if (!el) return
    el.style.height = 'auto'
    // scrollHeight leaves out the border; add it back so nothing is clipped.
    el.style.height = `${el.scrollHeight + el.offsetHeight - el.clientHeight}px`
  }, [notes])

  // --- Autocomplete Data ---
  const [allUserCoffees, setAllUserCoffees] = useState<{ name: string; method: string | null }[]>([])
  const [allUserCafes, setAllUserCafes] = useState<string[]>([])
  const [presets, setPresets] = useState<CoffeePreset[]>([])
  const [presetApplied, setPresetApplied] = useState<string | null>(null)
  const [roasterSuggestions, setRoasterSuggestions] = useState<string[]>([])
  const [isImporting, setIsImporting] = useState(false)
  const [shareCodeInput, setShareCodeInput] = useState(initialImportCode?.toUpperCase() || '')
  const [importStatus, setImportStatus] = useState<'idle' | 'loading' | 'ready' | 'applied' | 'error'>('idle')
  const [importError, setImportError] = useState('')
  type PendingImport = { coffee_name: string; roaster_name: string; origin_country: string; flavor_notes: string[]; caffeine: string; variety: string; process: string }
  const [pendingImport, setPendingImport] = useState<PendingImport | null>(null)
  const pendingCodeRef = useRef<string | null>(null)

  useEffect(() => {
    getUserCoffeeNames().then(setAllUserCoffees)
    getUserCafeSuggestions().then(setAllUserCafes)
    getCoffeePresets().then(setPresets)
  }, [])

  useEffect(() => {
    const fetchRoasters = async () => {
      if (roasterName.length < 2) { setRoasterSuggestions([]); return; }
      const results = await getGlobalSuggestions(roasterName, 'roaster_name')
      setRoasterSuggestions(results)
    }
    const timer = setTimeout(fetchRoasters, 300)
    return () => clearTimeout(timer)
  }, [roasterName])

  const handleImportCode = useCallback(async (code: string) => {
    pendingCodeRef.current = code
    setIsImporting(true)
    setImportStatus('loading')
    setImportError('')
    setPendingImport(null)
    try {
      const result = await fetchCoffeeByCode(code)
      if (pendingCodeRef.current !== code) return
      if ('error' in result) {
        setImportStatus('error')
        setImportError(result.error as string)
        return
      }
      const { data } = result
      if (!data) {
        setImportStatus('error')
        setImportError('No data returned — try again.')
        return
      }
      setPendingImport(data as PendingImport)
      setImportStatus('ready')
    } catch {
      if (pendingCodeRef.current === code) {
        setImportStatus('error')
        setImportError('Network error — check your connection and try again.')
      }
    } finally {
      if (pendingCodeRef.current === code) setIsImporting(false)
    }
  }, [])

  const applyImport = () => {
    if (!pendingImport) return
    setCoffeeName(pendingImport.coffee_name ?? '')
    setRoasterName(pendingImport.roaster_name ?? '')
    if (pendingImport.origin_country) setOriginCountries([pendingImport.origin_country])
    setFlavorNotes(Array.isArray(pendingImport.flavor_notes) ? pendingImport.flavor_notes : [])
    if (pendingImport.caffeine) setCaffeine(pendingImport.caffeine)
    if (pendingImport.variety && pendingImport.variety !== 'N/A') setVarieties([pendingImport.variety])
    if (pendingImport.process && pendingImport.process !== 'N/A') setProcesses([pendingImport.process])
    setEntryType('Bag')
    setImportStatus('applied')
  }

  useEffect(() => {
    // Looks the code up once all five characters are in, typed or from a link.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (shareCodeInput.length === 5) handleImportCode(shareCodeInput)
  }, [shareCodeInput, handleImportCode])

  const presetSuggestions = useMemo(() => matchPresets(coffeeName, presets), [coffeeName, presets])
  const coffeeSuggestions = useMemo(() => {
    if (coffeeName.length < 2) return []
    // A preset with the same name is shown instead: picking it fills the details.
    const presetNames = new Set(presetSuggestions.map(p => p.coffee_name.toLowerCase()))
    return allUserCoffees.filter(item => fuzzyMatch(coffeeName, item.name) && !presetNames.has(item.name.toLowerCase())).slice(0, 5)
  }, [coffeeName, allUserCoffees, presetSuggestions])

  // Picking a preset fills in the bag's details, without overwriting anything
  // the user typed (see applyPresetToBase). Score and impressions stay theirs.
  const lastPresetRef = useRef<CoffeePreset | null>(null)
  const applyPreset = (p: CoffeePreset) => {
    setBase(applyPresetToBase(currentBase(), p, lastPresetRef.current))
    lastPresetRef.current = p
    if (!initialData) setEntryType('At Home')
    setShowCoffeeMenu(false)
    setPresetApplied(presetCollectionLabel(p.collection))
  }

  const cafeSuggestionsFiltered = useMemo(() => {
    if (cafeName.length < 2) return []
    return allUserCafes.filter(cafe => fuzzyMatch(cafeName, cafe)).slice(0, 5)
  }, [cafeName, allUserCafes])

  // --- Handlers ---
  const handleAddOrigin = (val: string) => { if (val.trim() && !originCountries.includes(val.trim())) { setOriginCountries([...originCountries, val.trim()]); setCurrentOriginInput(''); } }
  const handleAddVariety = (val: string) => { if (val.trim() && !varieties.includes(val.trim())) { setVarieties([...varieties, val.trim()]); setCurrentVarietyInput(''); } }
  const handleAddProcess = (val: string) => { if (val.trim() && !processes.includes(val.trim())) { setProcesses([...processes, val.trim()]); setCurrentProcessInput(''); } }
  const handleAddNote = () => { if (currentNote.trim() && !flavorNotes.includes(currentNote.trim())) { setFlavorNotes([...flavorNotes, currentNote.trim()]); setCurrentNote(''); } }

  useEffect(() => {
    if (state?.success) {
      onSaved?.((state as { entryId?: string }).entryId ?? null)
      onClose()
    }
  }, [state, onClose, onSaved])

  return (
    <div className="relative w-full max-w-xl rounded-t-[2.5rem] md:rounded-[3.5rem] bg-card shadow-2xl border border-border h-[95svh] max-h-full flex flex-col font-sans overflow-clip animate-in slide-in-from-bottom duration-500">
      <header className="flex justify-between items-center p-6 md:p-8 border-b border-border bg-card shrink-0 z-30">
        <h2 className="text-xl md:text-2xl font-black text-foreground italic tracking-tighter uppercase flex items-center gap-3">
          {initialData ? <PencilLine size={24} /> : <Zap size={24} />}
          {initialData ? 'Update Record' : 'Log Coffee'}
          {isImporting && <Loader2 size={18} className="animate-spin text-muted-foreground/40" />}
        </h2>
        <div className="flex items-center gap-2">
          {!initialData && <VoiceCapture onExtracted={applyVoiceExtraction} />}
          <ImageCapture onExtracted={initialData ? applyMerge : applyExtraction} />
          <button type="button" onClick={onClose} aria-label="Close" title="Close" className="h-12 w-12 flex items-center justify-center rounded-full bg-muted text-muted-foreground active:text-foreground transition-colors"><X size={24} /></button>
        </div>
      </header>

      <form action={formAction} className="flex-1 overflow-y-auto overscroll-contain no-scrollbar scroll-smooth flex flex-col">
        {/* Preserve share code when editing so upsert doesn't overwrite it with null */}
        {initialData?.share_code && (
          <input type="hidden" name="share_code" value={initialData.share_code} />
        )}
        <div className="p-6 md:p-8 space-y-10 flex-1">
          {/* RELOG BANNER */}
          {prefillData && (
            <div className="flex items-center gap-2.5 rounded-2xl bg-primary/5 border border-primary/20 px-4 py-3">
              <RotateCcw size={14} className="text-primary shrink-0" />
              <p className="text-[11px] font-black uppercase tracking-[0.15em] text-primary">
                {prefillNote ?? `Relogging ${prefillData.coffee_name || prefillData.roaster_name} — adjust as needed${copiedNotesText ? '. Your notes were copied: review them below' : ''}`}
              </p>
            </div>
          )}

          {/* PHOTO MERGE (editing) */}
          {mergeReport && (
            <section className="rounded-2xl bg-primary/5 border border-primary/20 px-4 py-4 space-y-3" data-testid="merge-report" aria-label="Details from the photo">
              <div className="flex items-start gap-2.5">
                <ScanLine size={14} className="text-primary shrink-0 mt-0.5" aria-hidden="true" />
                <p className="text-[11px] font-black uppercase tracking-[0.15em] text-primary">
                  {mergeReport.filled.length === 0 && mergeReport.suggestions.length === 0
                    ? 'Nothing new on the photo: this entry already has it all'
                    : 'Merged in from the photo. Review, then tap Update Entry to save'}
                </p>
                <button type="button" onClick={() => setMergeReport(null)} aria-label="Dismiss" className="ml-auto text-muted-foreground hover:text-foreground transition-colors shrink-0"><X size={12} /></button>
              </div>
              {mergeReport.filled.length > 0 && (
                <ul className="space-y-1" data-testid="merge-filled">
                  {mergeReport.filled.map(f => (
                    <li key={f.field} className="flex gap-2.5 text-sm text-foreground">
                      <Check size={14} className="text-primary shrink-0 mt-0.5" aria-hidden="true" />
                      <span><span className="font-black">{MERGE_LABEL[f.field]}:</span> <span className="break-words">{f.value}</span></span>
                    </li>
                  ))}
                </ul>
              )}
              {mergeReport.suggestions.length > 0 && (
                <ul className="space-y-2" data-testid="merge-suggestions">
                  {mergeReport.suggestions.map(sg => (
                    <li key={`${sg.field}-${sg.mode}`} className="rounded-xl border border-border bg-card px-3 py-2 space-y-2">
                      <p className="text-sm text-foreground"><span className="font-black">{MERGE_LABEL[sg.field]}:</span> <span className="break-words">{describeSuggestion(sg)}</span></p>
                      <div className="flex flex-wrap gap-2">
                        <button type="button" onClick={() => acceptSuggestion(sg)} aria-label={`${sg.mode === 'replace' ? 'Use' : 'Add'} the photo's ${MERGE_LABEL[sg.field].toLowerCase()}`}
                          className="rounded-full bg-primary px-3 py-1.5 text-[11px] font-black uppercase tracking-widest text-primary-foreground">
                          {sg.mode === 'replace' ? 'Use it' : 'Add'}
                        </button>
                        <button type="button" onClick={() => dismissSuggestion(sg)} aria-label={`Keep my ${MERGE_LABEL[sg.field].toLowerCase()}`}
                          className="rounded-full border border-border px-3 py-1.5 text-[11px] font-black uppercase tracking-widest text-foreground">
                          Keep mine
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          )}

          {/* IMAGE EXTRACTION CONFIRMATION */}
          {extractionApplied && (
            <div className="flex items-center gap-2.5 rounded-2xl bg-primary/5 border border-primary/20 px-4 py-3">
              <ScanLine size={14} className="text-primary shrink-0" />
              <p className="text-[11px] font-black uppercase tracking-[0.15em] text-primary">Fields auto-filled from {extractionSource === 'link' ? 'the link' : extractionSource} — please review before saving{inferredFields.length > 0 && `. Not stated on the page, so double-check: ${inferredFields.join(', ')}`}</p>
              <button type="button" onClick={() => setExtractionApplied(false)} aria-label="Dismiss" className="ml-auto text-muted-foreground hover:text-foreground transition-colors shrink-0"><X size={12} /></button>
            </div>
          )}

          {/* IMPORT FROM SHARE CODE */}
          {!initialData && (
            <div className="space-y-2">
              <label className="text-[11px] font-black uppercase tracking-[0.2em] text-muted-foreground flex items-center gap-2">
                <Hash size={10} /> Import from Share Code
              </label>
              <div className={`flex items-center rounded-2xl border transition-colors ${
                importStatus === 'applied'  ? 'bg-primary/5 border-primary/30' :
                importStatus === 'error'    ? 'bg-destructive/5 border-destructive/30' :
                'bg-muted/50 border-border'
              }`}>
                <input
                  type="text"
                  maxLength={5}
                  value={shareCodeInput}
                  onChange={(e) => {
                    const val = e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '')
                    setShareCodeInput(val)
                    setImportStatus('idle')
                    setImportError('')
                    setPendingImport(null)
                  }}
                  placeholder="XXXXX"
                  className="flex-1 bg-transparent px-5 py-3 text-sm font-black uppercase tracking-[0.4em] outline-none text-foreground placeholder:text-muted-foreground"
                />
                <div className="pr-4 shrink-0">
                  {importStatus === 'loading' && <Loader2 size={16} className="animate-spin text-muted-foreground/40" />}
                  {importStatus === 'applied' && <Check size={16} className="text-primary" />}
                  {importStatus === 'error'   && <AlertCircle size={16} className="text-destructive" />}
                </div>
              </div>
              {importStatus === 'ready' && pendingImport && (
                <div className="flex items-center justify-between rounded-2xl bg-card border border-border px-5 py-3 shadow-sm">
                  <div className="min-w-0">
                    <p className="text-[11px] font-black uppercase tracking-widest text-foreground truncate">{pendingImport.coffee_name}</p>
                    <p className="text-[11px] font-black uppercase tracking-[0.15em] text-muted-foreground mt-0.5 truncate">{pendingImport.roaster_name}</p>
                  </div>
                  <button
                    type="button"
                    onClick={applyImport}
                    className="ml-4 shrink-0 px-5 py-2.5 rounded-xl bg-primary text-primary-foreground text-[11px] font-black uppercase tracking-widest active:scale-95 transition-transform"
                  >
                    Apply?
                  </button>
                </div>
              )}
              {importStatus === 'error' && (
                <p className="text-[11px] font-black uppercase tracking-widest text-destructive px-1">{importError}</p>
              )}
              {importStatus === 'applied' && (
                <p className="text-[11px] font-black uppercase tracking-widest text-muted-foreground px-1">Details imported — edit freely below</p>
              )}
            </div>
          )}

          {!initialData && <LinkCapture onExtracted={applyLinkExtraction} />}

          {/* TYPE TOGGLE */}
          <div className="flex gap-2 p-1 bg-muted rounded-2xl w-fit">
            {['Cafe', 'At Home'].map((type) => (
              <label key={type} className="relative cursor-pointer">
                <input type="radio" name="entry_type" value={type} onChange={() => setEntryType(type)} checked={entryType === type} className="peer sr-only" />
                <div className="px-5 py-2 rounded-xl text-[11px] font-black uppercase tracking-widest transition peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-checked:bg-card peer-checked:text-foreground text-muted-foreground">{type}</div>
              </label>
            ))}
          </div>
          {/* Preserve any entry_type not covered by the toggle (e.g. an imported "Bag")
              so it isn't silently nulled on save. */}
          {!['Cafe', 'At Home'].includes(entryType) && (
            <input type="hidden" name="entry_type" value={entryType} />
          )}

          {/* BREW METHOD — near the top so it gets logged; never pre-filled */}
          <div className="space-y-3 rounded-[1.75rem] border border-border bg-muted/30 p-5">
            <p id="brew-method-label" className="text-[11px] font-black uppercase tracking-[0.2em] text-foreground/70 flex items-center gap-2">
              <Coffee size={12} /> How was it brewed?
            </p>
            <div className="flex flex-wrap gap-2" role="group" aria-labelledby="brew-method-label">
              {BREW_METHODS.map(m => {
                const on = !otherOpen && presetMethod === m
                return (
                  <button
                    key={m}
                    type="button"
                    aria-pressed={on}
                    onClick={() => { setOtherChosen(false); setBrewMethod(on ? '' : m) }}
                    className={`px-4 py-2 rounded-xl border text-[11px] font-black uppercase tracking-widest transition-colors ${on ? 'bg-primary text-primary-foreground border-primary' : 'bg-card text-muted-foreground border-border hover:border-primary/40'}`}
                  >
                    {m}
                  </button>
                )
              })}
              <button
                type="button"
                aria-pressed={otherOpen}
                aria-expanded={otherOpen}
                aria-controls="brewing_type_other"
                onClick={() => {
                  if (otherOpen) { setOtherChosen(false); setBrewMethod('') }
                  else { setOtherChosen(true); setBrewMethod(''); setTimeout(() => otherRef.current?.focus(), 0) }
                }}
                className={`px-4 py-2 rounded-xl border text-[11px] font-black uppercase tracking-widest transition-colors ${otherOpen ? 'bg-primary text-primary-foreground border-primary' : 'bg-card text-muted-foreground border-border hover:border-primary/40'}`}
              >
                Other
              </button>
            </div>
            {otherOpen ? (
              <input
                ref={otherRef}
                id="brewing_type_other"
                name="brewing_type"
                aria-label="Other brew method"
                value={brewMethod}
                maxLength={40}
                onChange={(e) => setBrewMethod(e.target.value)}
                onBlur={() => {
                  // Typed one of the buttons? Snap to it so it's spelled consistently.
                  if (presetMethod) { setBrewMethod(presetMethod); setOtherChosen(false) }
                }}
                placeholder="e.g. V60, Aeropress, Chemex…"
                className="w-full text-base font-bold outline-none border-b border-border pb-2 bg-transparent text-foreground placeholder:text-muted-foreground animate-in fade-in slide-in-from-top-1 duration-200"
              />
            ) : (
              <input type="hidden" name="brewing_type" value={presetMethod ?? brewMethod} />
            )}
          </div>

          {/* PRIMARY SECTION */}
          <section className="space-y-8">
            {/* Coffee Name with Autocomplete */}
            <div className="relative space-y-1.5 border-b border-border pb-4" ref={coffeeRef}>
              <label className="text-[11px] font-black uppercase tracking-[0.2em] text-muted-foreground flex items-center gap-2"><Bookmark size={10} />Coffee Name</label>
              <input name="coffee_name" value={coffeeName} onFocus={() => setShowCoffeeMenu(true)} onChange={(e) => { setCoffeeName(e.target.value); setShowCoffeeMenu(true); setPresetApplied(null); }} placeholder="e.g. Ethiopia Guji or PGH '26..." autoComplete="off" className="w-full text-2xl font-black italic uppercase tracking-tighter outline-none bg-transparent text-foreground placeholder:text-muted-foreground" />
              {presetApplied && (
                <p data-testid="preset-applied" className="text-[11px] font-bold text-primary">Filled in from the {presetApplied} list. Add your score and your own impressions.</p>
              )}
              {showCoffeeMenu && (presetSuggestions.length > 0 || coffeeSuggestions.length > 0) && (
                <div data-testid="coffee-name-menu" className="absolute z-50 w-full mt-1 bg-card border border-border rounded-2xl shadow-2xl overflow-y-auto max-h-80 overscroll-contain">
                  {presetSuggestions.map((p) => (
                    <button key={p.id} type="button" onClick={() => applyPreset(p)} data-testid="preset-option" className="w-full text-left px-5 py-4 hover:bg-primary hover:text-primary-foreground border-b border-border last:border-0">
                      <span className="block text-[11px] font-black uppercase tracking-widest">{p.coffee_name}</span>
                    </button>
                  ))}
                  {coffeeSuggestions.map((item) => (
                    <button key={item.name} type="button" onClick={() => { setCoffeeName(item.name); setShowCoffeeMenu(false); }} className="w-full text-left px-5 py-4 hover:bg-primary hover:text-primary-foreground text-[11px] font-black uppercase tracking-widest border-b border-border last:border-0">{item.name}</button>
                  ))}
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-8">
              {/* Cafe Location with Autocomplete */}
              {entryType === 'Cafe' && (
                <div className="md:col-span-2 relative space-y-1.5" ref={cafeRef}>
                  <label className="text-[11px] font-black uppercase tracking-[0.2em] text-muted-foreground flex items-center gap-2"><MapPin size={10} /> Cafe Location</label>
                  <input name="cafe_name" value={cafeName} onFocus={() => setShowCafeMenu(true)} onChange={(e) => { setCafeName(e.target.value); setShowCafeMenu(true); }} autoComplete="off" placeholder="e.g. Orbis Caffe..." className="w-full text-lg font-bold outline-none border-b border-border pb-2 bg-transparent text-foreground" />
                  {showCafeMenu && cafeSuggestionsFiltered.length > 0 && (
                    <div className="absolute z-50 w-full mt-1 bg-card border border-border rounded-2xl shadow-2xl overflow-hidden">
                      {cafeSuggestionsFiltered.map((name) => (
                        <button key={name} type="button" onClick={() => { setCafeName(name); setShowCafeMenu(false); }} className="w-full text-left px-5 py-4 text-[11px] font-black uppercase tracking-widest hover:bg-primary hover:text-primary-foreground border-b border-border last:border-0">{name}</button>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Roaster Name with Autocomplete */}
              <div className="relative md:col-span-2 space-y-1.5" ref={roasterRef}>
                <label className="text-[11px] font-black uppercase tracking-[0.2em] text-muted-foreground">Roaster Name</label>
                <input name="roaster_name" value={roasterName} onFocus={() => setShowRoasterMenu(true)} onChange={(e) => { setRoasterName(e.target.value); setShowRoasterMenu(true); }} required autoComplete="off" className="w-full text-lg font-bold outline-none border-b border-border pb-2 bg-transparent text-foreground" placeholder="e.g. Sey Coffee" />
                {showRoasterMenu && roasterSuggestions.length > 0 && (
                  <div className="absolute z-50 w-full mt-1 bg-card border border-border rounded-2xl shadow-2xl overflow-hidden max-h-48 overflow-y-auto">
                    {roasterSuggestions.map((name) => (
                      <button key={name} type="button" onClick={() => { setRoasterName(name); setShowRoasterMenu(false); }} className="w-full text-left px-5 py-4 text-[11px] font-black uppercase tracking-widest hover:bg-primary hover:text-primary-foreground border-b border-border last:border-0">{name}</button>
                    ))}
                  </div>
                )}
              </div>

              {/* Multi-Select Origin(s) */}
              <div className="space-y-4 md:col-span-2">
                <label className="text-[11px] font-black uppercase tracking-[0.2em] text-muted-foreground flex items-center gap-2"><MapPin size={10} /> Origin(s)</label>
                <div className="flex flex-wrap gap-2">
                  {originCountries.map(c => (
                    <div key={c} className="flex items-center gap-2 rounded-xl bg-muted px-4 py-2 text-[11px] font-black uppercase border border-border group">
                      <span>{c}</span>
                      <button type="button" onClick={() => setOriginCountries(n => n.filter(x => x !== c))} aria-label={`Remove ${c}`} className="opacity-70 hover:opacity-100"><X size={12}/></button>
                      <input type="hidden" name="origin_country" value={c} />
                    </div>
                  ))}
                </div>
                <div className="flex gap-2 bg-muted/50 rounded-2xl p-2 border border-border">
                  <input type="text" list="origin-list" value={currentOriginInput} onChange={e => setCurrentOriginInput(e.target.value)} onKeyDown={e => e.key === 'Enter' && (e.preventDefault(), handleAddOrigin(currentOriginInput))} placeholder="Add Country..." className="flex-1 bg-transparent px-4 py-2 text-sm font-bold outline-none text-foreground" />
                  <datalist id="origin-list">{COMBINED_ORIGINS.map(o => <option key={o} value={o} />)}</datalist>
                  <button type="button" onClick={() => handleAddOrigin(currentOriginInput)} aria-label="Add origin" className="h-10 w-10 flex items-center justify-center rounded-xl bg-primary text-primary-foreground"><Plus size={20}/></button>
                </div>
              </div>

              {/* Given Notes (formerly flavor notes) */}
              <div className="space-y-4 md:col-span-2">
                <label className="text-[11px] font-black uppercase tracking-[0.2em] text-muted-foreground italic flex items-center gap-2"><Tag size={10} /> Given Notes</label>
                <div className="flex flex-wrap gap-2">
                  {flavorNotes.map((note) => (
                    <div key={note} className="flex items-center gap-2 rounded-xl bg-primary text-primary-foreground px-4 py-2 text-[11px] font-black uppercase tracking-widest">
                      <span>{note}</span>
                      <button type="button" onClick={() => setFlavorNotes(n => n.filter(x => x !== note))} aria-label={`Remove ${note}`} className="opacity-70 hover:opacity-100"><X size={12} /></button>
                      <input type="hidden" name="flavor_notes" value={note} />
                    </div>
                  ))}
                </div>
                <div className="flex gap-2 bg-muted rounded-2xl p-2 border border-border">
                  <input type="text" list="lexicon-suggestions" value={currentNote} onChange={(e) => setCurrentNote(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), handleAddNote())} placeholder="Add sensory note..." className="flex-1 bg-transparent px-4 py-2 text-sm font-bold outline-none text-foreground" />
                  <datalist id="lexicon-suggestions">{LEXICON_NOTES.map(note => <option key={note} value={note} />)}</datalist>
                  <button type="button" onClick={handleAddNote} aria-label="Add flavour note" className="h-10 w-10 flex items-center justify-center rounded-xl bg-primary text-primary-foreground"><Plus size={20}/></button>
                </div>
              </div>
            </div>
          </section>

          {/* EXPANDABLE TECHNICAL SECTION */}
          <section className="space-y-6">
            <button type="button" onClick={() => setShowAdvanced(!showAdvanced)} className="flex items-center gap-2 text-[11px] font-black uppercase tracking-widest text-muted-foreground hover:text-foreground transition-colors"><Layers size={14} /> {showAdvanced ? 'Hide Technical Details' : 'Show Processing & Varietals'}</button>
            {showAdvanced && (
              <div className="p-6 bg-muted rounded-3xl space-y-8 animate-in fade-in zoom-in-95">
                {/* Multi-Select Processing */}
                <div className="space-y-4">
                  <label className="text-[11px] font-black uppercase tracking-[0.2em] text-muted-foreground flex items-center gap-2"><Beaker size={10} /> Processing Method(s)</label>
                  <div className="flex flex-wrap gap-2">
                    {processes.map(p => (
                      <div key={p} className="flex items-center gap-2 rounded-xl bg-card px-3 py-1.5 text-[11px] font-black uppercase tracking-widest border border-border shadow-sm">
                        <span>{p}</span>
                        <button type="button" onClick={() => setProcesses(n => n.filter(x => x !== p))} aria-label={`Remove ${p}`} className="opacity-70 hover:opacity-100"><X size={10}/></button>
                        <input type="hidden" name="process" value={p} />
                      </div>
                    ))}
                  </div>
                  <div className="flex gap-2 bg-card/50 rounded-xl p-1.5 border border-border shadow-inner">
                    <input type="text" list="process-list" value={currentProcessInput} onChange={e => setCurrentProcessInput(e.target.value)} onKeyDown={e => e.key === 'Enter' && (e.preventDefault(), handleAddProcess(currentProcessInput))} placeholder="Add method..." className="flex-1 bg-transparent px-3 py-1.5 text-xs font-bold outline-none text-foreground" />
                    <datalist id="process-list">{PROCESSES.map(p => <option key={p} value={p} />)}</datalist>
                    <button type="button" onClick={() => handleAddProcess(currentProcessInput)} aria-label="Add process" className="h-8 w-8 flex items-center justify-center rounded-lg bg-primary text-primary-foreground active:scale-95"><Plus size={16}/></button>
                  </div>
                </div>

                {/* Multi-Select Varietal(s) */}
                <div className="space-y-4">
                  <label className="text-[11px] font-black uppercase tracking-[0.2em] text-muted-foreground flex items-center gap-2"><Tag size={10} /> Varietal(s)</label>
                  <div className="flex flex-wrap gap-2">
                    {varieties.map(v => (
                      <div key={v} className="flex items-center gap-2 rounded-xl bg-card px-3 py-1.5 text-[11px] font-black uppercase tracking-widest border border-border shadow-sm">
                        <span>{v}</span>
                        <button type="button" onClick={() => setVarieties(n => n.filter(x => x !== v))} aria-label={`Remove ${v}`} className="opacity-70 hover:opacity-100"><X size={10}/></button>
                        <input type="hidden" name="variety" value={v} />
                      </div>
                    ))}
                  </div>
                  <div className="flex gap-2 bg-card/50 rounded-xl p-1.5 border border-border shadow-inner">
                    <input type="text" list="variety-list" value={currentVarietyInput} onChange={e => setCurrentVarietyInput(e.target.value)} onKeyDown={e => e.key === 'Enter' && (e.preventDefault(), handleAddVariety(currentVarietyInput))} placeholder="Add varietal..." className="flex-1 bg-transparent px-3 py-1.5 text-xs font-bold outline-none text-foreground" />
                    <datalist id="variety-list">{VARIETIES.map(v => <option key={v} value={v} />)}</datalist>
                    <button type="button" onClick={() => handleAddVariety(currentVarietyInput)} aria-label="Add variety" className="h-8 w-8 flex items-center justify-center rounded-lg bg-primary text-primary-foreground active:scale-95"><Plus size={16}/></button>
                  </div>
                </div>

                {/* Caffeine Content */}
                <div className="space-y-4 pt-4 border-t border-border/50">
                  <div className="flex justify-between items-center">
                    <label className="text-[11px] font-black uppercase tracking-[0.2em] text-muted-foreground flex items-center gap-2"><Zap size={10} /> Caffeine Content</label>
                    <span className="text-[11px] font-black uppercase tracking-widest text-foreground bg-card px-3 py-1 rounded-lg border border-border shadow-sm">{(CAFFEINE_LEVELS[Math.min(CAFFEINE_LEVELS.length - 1, Math.max(0, parseInt(caffeine) || 0))]).label}</span>
                  </div>
                  <input type="range" name="caffeine" min="0" max="4" step="1" value={caffeine} onChange={(e) => setCaffeine(e.target.value)} className="w-full h-2 bg-muted-foreground/10 rounded-lg appearance-none cursor-pointer accent-primary" />
                </div>
              </div>
            )}
          </section>

          {/* SECONDARY SECTION (Bottom) */}
          <section className="space-y-8 pt-4 border-t border-border">
            {/* Notes: the user's own words, plus details that have no field above */}
            <div className="space-y-3">
              <div className="space-y-1">
                <label htmlFor="log-notes" className="flex items-center gap-2 text-sm font-black uppercase tracking-[0.2em] italic text-foreground"><MessageSquare size={16} /> Your Notes</label>
                <p id="log-notes-help" className="text-xs text-muted-foreground">How it tasted, what you&apos;d change next time, and anything that doesn&apos;t fit above, like the producer, farm or altitude.</p>
              </div>
              {reviewCopiedNotes && (
                <div role="status" className="space-y-3 rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3">
                  <p className="flex gap-2 text-xs font-bold text-amber-900"><RotateCcw size={14} className="mt-px shrink-0 text-amber-800" /> Copied from your last log of this coffee. Keep the coffee details and update the rest for this bag.</p>
                  <div className="flex justify-end gap-2">
                    <button type="button" onClick={() => setReviewCopiedNotes(false)} className="rounded-xl bg-amber-900 px-3 py-1.5 text-[11px] font-black uppercase tracking-widest text-white active:scale-95">Looks good</button>
                    <button type="button" onClick={() => { setNotes(''); setReviewCopiedNotes(false); textareaRef.current?.focus() }} className="rounded-xl border border-amber-900/40 px-3 py-1.5 text-[11px] font-black uppercase tracking-widest text-amber-900 active:scale-95">Clear</button>
                  </div>
                </div>
              )}
              <textarea id="log-notes" name="notes" aria-describedby="log-notes-help" value={notes} onChange={(e) => setNotes(e.target.value)} ref={textareaRef} rows={3} placeholder="e.g. Juicy and sweet, a little sour at 1:16 — try finer next time. Producer: …" className={`w-full rounded-2xl border-2 bg-card px-4 py-3 text-base font-medium text-foreground outline-none placeholder:text-muted-foreground resize-none overflow-hidden min-h-[6rem] leading-relaxed shadow-sm transition-colors focus:border-primary ${reviewCopiedNotes ? 'border-amber-400' : 'border-border'}`} />
            </div>

            {/* Drink Date (formerly service date) */}
            <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
              <div className="flex shrink-0 items-center gap-2 whitespace-nowrap text-muted-foreground"><Calendar size={14} /><label htmlFor="logged_at" className="text-[11px] font-black uppercase tracking-[0.3em] italic">Drink Date</label></div>
              <input type="date" id="logged_at" name="logged_at" value={loggedAt} onChange={(e) => setLoggedAt(e.target.value)} className="w-44 shrink-0 text-sm font-bold tabular-nums text-foreground bg-muted px-4 py-2 rounded-xl border border-border outline-none cursor-pointer" />
            </div>
          </section>
        </div>

        {/* FOOTER: Rating and Buy Again */}
        <section className="bg-primary p-8 md:p-12 space-y-12 text-primary-foreground shrink-0">
          {/* Haven't tasted yet: log the bag now, score it later */}
          {/* `relative` keeps the hidden checkbox inside the switch. Without it the
              checkbox sat far down the card, and focusing it on a phone scrolled
              the whole card out of view (a blank card). */}
          <label className="relative flex items-center justify-between gap-4 cursor-pointer">
            <span className="space-y-0.5">
              <span className="block text-[11px] font-black uppercase tracking-[0.3em] italic">Haven&apos;t tasted yet</span>
              <span className="block text-[11px]">Log the bag now and add your score after you brew it.</span>
            </span>
            <input type="checkbox" className="sr-only peer" checked={untasted} onChange={e => setUntasted(e.target.checked)} aria-label="Haven't tasted yet" />
            <span aria-hidden className="relative h-7 w-12 shrink-0 rounded-full peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 bg-primary-foreground/20 transition-colors peer-checked:bg-primary-foreground after:absolute after:top-1 after:left-1 after:h-5 after:w-5 after:rounded-full after:bg-primary after:transition-transform peer-checked:after:translate-x-5" />
          </label>
          {untasted && <input type="hidden" name="untasted" value="true" />}
          {state?.error && <p role="alert" className="text-[11px] font-black uppercase tracking-wider text-primary-foreground bg-destructive/80 rounded-xl px-4 py-3">{state.error}</p>}

          {!untasted && (
          <div className="space-y-10">
            <div className="flex flex-wrap justify-between items-center gap-4">
              <label className="text-[11px] font-black uppercase tracking-[0.3em] italic flex items-center gap-2"><Heart size={14} className="fill-current" /> Buy Again?</label>
              <div className="flex gap-2 p-1 bg-primary-foreground/10 rounded-2xl">
                {['No', 'Maybe', 'Yes'].map((opt) => (
                  <label key={opt} className="relative cursor-pointer">
                    <input type="radio" name="buy_again" value={opt} onChange={() => setBuyAgain(opt)} checked={buyAgain === opt} className="peer sr-only" />
                    <div className="px-4 sm:px-6 py-3 rounded-xl text-[11px] font-black uppercase tracking-widest transition peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-checked:bg-primary-foreground peer-checked:text-primary">{opt}</div>
                  </label>
                ))}
              </div>
            </div>
            <div className="space-y-6">
              <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
                <label className="text-[11px] font-black uppercase tracking-[0.3em] italic text-left">Personal Score</label>
                <input
                  type="number"
                  aria-label="Personal score, 1 to 10"
                  inputMode="decimal"
                  min="1"
                  max="10"
                  step="0.5"
                  value={ratingText}
                  onChange={(e) => setRatingText(e.target.value)}
                  onBlur={() => {
                    const parsed = parseFloat(ratingText)
                    // Round to the nearest 0.5 to match the slider's granularity —
                    // display logic elsewhere (archive tiles, etc.) assumes ratings
                    // only ever land on a whole number or a half-point.
                    const rounded = isNaN(parsed) ? rating : Math.round(parsed * 2) / 2
                    const clamped = Math.min(10, Math.max(1, rounded))
                    setRating(clamped)
                    setRatingText(String(clamped))
                  }}
                  className="w-full sm:w-32 shrink-0 bg-transparent text-5xl sm:text-6xl font-black italic tracking-tighter text-primary-foreground text-right outline-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                />
              </div>
              <input
                name="rating"
                type="range"
                aria-label="Personal score slider"
                min="1"
                max="10"
                step="0.5"
                value={rating}
                onChange={(e) => {
                  const val = parseFloat(e.target.value)
                  setRating(val)
                  setRatingText(String(val))
                }}
                className="w-full h-3 rounded-lg bg-primary-foreground/20 appearance-none accent-primary-foreground cursor-pointer
                  [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:h-9 [&::-webkit-slider-thumb]:w-9 [&::-webkit-slider-thumb]:rounded-full
                  [&::-webkit-slider-thumb]:bg-primary-foreground [&::-webkit-slider-thumb]:border-4 [&::-webkit-slider-thumb]:border-primary
                  [&::-webkit-slider-thumb]:shadow-lg [&::-webkit-slider-thumb]:cursor-pointer
                  [&::-moz-range-thumb]:h-9 [&::-moz-range-thumb]:w-9 [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border-4
                  [&::-moz-range-thumb]:bg-primary-foreground [&::-moz-range-thumb]:border-primary [&::-moz-range-thumb]:shadow-lg [&::-moz-range-thumb]:cursor-pointer"
              />
            </div>
          </div>
          )}

          <div className="flex gap-4">
            {initialData && (
              <button type="button" aria-label="Delete entry" onClick={async () => { if (confirm("Delete this coffee? This can't be undone.")) { await deleteCoffeeLog(initialData.id); onClose(); } }} className="flex h-16 w-16 shrink-0 items-center justify-center rounded-[2rem] bg-primary-foreground/10 text-primary-foreground hover:bg-destructive hover:text-destructive-foreground active:scale-95 transition"><Trash2 size={24} /></button>
            )}
            <button disabled={isPending} className="flex-1 rounded-[2.25rem] bg-primary-foreground py-6 text-xs font-black uppercase tracking-[0.3em] text-primary active:scale-[0.98] disabled:opacity-50 transition shadow-xl">
              {isPending ? 'Saving...' : initialData ? 'Update Entry' : 'Save Entry'}
            </button>
          </div>
        </section>
        <div className="h-10 bg-primary shrink-0" />
      </form>
    </div>
  )
}