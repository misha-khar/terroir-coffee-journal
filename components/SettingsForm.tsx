// components/SettingsForm.tsx
'use client'

import { useActionState } from 'react'
import { updateProfile } from '@/app/actions'
import { Button } from "@/components/ui/button"
import { Award, CheckCircle2, AlertCircle } from 'lucide-react'

interface SettingsFormProps {
  currentScreenName: string
  currentExp: string
}

export default function SettingsForm({ currentScreenName, currentExp }: SettingsFormProps) {
  // useActionState bridges the gap between the server action return and form action prop
  const [state, formAction, isPending] = useActionState(updateProfile, null)

  return (
    <form action={formAction} className="rounded-3xl border border-zinc-100 bg-white p-6 md:p-8 space-y-8 shadow-sm">
      {/* Dynamic Feedback Messaging */}
      {state?.error && (
        <div className="flex items-center gap-3 p-4 rounded-xl bg-red-50 border border-red-100 text-red-600 animate-in fade-in slide-in-from-top-2">
          <AlertCircle size={16} />
          <p className="text-[10px] font-black uppercase tracking-widest">{state.error}</p>
        </div>
      )}
      
      {state?.success && (
        <div className="flex items-center gap-3 p-4 rounded-xl bg-green-50 border border-green-100 text-green-600 animate-in fade-in slide-in-from-top-2">
          <CheckCircle2 size={16} />
          <p className="text-[10px] font-black uppercase tracking-widest">Profile Synchronized</p>
        </div>
      )}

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
          * Higher levels will automatically show more metrics to log about coffees. You can still access the full logging experience regardless of level.
        </p>
      </div>

      <Button disabled={isPending} type="submit" className="w-full font-black uppercase tracking-widest text-[10px] py-6 rounded-2xl shadow-xl shadow-zinc-200">
        {isPending ? 'Syncing...' : 'Update Archive Profile'}
      </Button>
    </form>
  )
}