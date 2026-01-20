'use client'

import { useActionState, useState, useEffect } from 'react'
import { updateProfile } from '@/app/actions'
import { Button } from "@/components/ui/button"
import { Award, CheckCircle2, AlertCircle, Globe } from 'lucide-react'

interface SettingsFormProps {
  currentScreenName: string
  currentExp: string
  globalRoasterSearch: boolean
}

export default function SettingsForm({ 
  currentScreenName, 
  currentExp, 
  globalRoasterSearch 
}: SettingsFormProps) {
  // state holds the return value from the server action (e.g., success message or errors)
  const [state, formAction, isPending] = useActionState(updateProfile, null)
  
  // Local state for the toggle to provide immediate UI feedback
  const [isGlobalEnabled, setIsGlobalEnabled] = useState(globalRoasterSearch)

  // Synchronize local state with the server result to prevent "state lag"
  // This ensures that after a successful save, the UI reflects the actual DB state
  useEffect(() => {
    if (state?.success && state.newSettings) {
      setIsGlobalEnabled(state.newSettings.globalRoasterSearch)
    }
  }, [state])

  return (
    <form action={formAction} className="rounded-3xl border border-zinc-100 bg-white p-6 md:p-8 space-y-8 shadow-sm">
      {/* Feedback Notifications */}
      {state?.error && (
        <div className="flex items-center gap-3 p-4 rounded-xl bg-red-50 border border-red-100 text-red-600 animate-in fade-in slide-in-from-top-2">
          <AlertCircle size={16} />
          <p className="text-[10px] font-black uppercase tracking-widest">{state.error}</p>
        </div>
      )}
      
      {state?.success && (
        <div className="flex items-center gap-3 p-4 rounded-xl bg-green-50 border border-green-100 text-green-600 animate-in fade-in slide-in-from-top-2">
          <CheckCircle2 size={16} />
          <p className="text-[10px] font-black uppercase tracking-widest">Archive Synchronized</p>
        </div>
      )}

      {/* Identity Section */}
      <div className="space-y-2">
        <label className="text-[10px] font-black uppercase tracking-widest text-zinc-300">Screen Name</label>
        <input 
          name="screen_name" 
          defaultValue={currentScreenName}
          placeholder="Palate Explorer"
          className="w-full text-xl font-bold outline-none bg-transparent border-b border-zinc-100 focus:border-zinc-900 pb-2 transition-all placeholder:text-zinc-100"
          required
        />
      </div>

      {/* Expertise Section */}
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
              <div className="flex flex-col items-center justify-center p-4 h-24 rounded-2xl border border-zinc-100 bg-zinc-50/50 text-[10px] font-black uppercase tracking-widest transition-all peer-checked:bg-zinc-900 peer-checked:text-white peer-checked:border-zinc-900 text-zinc-400 hover:border-zinc-300">
                {level}
              </div>
            </label>
          ))}
        </div>
        <p className="text-[9px] text-zinc-400 font-bold uppercase tracking-widest leading-relaxed">
          * expertise levels adjust the depth of AI sensory insights and available data metrics.
        </p>
      </div>

      {/* Discovery Settings */}
      <div className="space-y-4 pt-4 border-t border-zinc-50">
        <div className="flex items-center justify-between p-6 bg-zinc-50/50 border border-zinc-100 rounded-3xl">
          <div className="space-y-1 pr-4">
            <label className="text-[10px] font-black uppercase tracking-widest text-zinc-900 flex items-center gap-2">
              <Globe size={14} /> Global Roaster Discovery
            </label>
            <p className="text-[9px] font-bold text-zinc-400 uppercase tracking-widest leading-relaxed">
              Enable to search the community database. When disabled, autocomplete only shows your personal archive.
            </p>
          </div>
          
          <div className="relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full transition-colors">
            <input 
              type="checkbox" 
              name="global_roaster_search"
              checked={isGlobalEnabled}
              onChange={(e) => setIsGlobalEnabled(e.target.checked)}
              className="peer absolute h-full w-full opacity-0 cursor-pointer z-10" 
            />
            {/* Custom Track */}
            <div className="h-6 w-11 rounded-full bg-zinc-200 peer-checked:bg-zinc-900 transition-colors" />
            {/* Custom Thumb */}
            <span className="absolute left-0.5 pointer-events-none block h-5 w-5 rounded-full bg-white shadow-lg transition-transform peer-checked:translate-x-5" />
          </div>
        </div>
      </div>

      <Button 
        disabled={isPending} 
        type="submit" 
        className="w-full font-black uppercase tracking-widest text-[10px] py-6 rounded-2xl shadow-xl shadow-zinc-200 transition-all active:scale-[0.98]"
      >
        {isPending ? 'Synchronizing...' : 'Update Archive Profile'}
      </Button>
    </form>
  )
}