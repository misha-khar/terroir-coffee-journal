'use client'

import { useActionState, useState, useEffect } from 'react'
import { updateProfile } from '@/app/actions'
import { Button } from "@/components/ui/button"
import { Award, CheckCircle2, AlertCircle, Globe, Palette } from 'lucide-react'

interface SettingsFormProps {
  currentScreenName: string
  currentExp: string
  globalRoasterSearch: boolean
  currentTheme?: string
}

export default function SettingsForm({
  currentScreenName,
  currentExp,
  globalRoasterSearch,
  currentTheme = 'default'
}: SettingsFormProps) {
  const [state, formAction, isPending] = useActionState(updateProfile, null)
  const [isGlobalEnabled, setIsGlobalEnabled] = useState(globalRoasterSearch)

  // 1. previewTheme starts as null.
  const [previewTheme, setPreviewTheme] = useState<string | null>(null)

  // The 'activeTheme' is what we show visually. 
  // It prefers the preview, then falls back to the server prop.
  const activeTheme = previewTheme || currentTheme

  // 2. LIVE PREVIEW: Update the data-theme attribute on the fly
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', activeTheme)
  }, [activeTheme])

  // 3. RESET PREVIEW: When the save is successful, clear the preview
  // This allows the confirmed 'currentTheme' from the server to take back control.
  useEffect(() => {
    if (state?.success) {
      setPreviewTheme(null)
    }
  }, [state])

  // Sync discovery toggle
  useEffect(() => {
    if (state?.success && state.newGlobalSearch !== undefined) {
      setIsGlobalEnabled(state.newGlobalSearch)
    }
  }, [state])

  const themes = [
    { id: 'default', name: 'Vault', color: 'bg-zinc-900' },
    { id: 'cortado', name: 'Cortado', color: 'bg-[#5c4033]' },
    { id: 'nordic', name: 'Nordic', color: 'bg-[#4a5568]' },
    { id: 'forest', name: 'Forest', color: 'bg-[#1a2e1a]' },
    { id: 'midnight', name: 'Midnight', color: 'bg-black' }
  ]

  return (
    <form action={formAction} className="rounded-3xl border border-border bg-card p-6 md:p-8 space-y-8 shadow-sm transition-colors duration-300">
      {state?.error && (
        <div className="flex items-center gap-3 p-4 rounded-xl bg-destructive/10 border border-destructive/20 text-destructive animate-in fade-in slide-in-from-top-2">
          <AlertCircle size={16} />
          <p className="text-[10px] font-black uppercase tracking-widest">{state.error}</p>
        </div>
      )}

      {state?.success && (
        <div className="flex items-center gap-3 p-4 rounded-xl bg-green-500/10 border border-green-500/20 text-green-600 animate-in fade-in slide-in-from-top-2">
          <CheckCircle2 size={16} />
          <p className="text-[10px] font-black uppercase tracking-widest">{state.success}</p>
        </div>
      )}

      {/* Screen Name */}
      <div className="space-y-2">
        <label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">Screen Name</label>
        <input
          name="screen_name"
          defaultValue={currentScreenName}
          className="w-full text-xl font-bold outline-none bg-transparent border-b border-border focus:border-primary pb-2 transition-all text-foreground"
          required
        />
      </div>

      {/* Experience Level */}
      <div className="space-y-4">
        <label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground flex items-center gap-2">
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
              <div className="flex flex-col items-center justify-center p-4 h-24 rounded-2xl border border-border bg-muted/30 text-[10px] font-black uppercase tracking-widest transition-all peer-checked:bg-primary peer-checked:text-primary-foreground peer-checked:border-primary text-muted-foreground group-hover:border-primary/50">
                {level}
              </div>
            </label>
          ))}
        </div>
      </div>

      {/* Theme Picker */}
      <div className="space-y-4 pt-4 border-t border-border">
        <div className="space-y-1"> {/* Wrapped in a small stack for better spacing */}
          <label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground flex items-center gap-2">
            <Palette size={14} /> Archive Aesthetic
          </label>

          {/* The Fixed Message */}
          <p className="text-[9px] font-bold uppercase tracking-widest text-amber-600/80 italic leading-tight">
            Under Construction: Not all pages supported yet. Themes are not final.
          </p>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
          {themes.map((t) => (
            <label key={t.id} className="cursor-pointer group">
              <input
                type="radio"
                name="theme"
                value={t.id}
                defaultChecked={currentTheme === t.id}
                onChange={() => setPreviewTheme(t.id)}
                className="peer hidden"
              />
              <div className="flex flex-col items-center justify-center p-3 h-24 rounded-2xl border border-border bg-muted/30 transition-all peer-checked:bg-primary peer-checked:text-primary-foreground peer-checked:border-primary text-muted-foreground">
                <div className={`h-6 w-6 rounded-full ${t.color} mb-2 border border-white/20 shadow-sm`} />
                <span className="text-[9px] font-black uppercase tracking-widest">{t.name}</span>
              </div>
            </label>
          ))}
        </div>
      </div>
      
      {/* Discovery Toggle */}
      <div className="space-y-4 pt-4 border-t border-border">
        <div className="flex items-center justify-between p-6 bg-muted/30 border border-border rounded-3xl">
          <div className="space-y-1 pr-4">
            <label className="text-[10px] font-black uppercase tracking-widest text-foreground flex items-center gap-2">
              <Globe size={14} /> Global Roaster Discovery
            </label>
            <p className="text-[9px] font-bold text-muted-foreground uppercase tracking-widest leading-relaxed">
              Enable to search the community database. When disabled, autocomplete only shows your personal history.
            </p>
          </div>

          <div key={globalRoasterSearch ? 'on' : 'off'} className="relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full">
            <input
              type="checkbox"
              name="global_roaster_search"
              defaultChecked={isGlobalEnabled}
              onChange={(e) => setIsGlobalEnabled(e.target.checked)}
              className="peer absolute h-full w-full opacity-0 cursor-pointer z-10"
            />
            <div className="h-6 w-11 rounded-full bg-border peer-checked:bg-primary transition-colors" />
            <span className="absolute left-0.5 pointer-events-none block h-5 w-5 rounded-full bg-white shadow-lg transition-transform peer-checked:translate-x-5" />
          </div>
        </div>
      </div>

      <Button
        disabled={isPending}
        type="submit"
        className="w-full font-black uppercase tracking-widest text-[10px] py-6 rounded-2xl bg-primary text-primary-foreground hover:opacity-90 transition-opacity"
      >
        {isPending ? 'Syncing...' : 'Update Archive Profile'}
      </Button>
    </form>
  )
}