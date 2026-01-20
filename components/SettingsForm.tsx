'use client'

import { useActionState, useState } from 'react'
import { updateProfile } from '@/app/actions'
import { Button } from "@/components/ui/button"
import { Award, CheckCircle2, AlertCircle, Globe } from 'lucide-react'

interface SettingsFormProps {
  currentScreenName: string
  currentExp: string
  globalRoasterSearch: boolean // Prop passed from server
}

export default function SettingsForm({ 
  currentScreenName, 
  currentExp, 
  globalRoasterSearch 
}: SettingsFormProps) {
  const [state, formAction, isPending] = useActionState(updateProfile, null)
  
  // Use the prop to initialize the checkbox state
  const [isGlobalEnabled, setIsGlobalEnabled] = useState(globalRoasterSearch)

  return (
    <form action={formAction} className="rounded-3xl border border-zinc-100 bg-white p-6 md:p-8 space-y-8 shadow-sm">
      {/* ... feedback alerts ... */}

      <div className="space-y-2">
        <label className="text-[10px] font-black uppercase tracking-widest text-zinc-300">Screen Name</label>
        <input 
          name="screen_name" 
          defaultValue={currentScreenName}
          className="w-full text-xl font-bold outline-none bg-transparent border-b border-zinc-100 focus:border-zinc-900 pb-2 transition-all"
          required
        />
      </div>

      <div className="space-y-4">
        <label className="text-[10px] font-black uppercase tracking-widest text-zinc-300 flex items-center gap-2">
          <Award size={14} /> Experience Level
        </label>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {['Beginner', 'Home Pro', 'Barista'].map((level) => (
            <label key={level} className="cursor-pointer group">
              <input 
                type="radio" 
                name="experience_level" 
                value={level} 
                defaultChecked={currentExp === level} 
                className="peer hidden" 
              />
              <div className="flex flex-col items-center justify-center p-4 h-24 rounded-2xl border border-zinc-100 bg-zinc-50/50 text-[10px] font-black uppercase tracking-widest transition-all peer-checked:bg-zinc-900 peer-checked:text-white peer-checked:border-zinc-900 text-zinc-400">
                {level}
              </div>
            </label>
          ))}
        </div>
      </div>

      {/* Global Discovery Toggle aligned with DB state */}
      <div className="space-y-4 pt-4 border-t border-zinc-50">
        <div className="flex items-center justify-between p-6 bg-zinc-50/50 border border-zinc-100 rounded-3xl">
          <div className="space-y-1 pr-4">
            <label className="text-[10px] font-black uppercase tracking-widest text-zinc-900 flex items-center gap-2">
              <Globe size={14} /> Global Roaster Discovery
            </label>
            <p className="text-[9px] font-bold text-zinc-400 uppercase tracking-widest leading-relaxed">
              Enable to search the community database for roasters.
            </p>
          </div>
          <div className="relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full">
            <input 
              type="checkbox" 
              name="global_roaster_search"
              checked={isGlobalEnabled}
              onChange={(e) => setIsGlobalEnabled(e.target.checked)}
              className="peer absolute h-full w-full opacity-0 cursor-pointer z-10" 
            />
            <span className="pointer-events-none block h-5 w-5 rounded-full bg-white shadow-lg ring-0 transition-transform peer-checked:translate-x-5 translate-x-0 peer-checked:bg-zinc-900 bg-zinc-200 ml-0.5" />
            <div className="h-6 w-11 rounded-full bg-zinc-200 peer-checked:bg-zinc-100 transition-colors" />
          </div>
        </div>
      </div>

      <Button disabled={isPending} type="submit" className="w-full font-black uppercase tracking-widest text-[10px] py-6 rounded-2xl">
        {isPending ? 'Syncing...' : 'Update Archive Profile'}
      </Button>
    </form>
  )
}