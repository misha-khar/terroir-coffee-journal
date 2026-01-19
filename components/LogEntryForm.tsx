'use client'

import { useState, useActionState, useEffect, useRef } from 'react'
import { upsertCoffeeLog, deleteCoffeeLog } from '@/app/actions' //
import { BREW_METHODS, VARIETIES, PROCESSES, LEXICON_NOTES, SPECIALTY_REGIONS } from '@/lib/coffee-data' //
import countries from 'world-countries'
import {
  X, Plus, Tag, PencilLine, Trash2, Zap, Heart,
  MessageSquare, Calendar, Bookmark, Layers, Mountain, Beaker
} from 'lucide-react'

const COMBINED_ORIGINS = Array.from(
  new Set([...countries.map(c => c.name.common), ...SPECIALTY_REGIONS])
).sort((a, b) => a.localeCompare(b))

interface LogEntryFormProps {
  initialData?: any
  roasterList: string[]
  cafeList: string[]
  experienceLevel: string //
  onClose: () => void
}

const CAFFEINE_LEVELS = [
  { label: 'Decaf', value: '0' },
  { label: '25% Caf', value: '1' },
  { label: 'Half Caf', value: '2' },
  { label: '75% Caf', value: '3' },
  { label: 'Full Caf', value: '4' }
]

