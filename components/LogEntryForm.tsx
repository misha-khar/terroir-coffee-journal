'use client'

import { useState, useActionState, useEffect } from 'react'
import { upsertCoffeeLog, deleteCoffeeLog } from '@/app/actions'
import { COUNTRIES, VARIETIES, PROCESSES, LEXICON_NOTES } from '@/lib/coffee-data'
import { X, ChevronDown, ChevronUp, Microscope, Plus, Tag, Globe, Trash2 } from 'lucide-react'

export default function LogEntryForm({ initialData, onClose }: { initialData?: any, onClose: () => void }) {
  const boundAction = upsertCoffeeLog.bind(null, initialData?.id || null)
  const [state, formAction, isPending] = useActionState(boundAction, null)
  
  const [rating, setRating] = useState(initialData?.rating || 7)
  const [showAdvanced, setShowAdvanced] = useState(!!initialData?.metadata?.variety)
  const [customNotes, setCustomNotes] = useState<string[]>(
    initialData?.flavor_notes?.filter((n: string) => !LEXICON_NOTES.includes(n)) || []
  )
  const [currentCustom, setCurrentCustom] = useState('')

  useEffect(() => {
    if (state?.success && initialData) onClose()
  }, [state, initialData, onClose])

  const addCustomNote = () => {
    if (currentCustom.trim() && !customNotes.includes(currentCustom.trim())) {
      setCustomNotes([...customNotes, currentCustom.trim()])
      setCurrentCustom('')
    }
  }

  return (
    <div className="relative w-full max-w-xl rounded-[3rem] bg-white p-10 shadow-2xl border border-zinc-200 max-h-[85vh] overflow-y-auto no-scrollbar">
      <form action={formAction} className="space-y-10">
        <header className="flex justify-between items-start">
          <div>
            <h2 className="text-4xl font-black text-zinc-900 italic tracking-tighter uppercase">
              {initialData ? 'Edit Record' : 'Registry'}
            </h2>
            <p className="text-zinc-400 font-bold text-sm tracking-tight">Terroir Data Protocol v1.0</p>
          </div>
          <button type="button" onClick={onClose} className="text-zinc-200 hover:text-zinc-900 transition-colors"><X size={32} /></button>
        </header>

        {/* Core Identity */}
        <div className="space-y-6">
          <div className="flex rounded-3xl bg-zinc-50 p-2 border border-zinc-100">
            {['cafe', 'bag'].map((type) => (
              <label key={type} className="flex-1 cursor-pointer">
                <input type="radio" name="entry_type" value={type} defaultChecked={initialData?.entry_type === type || (type === 'cafe' && !initialData)} className="peer hidden" />
                <div className="flex items-center justify-center gap-2 rounded-2xl py-3 text-[10px] font-black uppercase tracking-[0.2em] transition-all peer-checked:bg-white peer-checked:text-zinc-900 peer-checked:shadow-sm text-zinc-300">
                  {type}
                </div>
              </label>
            ))}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-2">
              <label className="text-[10px] font-black uppercase tracking-widest text-zinc-300 ml-2">Roaster</label>
              <input name="roaster_name" defaultValue={initialData?.roaster_name} placeholder="e.g. SEY" className="w-full rounded-[1.5rem] border border-zinc-100 bg-zinc-50 px-6 py-4 text-sm font-bold focus:ring-2 focus:ring-zinc-900 outline-none transition-all" required />
            </div>
            <div className="space-y-2">
              <label className="text-[10px] font-black uppercase tracking-widest text-zinc-300 ml-2">Origin</label>
              <input list="countries" name="origin_country" defaultValue={initialData?.origin_country} placeholder="Select Origin" className="w-full rounded-[1.5rem] border border-zinc-100 bg-zinc-50 px-6 py-4 text-sm font-bold focus:ring-2 focus:ring-zinc-900 outline-none transition-all" required />
              <datalist id="countries">{COUNTRIES.map(c => <option key={c} value={c} />)}</datalist>
            </div>
          </div>
        </div>

        {/* Sensory Module */}
        <div className="bg-zinc-900 p-10 rounded-[3rem] space-y-10 text-white shadow-2xl shadow-zinc-200">
          <div className="space-y-6">
            <div className="flex justify-between items-end">
              <label className="text-[10px] font-black uppercase tracking-[0.3em] text-zinc-500">Score</label>
              <span className="text-5xl font-black italic tracking-tighter">{rating}.0</span>
            </div>
            <input name="rating" type="range" min="1" max="10" step="1" value={rating} onChange={(e) => setRating(parseFloat(e.target.value))} className="w-full h-1.5 rounded-lg bg-zinc-800 appearance-none accent-white cursor-pointer" />
          </div>

          <div className="space-y-6">
            <label className="text-[10px] font-black uppercase tracking-[0.3em] text-zinc-500 flex items-center gap-2"><Tag size={14}/> Flavor Lexicon</label>
            <div className="flex flex-wrap gap-2.5">
              {LEXICON_NOTES.map((note) => (
                <label key={note} className="cursor-pointer">
                  <input type="checkbox" name="flavor_notes" value={note} defaultChecked={initialData?.flavor_notes?.includes(note)} className="peer hidden" />
                  <div className="rounded-full border border-zinc-800 bg-transparent px-5 py-2 text-[10px] font-black uppercase tracking-widest text-zinc-500 peer-checked:bg-white peer-checked:text-zinc-900 peer-checked:border-white transition-all hover:border-zinc-400">
                    {note}
                  </div>
                </label>
              ))}
              {customNotes.map(note => (
                <label key={note} className="cursor-pointer">
                  <input type="checkbox" name="flavor_notes" value={note} defaultChecked className="peer hidden" />
                  <div className="rounded-full bg-white text-zinc-900 px-5 py-2 text-[10px] font-black uppercase tracking-widest">{note}</div>
                </label>
              ))}
            </div>
            <div className="flex gap-4 border-b border-zinc-800 pb-2">
              <input type="text" value={currentCustom} onChange={(e) => setCurrentCustom(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), addCustomNote())} placeholder="Manual entry..." className="flex-1 bg-transparent text-sm font-bold outline-none text-white placeholder:text-zinc-700" />
              <button type="button" onClick={addCustomNote} className="text-white opacity-40 hover:opacity-100"><Plus size={20}/></button>
            </div>
          </div>
        </div>

        {/* Agricultural Context */}
        <div className="border-t border-zinc-100 pt-8">
          <button type="button" onClick={() => setShowAdvanced(!showAdvanced)} className={`flex w-full justify-between items-center rounded-2xl px-6 py-4 transition-all ${showAdvanced ? 'bg-zinc-900 text-white' : 'bg-zinc-50 text-zinc-400'}`}>
            <span className="flex items-center gap-3 text-[10px] font-black uppercase tracking-[0.2em]"><Microscope size={18} /> Contextual Data</span>
            {showAdvanced ? <ChevronUp size={20}/> : <ChevronDown size={20}/>}
          </button>
          
          {showAdvanced && (
            <div className="mt-10 grid grid-cols-1 md:grid-cols-2 gap-x-12 gap-y-10 px-4 animate-in fade-in slide-in-from-top-4">
              <div className="space-y-2">
                <label className="text-[10px] font-black uppercase tracking-widest text-zinc-300">Variety</label>
                <input list="varieties" name="variety" defaultValue={initialData?.metadata?.variety} placeholder="Search Botanticals..." className="w-full border-b border-zinc-100 py-3 text-sm font-black outline-none focus:border-zinc-900 bg-transparent" />
                <datalist id="varieties">{VARIETIES.map(v => <option key={v} value={v} />)}</datalist>
              </div>
              <div className="space-y-2">
                <label className="text-[10px] font-black uppercase tracking-widest text-zinc-300">Process</label>
                <input list="processes" name="process" defaultValue={initialData?.metadata?.process} placeholder="Search Fermentation..." className="w-full border-b border-zinc-100 py-3 text-sm font-black outline-none focus:border-zinc-900 bg-transparent" />
                <datalist id="processes">{PROCESSES.map(p => <option key={p} value={p} />)}</datalist>
              </div>
              <div className="space-y-2">
                <label className="text-[10px] font-black uppercase tracking-widest text-zinc-300">Elevation (MASL)</label>
                <input type="number" name="elevation" defaultValue={initialData?.metadata?.elevation} placeholder="e.g. 2100" className="w-full border-b border-zinc-100 py-3 text-sm font-black outline-none focus:border-zinc-900" />
              </div>
              <div className="space-y-2">
                <label className="text-[10px] font-black uppercase tracking-widest text-zinc-300">Price (USD)</label>
                <input type="number" step="0.01" name="price" defaultValue={initialData?.metadata?.price} placeholder="0.00" className="w-full border-b border-zinc-100 py-3 text-sm font-black outline-none focus:border-zinc-900" />
              </div>
            </div>
          )}
        </div>

        {/* Qualitative Journal */}
        <div className="space-y-4">
          <label className="text-[10px] font-black uppercase tracking-widest text-zinc-300 ml-4">Tasting Notes</label>
          <textarea name="notes" defaultValue={initialData?.notes} rows={4} placeholder="Record sensory observations..." className="w-full rounded-[2.5rem] border border-zinc-100 bg-zinc-50 p-8 text-sm font-bold text-zinc-800 outline-none focus:ring-2 focus:ring-zinc-900 transition-all" />
        </div>

        <div className="flex gap-4">
          {initialData && (
            <button type="button" onClick={async () => { if(confirm('Purge record?')) { await deleteCoffeeLog(initialData.id); onClose(); } }} className="flex items-center justify-center rounded-[2rem] bg-red-50 px-8 text-red-600 hover:bg-red-100 transition-colors"><Trash2 size={24} /></button>
          )}
          <button disabled={isPending} className="flex-1 rounded-[2rem] bg-zinc-900 py-6 text-xs font-black uppercase tracking-[0.3em] text-white hover:bg-zinc-800 disabled:opacity-50 transition-all shadow-2xl">
            {isPending ? 'Syncing...' : initialData ? 'Update Discovery' : 'Commit Discovery'}
          </button>
        </div>
      </form>
    </div>
  )
}