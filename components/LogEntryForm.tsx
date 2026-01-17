'use client'

import { useState, useActionState, useEffect } from 'react'
import { upsertCoffeeLog, deleteCoffeeLog } from '@/app/actions'
import { Coffee, MapPin, X, ChevronDown, ChevronUp, Beaker, Trash2 } from 'lucide-react'

const COMMON_NOTES = ['Floral', 'Citrus', 'Stone Fruit', 'Berry', 'Chocolate', 'Nutty', 'Caramel', 'Spices', 'Earthy']

export default function LogEntryForm({ initialData, onClose }: { initialData?: any, onClose: () => void }) {
  // Bind the ID to the action so the server knows if it's an update
  const boundAction = upsertCoffeeLog.bind(null, initialData?.id || null)
  const [state, formAction, isPending] = useActionState(boundAction, null)
  
  const [rating, setRating] = useState(initialData?.rating || 7)
  const [showAdvanced, setShowAdvanced] = useState(!!initialData?.metadata?.variety)

  // Auto-close on successful update
  useEffect(() => {
    if (state?.success && initialData) onClose()
  }, [state, initialData, onClose])

  return (
    <div className="relative w-full max-w-xl rounded-[2.5rem] bg-white p-8 shadow-2xl border border-zinc-200 max-h-[90vh] overflow-y-auto no-scrollbar">
      <button type="button" onClick={onClose} className="absolute right-8 top-8 text-zinc-400 hover:text-zinc-900 transition-colors">
        <X size={24} />
      </button>

      <form action={formAction} className="space-y-8">
        <header>
          <h2 className="text-3xl font-black text-zinc-900 italic tracking-tight">
            {initialData ? 'Edit Entry' : 'Archive Discovery'}
          </h2>
        </header>

        {/* Entry Type */}
        <div className="flex rounded-2xl bg-zinc-100 p-1.5">
          {['cafe', 'bag'].map((type) => (
            <label key={type} className="flex-1 cursor-pointer">
              <input 
                type="radio" name="entry_type" value={type} 
                defaultChecked={initialData?.entry_type === type || (type === 'cafe' && !initialData)} 
                className="peer hidden" 
              />
              <div className="flex items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-bold transition-all peer-checked:bg-white peer-checked:text-zinc-900 peer-checked:shadow-sm text-zinc-400 uppercase tracking-widest">
                {type === 'cafe' ? <MapPin size={14}/> : <Coffee size={14}/>} {type}
              </div>
            </label>
          ))}
        </div>

        {/* Core Inputs */}
        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label className="text-[10px] font-bold uppercase tracking-widest text-zinc-400 ml-1">Roaster</label>
            <input name="roaster_name" defaultValue={initialData?.roaster_name} className="w-full rounded-2xl border border-zinc-100 bg-zinc-50 px-4 py-3 text-sm font-medium" required />
          </div>
          <div className="space-y-1.5">
            <label className="text-[10px] font-bold uppercase tracking-widest text-zinc-400 ml-1">Origin</label>
            <input name="origin_country" defaultValue={initialData?.origin_country} className="w-full rounded-2xl border border-zinc-100 bg-zinc-50 px-4 py-3 text-sm font-medium" required />
          </div>
        </div>

        {/* Rating Display Fix */}
        <div className="bg-zinc-50 p-6 rounded-[2rem] space-y-6">
          <div className="space-y-4">
            <div className="flex justify-between items-end">
              <label className="text-[10px] font-bold uppercase tracking-widest text-zinc-400">Rating</label>
              <span className="text-3xl font-black text-zinc-900">{rating}<span className="text-sm text-zinc-300">/10</span></span>
            </div>
            <input 
              name="rating" type="range" min="1" max="10" step="0.5" value={rating}
              onChange={(e) => setRating(parseFloat(e.target.value))}
              className="w-full h-2 rounded-lg bg-zinc-200 appearance-none accent-zinc-900"
            />
          </div>

          <div className="space-y-3">
            <label className="text-[10px] font-bold uppercase tracking-widest text-zinc-400">Flavor Profile</label>
            <div className="flex flex-wrap gap-2">
              {COMMON_NOTES.map((note) => (
                <label key={note} className="cursor-pointer">
                  <input 
                    type="checkbox" name="flavor_notes" value={note} 
                    defaultChecked={initialData?.flavor_notes?.includes(note)}
                    className="peer hidden" 
                  />
                  <div className="rounded-full border border-zinc-200 bg-white px-4 py-1.5 text-xs font-bold text-zinc-500 peer-checked:bg-zinc-900 peer-checked:text-white transition-all">
                    {note}
                  </div>
                </label>
              ))}
            </div>
          </div>
        </div>

        {/* Advanced Section */}
        <div className="border-t border-zinc-100 pt-4">
          <button type="button" onClick={() => setShowAdvanced(!showAdvanced)} className="flex w-full justify-between py-2 text-sm font-bold text-zinc-400">
            <span className="flex items-center gap-2"><Beaker size={16}/> Technical Details</span>
            {showAdvanced ? <ChevronUp size={16}/> : <ChevronDown size={16}/>}
          </button>
          {showAdvanced && (
            <div className="mt-6 grid grid-cols-2 gap-6 animate-in fade-in slide-in-from-top-2">
              {['variety', 'elevation', 'process', 'price'].map((field) => (
                <div key={field} className="space-y-1">
                  <label className="text-[10px] font-bold uppercase tracking-widest text-zinc-300">{field}</label>
                  <input name={field} defaultValue={initialData?.metadata?.[field]} className="w-full border-b border-zinc-100 py-2 text-sm outline-none focus:border-zinc-900" />
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="flex gap-3">
          {initialData && (
            <button 
              type="button" 
              onClick={async () => { if(confirm('Delete permanently?')) { await deleteCoffeeLog(initialData.id); onClose(); } }}
              className="flex items-center justify-center rounded-2xl bg-red-50 px-6 text-red-600 hover:bg-red-100 transition-colors"
            >
              <Trash2 size={20} />
            </button>
          )}
          <button disabled={isPending} className="flex-1 rounded-2xl bg-zinc-900 py-5 font-black text-white hover:bg-zinc-800 disabled:opacity-50">
            {isPending ? 'SAVING...' : initialData ? 'UPDATE ARCHIVE' : 'SAVE DISCOVERY'}
          </button>
        </div>
      </form>
    </div>
  )
}