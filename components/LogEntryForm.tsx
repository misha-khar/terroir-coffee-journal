'use client'

import { useActionState } from 'react'
import { createCoffeeLog } from '@/app/(journal)/actions'
import { Coffee, MapPin, X } from 'lucide-react'

const COMMON_NOTES = [
  'Floral', 'Citrus', 'Stone Fruit', 'Berry', 
  'Chocolate', 'Nutty', 'Caramel', 'Spices', 'Earthy'
]

export default function LogEntryForm({ onClose }: { onClose: () => void }) {
  const [state, formAction, isPending] = useActionState(createCoffeeLog, null)

  return (
    <div className="relative w-full max-w-lg rounded-3xl bg-white p-8 shadow-2xl border border-zinc-200">
      {/* Close Button */}
      <button 
        onClick={onClose}
        className="absolute right-6 top-6 text-zinc-400 hover:text-zinc-900 transition-colors"
      >
        <X size={20} />
      </button>

      <form action={formAction} className="space-y-8">
        <header>
          <h2 className="text-2xl font-bold text-zinc-900 italic">New Discovery</h2>
          <p className="text-sm text-zinc-500 font-medium">Capture the profile of this cup.</p>
        </header>

        {/* Entry Type Toggle */}
        <div className="flex rounded-2xl bg-zinc-100 p-1.5">
          <label className="flex-1 cursor-pointer">
            <input type="radio" name="entry_type" value="cafe" defaultChecked className="peer hidden" />
            <div className="flex items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-bold transition-all peer-checked:bg-white peer-checked:text-zinc-900 peer-checked:shadow-sm text-zinc-500">
              <MapPin size={16} /> Cafe Visit
            </div>
          </label>
          <label className="flex-1 cursor-pointer">
            <input type="radio" name="entry_type" value="bag" className="peer hidden" />
            <div className="flex items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-bold transition-all peer-checked:bg-white peer-checked:text-zinc-900 peer-checked:shadow-sm text-zinc-500">
              <Coffee size={16} /> Home Bag
            </div>
          </label>
        </div>

        {/* Core Metadata */}
        <div className="space-y-4">
          <div className="space-y-1.5">
            <label className="text-[10px] font-bold uppercase tracking-widest text-zinc-400 ml-1">Roaster</label>
            <input 
              name="roaster_name" 
              placeholder="e.g. Sey, George Howell, Onyx" 
              className="w-full rounded-2xl border border-zinc-200 bg-zinc-50 px-4 py-3.5 text-zinc-900 placeholder-zinc-400 outline-none focus:ring-2 focus:ring-zinc-900 transition-all"
              required 
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-[10px] font-bold uppercase tracking-widest text-zinc-400 ml-1">Origin</label>
            <input 
              name="origin_country" 
              placeholder="e.g. Ethiopia, Huila, Colombia" 
              className="w-full rounded-2xl border border-zinc-200 bg-zinc-50 px-4 py-3.5 text-zinc-900 placeholder-zinc-400 outline-none focus:ring-2 focus:ring-zinc-900 transition-all"
              required 
            />
          </div>
        </div>

        {/* Flavor Profile Tags */}
        <div className="space-y-3">
          <label className="text-[10px] font-bold uppercase tracking-widest text-zinc-400 ml-1">Flavor Notes</label>
          <div className="flex flex-wrap gap-2">
            {COMMON_NOTES.map((note) => (
              <label key={note} className="cursor-pointer">
                <input 
                  type="checkbox" 
                  name="flavor_notes" 
                  value={note} 
                  className="peer hidden" 
                />
                <div className="rounded-full border border-zinc-200 bg-white px-4 py-1.5 text-xs font-semibold text-zinc-600 transition-all peer-checked:border-zinc-900 peer-checked:bg-zinc-900 peer-checked:text-white hover:border-zinc-400">
                  {note}
                </div>
              </label>
            ))}
          </div>
        </div>

        {/* Sensory Rating */}
        <div className="space-y-3">
          <div className="flex justify-between items-end ml-1">
            <label className="text-[10px] font-bold uppercase tracking-widest text-zinc-400">Overall Rating</label>
            <span className="text-lg font-black text-zinc-900">/ 10</span>
          </div>
          <input 
            name="rating" 
            type="range" 
            min="1" 
            max="10" 
            defaultValue="7"
            className="w-full h-2 rounded-lg bg-zinc-200 appearance-none cursor-pointer accent-zinc-900"
          />
          <div className="flex justify-between px-1 text-[10px] font-bold text-zinc-400 uppercase">
            <span>Entry Level</span>
            <span>God Tier</span>
          </div>
        </div>

        {/* Feedback Messages */}
        {state?.error && (
          <div className="rounded-xl bg-red-50 p-3 text-center text-xs font-semibold text-red-600">
            {state.error}
          </div>
        )}

        <button 
          disabled={isPending}
          className="w-full rounded-2xl bg-zinc-900 py-4.5 font-bold text-white shadow-lg shadow-zinc-200 transition-all hover:bg-zinc-800 active:scale-[0.98] disabled:opacity-50"
        >
          {isPending ? 'Logging to Vault...' : 'Save Discovery'}
        </button>
      </form>
    </div>
  )
}