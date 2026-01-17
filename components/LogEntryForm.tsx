'use client'

import { useActionState } from 'react'
import { createCoffeeLog } from '@/app/(journal)/actions'

export default function LogEntryForm() {
  // state will contain the return value from the server action
  const [state, formAction, isPending] = useActionState(createCoffeeLog, null)

  return (
    <div className="rounded-3xl bg-white p-6 shadow-2xl border border-zinc-200">
      <form action={formAction} className="space-y-6">
        <h2 className="text-xl font-bold text-zinc-900">New Coffee Entry</h2>

        {/* Entry Type Toggle */}
        <div className="flex rounded-xl bg-zinc-100 p-1">
          <label className="flex-1 cursor-pointer">
            <input type="radio" name="entry_type" value="cafe" defaultChecked className="peer hidden" />
            <div className="rounded-lg py-2 text-center text-sm font-medium transition-all peer-checked:bg-white peer-checked:shadow-sm">
              ☕ Cafe Visit
            </div>
          </label>
          <label className="flex-1 cursor-pointer">
            <input type="radio" name="entry_type" value="bag" className="peer hidden" />
            <div className="rounded-lg py-2 text-center text-sm font-medium transition-all peer-checked:bg-white peer-checked:shadow-sm">
              🛍️ Home Bag
            </div>
          </label>
        </div>

        {/* Inputs */}
        <div className="space-y-4">
          <input 
            name="roaster_name" 
            placeholder="Roaster (e.g. Onyx, Sey)" 
            className="w-full rounded-xl border border-zinc-200 p-3 outline-none focus:ring-2 focus:ring-zinc-900"
            required 
          />
          <input 
            name="origin_country" 
            placeholder="Origin (e.g. Ethiopia, Colombia)" 
            className="w-full rounded-xl border border-zinc-200 p-3 outline-none focus:ring-2 focus:ring-zinc-900"
            required 
          />
          
          <div className="space-y-2">
            <label className="text-xs font-bold uppercase text-zinc-400">Rating (1-10)</label>
            <input 
              name="rating" 
              type="range" min="1" max="10" defaultValue="8"
              className="w-full accent-zinc-900"
            />
          </div>
        </div>

        {state?.error && <p className="text-sm text-red-500 text-center">{state.error}</p>}

        <button 
          disabled={isPending}
          className="w-full rounded-xl bg-zinc-900 py-4 font-bold text-white transition-all hover:bg-zinc-800 disabled:opacity-50"
        >
          {isPending ? 'Saving...' : 'Save Discovery'}
        </button>
      </form>
    </div>
  )
}