export default function LogEntryForm({
  initialData,
  roasterList,
  cafeList,
  experienceLevel,
  onClose
}: LogEntryFormProps) {
  const boundAction = upsertCoffeeLog.bind(null, initialData?.id || null) //
  const [state, formAction, isPending] = useActionState(boundAction, null)
  const [caffeine, setCaffeine] = useState(initialData?.metadata?.caffeine || '4') // Default to Full Caf

  const [entryType, setEntryType] = useState(initialData?.entry_type || 'Cafe')
  const [rating, setRating] = useState(initialData?.rating || 7)
  const [flavorNotes, setFlavorNotes] = useState<string[]>(initialData?.flavor_notes || [])
  const [currentNote, setCurrentNote] = useState('')

  // Auto-expand technical section for Home Pro or Barista users
  const isPowerUser = experienceLevel === 'Home Pro' || experienceLevel === 'Barista'
  const [showAdvanced, setShowAdvanced] = useState(isPowerUser || !!initialData?.metadata?.variety)

  const today = new Date().toISOString().split('T')[0]
  const [loggedAt, setLoggedAt] = useState(initialData?.logged_at || today)

  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const handleTextareaChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    if (e.target) {
      e.target.style.height = 'auto'
      e.target.style.height = `${e.target.scrollHeight}px`
    }
  }

  useEffect(() => {
    if (state?.success && !initialData) onClose()
  }, [state, initialData, onClose])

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

      {/* Editorial Header */}
      <header className="flex justify-between items-center p-6 md:p-8 border-b border-zinc-50 bg-white shrink-0 z-20">
        <h2 className="text-xl md:text-2xl font-black text-zinc-900 italic tracking-tighter uppercase flex items-center gap-3">
          {initialData ? <PencilLine size={24} /> : <Zap size={24} />}
          {initialData ? 'Update Record' : 'Log Coffee'}
        </h2>
        <button
          type="button"
          onClick={onClose}
          className="h-12 w-12 flex items-center justify-center rounded-full bg-zinc-50 text-zinc-300 active:bg-zinc-100 active:text-zinc-900 transition-all"
        >
          <X size={24} />
        </button>
      </header>

      <form action={formAction} className="flex-1 overflow-y-auto no-scrollbar scroll-smooth flex flex-col">
        <div className="p-6 md:p-8 space-y-12 flex-1">

          <section className="space-y-8">
            {/* Entry Type Toggle */}
            <div className="flex gap-2 p-1 bg-zinc-100 rounded-2xl w-fit">
              {['Cafe', 'At Home'].map((type) => (
                <label key={type} className="cursor-pointer">
                  <input type="radio" name="entry_type" value={type} onChange={() => setEntryType(type)} checked={entryType === type} className="peer hidden" />
                  <div className="px-5 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all peer-checked:bg-white peer-checked:text-zinc-900 text-zinc-400">
                    {type}
                  </div>
                </label>
              ))}
            </div>

            {/* Core Identity Fields */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-8">
              <div className="md:col-span-2 space-y-1.5 border-b border-zinc-900/5 pb-4">
                <label className="text-[9px] font-black uppercase tracking-[0.2em] text-zinc-300 flex items-center gap-2">
                  <Bookmark size={10} /> Coffee Name
                </label>
                <input
                  name="coffee_name"
                  defaultValue={initialData?.coffee_name}
                  placeholder="e.g. Ethiopia Guji, Summer Blend..."
                  className="w-full text-2xl font-black italic uppercase tracking-tighter outline-none bg-transparent placeholder:text-zinc-100 focus:text-zinc-900 transition-all"
                />
              </div>

              {entryType === 'Cafe' && (
                <div className="space-y-1.5 animate-in fade-in slide-in-from-left-2">
                  <label className="text-[9px] font-black uppercase tracking-[0.2em] text-zinc-300">Cafe</label>
                  <input name="cafe_name" defaultValue={initialData?.cafe_name} list="cafe-history" placeholder="Location..." className="w-full text-lg font-bold outline-none border-b border-zinc-100 focus:border-zinc-900 pb-2 bg-transparent" />
                  <datalist id="cafe-history">{cafeList.map(name => <option key={name} value={name} />)}</datalist>
                </div>
              )}

              <div className="space-y-1.5">
                <label className="text-[9px] font-black uppercase tracking-[0.2em] text-zinc-300">Roaster</label>
                <input name="roaster_name" defaultValue={initialData?.roaster_name} list="roaster-history" placeholder="Roaster..." className="w-full text-lg font-bold outline-none border-b border-zinc-100 focus:border-zinc-900 pb-2 bg-transparent" required />
                <datalist id="roaster-history">{roasterList.map(name => <option key={name} value={name} />)}</datalist>
              </div>

              <div className="space-y-1.5">
                <label className="text-[9px] font-black uppercase tracking-[0.2em] text-zinc-300">Origin</label>
                <input name="origin_country" defaultValue={initialData?.origin_country} list="origin-list" placeholder="Select Region" className="w-full text-lg font-bold outline-none border-b border-zinc-100 focus:border-zinc-900 pb-2 bg-transparent" required />
                <datalist id="origin-list">{COMBINED_ORIGINS.map(origin => <option key={origin} value={origin} />)}</datalist>
              </div>

              <div className="space-y-1.5">
                <label className="text-[9px] font-black uppercase tracking-[0.2em] text-zinc-300 flex items-center gap-2">
                  <Beaker size={10} /> Processing
                </label>
                <input name="process" defaultValue={initialData?.metadata?.process} list="process-list" placeholder="Method..." className="w-full text-lg font-bold outline-none border-b border-zinc-100 focus:border-zinc-900 pb-2 bg-transparent" />
                <datalist id="process-list">{PROCESSES.map(p => <option key={p} value={p} />)}</datalist>
              </div>

              <div className="space-y-1.5">
                <label className="text-[9px] font-black uppercase tracking-[0.2em] text-zinc-300">Brew Method</label>
                <input name="brewing_type" defaultValue={initialData?.brewing_type} list="brewing-list" placeholder="Method..." className="w-full text-lg font-bold outline-none border-b border-zinc-100 focus:border-zinc-900 pb-2 bg-transparent" />
                <datalist id="brewing-list">{BREW_METHODS.map(p => <option key={p} value={p} />)}</datalist>
              </div>
            </div>
          </section>

          {/* Technical Specs: Expandable Section */}
          <section className="space-y-6">
            <button
              type="button"
              onClick={() => setShowAdvanced(!showAdvanced)}
              className="flex items-center gap-2 text-[10px] font-black uppercase tracking-widest text-zinc-400 hover:text-zinc-900 transition-colors"
            >
              <Layers size={14} />
              {showAdvanced ? 'Hide Additional Info' : 'Show Additional Info'}
            </button>

            {showAdvanced && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-8 p-6 bg-zinc-50 rounded-3xl animate-in fade-in zoom-in-95 duration-300">


                <div className="space-y-1.5">
                  <label className="text-[9px] font-black uppercase tracking-[0.2em] text-zinc-300 flex items-center gap-2">
                    <Tag size={10} /> Botanical Variety
                  </label>
                  <input name="variety" defaultValue={initialData?.metadata?.variety} list="variety-list" placeholder="Typica, Geisha..." className="w-full text-lg font-bold outline-none border-b border-zinc-100 focus:border-zinc-900 pb-2 bg-transparent" />
                  <datalist id="variety-list">{VARIETIES.map(v => <option key={v} value={v} />)}</datalist>
                </div>



                <div className="space-y-1.5">
                  <label className="text-[9px] font-black uppercase tracking-[0.2em] text-zinc-300 flex items-center gap-2">
                    <Mountain size={10} /> Elevation (MASL)
                  </label>
                  <input name="elevation" type="number" defaultValue={initialData?.metadata?.elevation} placeholder="e.g. 1800" className="w-full text-lg font-bold outline-none border-b border-zinc-100 focus:border-zinc-900 pb-2 bg-transparent" />
                </div>

                <div className="md:col-span-2 space-y-4 pt-4 border-t border-zinc-200/50">
                  <div className="flex justify-between items-center">
                    <label className="text-[9px] font-black uppercase tracking-[0.2em] text-zinc-300 flex items-center gap-2">
                      <Zap size={10} /> Caffeine Content
                    </label>
                    <span className="text-[10px] font-black uppercase tracking-widest text-zinc-900 bg-white px-3 py-1 rounded-lg border border-zinc-100 shadow-sm">
                      {CAFFEINE_LEVELS[parseInt(caffeine)].label}
                    </span>
                  </div>
                  <input
                    type="range"
                    name="caffeine"
                    min="0"
                    max="4"
                    step="1"
                    value={caffeine}
                    onChange={(e) => setCaffeine(e.target.value)}
                    className="w-full h-2 bg-zinc-200 rounded-lg appearance-none cursor-pointer accent-zinc-900"
                  />
                  <div className="flex justify-between px-1">
                    {CAFFEINE_LEVELS.map((lvl, i) => (
                      <div key={lvl.label} className={`h-1 w-1 rounded-full ${i <= parseInt(caffeine) ? 'bg-zinc-900' : 'bg-zinc-200'}`} />
                    ))}
                  </div>
                </div>


              </div>
            )}
          </section>

          {/* Sensory Palette */}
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
              <input type="text" list="lexicon-suggestions" value={currentNote} onChange={(e) => setCurrentNote(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && handleAddNote(e)} placeholder="Add nuance..." className="flex-1 bg-transparent px-4 py-2 text-sm font-bold outline-none placeholder:text-zinc-200" />
              <datalist id="lexicon-suggestions">{LEXICON_NOTES.map(note => <option key={note} value={note} />)}</datalist>
              <button type="button" onClick={handleAddNote} className="h-10 w-10 flex items-center justify-center rounded-xl bg-zinc-900 text-white active:scale-95"><Plus size={20} /></button>
            </div>
          </section>

          {/* Journal Section */}
          <section className="space-y-4 pt-4">
            <div className="flex items-center gap-3 text-zinc-300">
              <MessageSquare size={14} />
              <label className="text-[10px] font-black uppercase tracking-[0.3em] italic">Additional Thoughts</label>
            </div>
            <textarea
              name="notes"
              ref={textareaRef}
              defaultValue={initialData?.notes}
              onChange={handleTextareaChange}
              rows={1}
              placeholder="Sensory info..."
              className="w-full text-base font-bold text-zinc-800 outline-none bg-transparent placeholder:text-zinc-100 resize-none overflow-hidden min-h-[40px] leading-relaxed"
            />
          </section>

          {/* Discovery Date */}
          <section className="flex items-center justify-between border-t border-zinc-50 pt-8">
            <div className="flex items-center gap-2 text-zinc-300">
              <Calendar size={14} />
              <label className="text-[10px] font-black uppercase tracking-[0.3em] italic">Discovery Date</label>
            </div>
            <input
              type="date"
              name="logged_at"
              value={loggedAt}
              onChange={(e) => setLoggedAt(e.target.value)}
              className="text-[10px] font-black uppercase tracking-widest text-zinc-900 bg-zinc-50 px-4 py-2 rounded-xl border border-zinc-100 outline-none cursor-pointer"
            />
          </section>
        </div>

        {/* Verdict & Action Footer */}
        <section className="bg-zinc-900 p-8 md:p-12 space-y-12 text-white shrink-0">
          <div className="space-y-10">
            <div className="flex justify-between items-center">
              <label className="text-[10px] font-black uppercase tracking-[0.3em] text-zinc-500 italic flex items-center gap-2">
                <Heart size={14} className="text-red-500" /> Buy Again?
              </label>
              <div className="flex gap-2 p-1 bg-white/5 rounded-2xl">
                {['No', 'Maybe', 'Yes'].map((opt) => (
                  <label key={opt} className="cursor-pointer">
                    <input type="radio" name="buy_again" value={opt} defaultChecked={initialData?.buy_again === opt} className="peer hidden" />
                    <div className="px-6 py-3 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all peer-checked:bg-white peer-checked:text-zinc-900 text-zinc-500">
                      {opt}
                    </div>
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
              <button
                type="button"
                onClick={async () => { if (confirm('Purge?')) { await deleteCoffeeLog(initialData.id); onClose(); } }}
                className="flex h-16 w-16 shrink-0 items-center justify-center rounded-[2rem] bg-zinc-800 text-red-500 active:scale-95 transition-all"
              >
                <Trash2 size={24} />
              </button>
            )}
            <button
              disabled={isPending}
              className="flex-1 rounded-[2.25rem] bg-white py-6 text-xs font-black uppercase tracking-[0.3em] text-zinc-900 active:bg-zinc-100 disabled:opacity-50 transition-all shadow-xl active:scale-[0.98]"
            >
              {isPending ? 'Syncing...' : initialData ? 'Update Archive' : 'Commit to Vault'}
            </button>
          </div>
        </section>

        <div className="h-10 bg-zinc-900 shrink-0" />
      </form>
    </div>
  )
}