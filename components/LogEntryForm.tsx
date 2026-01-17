'use client'

import { useState, useActionState, useEffect } from 'react'
import { upsertCoffeeLog, deleteCoffeeLog } from '@/app/actions'
import { COUNTRIES, VARIETIES, PROCESSES, LEXICON_NOTES } from '@/lib/coffee-data'
import { X, ChevronDown, ChevronUp, Microscope, Plus, Tag, Globe, Trash2, PencilLine, Layers } from 'lucide-react'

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
    <div className="relative w-full max-w-xl rounded-[3.5rem] bg-white shadow-2xl border border-zinc-200 max-h-[90vh] overflow-hidden flex flex-col font-sans">
      {/* Header */}
      <header className="flex justify-between items-center p-8 border-b border-zinc-50 bg-white z-10">
        <h2 className="text-2xl font-black text-zinc-900 italic tracking-tighter uppercase flex items-center gap-3">
          {initialData ? <PencilLine size={24} /> : <Plus size={24} />}
          {initialData ? 'Edit Record' : 'Log Discovery'}
        </h2>
        <button type="button" onClick={onClose} className="h-10 w-10 flex items-center justify-center rounded-full bg-zinc-50 text-zinc-300 hover:text-zinc-900 transition-all">
          <X size={20} />
        </button>
      </header>

      <form action={formAction} className="flex-1 overflow-y-auto no-scrollbar p-8 space-y-12">
        
        {/* IDENTITY BLOCK */}
        <section className="space-y-6">
          <div className="flex gap-2 p-1 bg-zinc-100 rounded-2xl w-fit">
            {['cafe', 'bag'].map((type) => (
              <label key={type} className="cursor-pointer">
                <input type="radio" name="entry_type" value={type} defaultChecked={initialData?.entry_type === type || (type === 'cafe' && !initialData)} className="peer hidden" />
                <div className="px-6 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all peer-checked:bg-white peer-checked:text-zinc-900 peer-checked:shadow-sm text-zinc-400">
                  {type}
                </div>
              </label>
            ))}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            <div className="space-y-2">
              <label className="text-[10px] font-black uppercase tracking-[0.2em] text-zinc-300">Roaster</label>
              <input name="roaster_name" defaultValue={initialData?.roaster_name} placeholder="Roaster Name" className="w-full text-xl font-bold outline-none bg-transparent border-b border-zinc-100 focus:border-zinc-900 pb-2 transition-all" required />
            </div>
            <div className="space-y-2">
              <label className="text-[10px] font-black uppercase tracking-[0.2em] text-zinc-300">Origin</label>
              <input list="countries" name="origin_country" defaultValue={initialData?.origin_country} placeholder="Select Country" className="w-full text-xl font-bold outline-none bg-transparent border-b border-zinc-100 focus:border-zinc-900 pb-2 transition-all" required />
              <datalist id="countries">{COUNTRIES.map(c => <option key={c} value={c} />)}</datalist>
            </div>
          </div>
        </section>

        {/* SENSORY VAULT */}
        <section className="bg-zinc-50 rounded-[3rem] p-10 space-y-10 border border-zinc-100/50">
          <div className="space-y-6">
            <div className="flex justify-between items-end">
              <label className="text-[10px] font-black uppercase tracking-[0.3em] text-zinc-400">Score</label>
              <div className="flex items-baseline gap-1">
                <span className="text-6xl font-black italic tracking-tighter text-zinc-900">{rating}</span>
                <span className="text-xl font-bold text-zinc-300">.0</span>
              </div>
            </div>
            <input name="rating" type="range" min="1" max="10" step="1" value={rating} onChange={(e) => setRating(parseFloat(e.target.value))} className="w-full h-2 rounded-lg bg-zinc-200 appearance-none accent-zinc-900 cursor-pointer" />
          </div>

          <div className="space-y-6">
            <label className="text-[10px] font-black uppercase tracking-[0.3em] text-zinc-400 flex items-center gap-2"><Tag size={14} className="text-zinc-300" /> Sensory Profile</label>
            <div className="flex flex-wrap gap-2.5">
              {LEXICON_NOTES.map((note) => (
                <label key={note} className="cursor-pointer">
                  <input type="checkbox" name="flavor_notes" value={note} defaultChecked={initialData?.flavor_notes?.includes(note)} className="peer hidden" />
                  <div className="rounded-xl border border-zinc-200 bg-white px-5 py-2 text-[10px] font-extrabold uppercase tracking-widest text-zinc-500 peer-checked:bg-zinc-900 peer-checked:text-white peer-checked:border-zinc-900 transition-all hover:bg-zinc-100">
                    {note}
                  </div>
                </label>
              ))}
              {customNotes.map(note => (
                <label key={note} className="cursor-pointer">
                  <input type="checkbox" name="flavor_notes" value={note} defaultChecked className="peer hidden" />
                  <div className="rounded-xl bg-zinc-900 text-white px-5 py-2 text-[10px] font-extrabold uppercase tracking-widest">{note}</div>
                </label>
              ))}
            </div>
            <div className="flex gap-4 bg-white rounded-2xl p-4 border border-zinc-200 shadow-inner">
              <input type="text" value={currentCustom} onChange={(e) => setCurrentCustom(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), addCustomNote())} placeholder="Add Custom Descriptor..." className="flex-1 bg-transparent text-sm font-bold outline-none placeholder:text-zinc-200" />
              <button type="button" onClick={addCustomNote} className="h-8 w-8 flex items-center justify-center rounded-lg bg-zinc-900 text-white transition-transform active:scale-90"><Plus size={18}/></button>
            </div>
          </div>
        </section>

        {/* TECHNICALS BLOCK */}
        <section className="space-y-8">
          <div className="border-t border-zinc-100 pt-8">
            <button type="button" onClick={() => setShowAdvanced(!showAdvanced)} className="flex items-center gap-2 text-[10px] font-black uppercase tracking-[0.25em] text-zinc-400 hover:text-zinc-900 transition-colors">
              <Layers size={14} /> 
              {showAdvanced ? 'Hide Technical Context' : 'Reveal Technical Context'}
            </button>
            
            {showAdvanced && (
              <div className="mt-10 grid grid-cols-1 md:grid-cols-2 gap-x-12 gap-y-10 px-2 animate-in fade-in slide-in-from-top-4 duration-500">
                <div className="space-y-1.5">
                  <label className="text-[10px] font-black uppercase tracking-widest text-zinc-300">Variety</label>
                  <input list="varieties" name="variety" defaultValue={initialData?.metadata?.variety} className="w-full border-b border-zinc-100 py-2 text-sm font-bold outline-none focus:border-zinc-900 bg-transparent" placeholder="Search Botanicals..." />
                  <datalist id="varieties">{VARIETIES.map(v => <option key={v} value={v} />)}</datalist>
                </div>
                <div className="space-y-1.5">
                  <label className="text-[10px] font-black uppercase tracking-widest text-zinc-300">Process</label>
                  <input list="processes" name="process" defaultValue={initialData?.metadata?.process} className="w-full border-b border-zinc-100 py-2 text-sm font-bold outline-none focus:border-zinc-900 bg-transparent" placeholder="Search Processing..." />
                  <datalist id="processes">{PROCESSES.map(p => <option key={p} value={p} />)}</datalist>
                </div>
                <div className="space-y-1.5">
                  <label className="text-[10px] font-black uppercase tracking-widest text-zinc-300">Elevation (MASL)</label>
                  <input type="number" name="elevation" defaultValue={initialData?.metadata?.elevation} className="w-full border-b border-zinc-100 py-2 text-sm font-bold outline-none focus:border-zinc-900" placeholder="e.g. 2100" />
                </div>
                <div className="space-y-1.5">
                  <label className="text-[10px] font-black uppercase tracking-widest text-zinc-300">Price (USD)</label>
                  <input type="number" step="0.01" name="price" defaultValue={initialData?.metadata?.price} className="w-full border-b border-zinc-100 py-2 text-sm font-bold outline-none focus:border-zinc-900" placeholder="0.00" />
                </div>
              </div>
            )}
          </div>

          <div className="space-y-4">
            <label className="text-[10px] font-black uppercase tracking-widest text-zinc-400 ml-4">Journal Entry</label>
            <textarea name="notes" defaultValue={initialData?.notes} rows={4} placeholder="Describe sensory nuances or brewing parameters..." className="w-full rounded-[2.5rem] border border-zinc-100 bg-zinc-50 p-8 text-sm font-bold text-zinc-800 outline-none focus:ring-2 focus:ring-zinc-900 transition-all shadow-inner" />
          </div>
        </section>

        {/* Footer */}
        <div className="flex gap-4 pt-10 border-t border-zinc-50">
          {initialData && (
            <button type="button" onClick={async () => { if(confirm('Purge record?')) { await deleteCoffeeLog(initialData.id); onClose(); } }} className="flex h-16 w-16 items-center justify-center rounded-[2rem] bg-red-50 text-red-600 hover:bg-red-100 transition-all active:scale-95"><Trash2 size={24} /></button>
          )}
          <button disabled={isPending} className="flex-1 rounded-[2.25rem] bg-zinc-900 py-6 text-xs font-black uppercase tracking-[0.3em] text-white hover:bg-zinc-800 disabled:opacity-50 transition-all shadow-2xl shadow-zinc-200 active:scale-[0.98]">
            {isPending ? 'Syncing...' : initialData ? 'Update Archive' : 'Commit to Vault'}
          </button>
        </div>
      </form>
    </div>
  )
}