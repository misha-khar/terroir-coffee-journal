'use client'

import { useActionState, useState, useEffect } from 'react'
import { updateProfile } from '@/app/actions'
import { Button } from "@/components/ui/button"
import { Award, CheckCircle2, AlertCircle, Globe, Palette, ChevronRight } from 'lucide-react'
import { ARCHIVE_THEMES } from '@/lib/themes'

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
  const [previewTheme, setPreviewTheme] = useState<string | null>(null)

  const activeTheme = previewTheme || currentTheme

  // Live Preview: Update the HTML attribute as the user clicks
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', activeTheme)
  }, [activeTheme])

  // Clear preview and sync state on successful save
  useEffect(() => {
    if (state?.success) {
      setPreviewTheme(null)
      if (state.newGlobalSearch !== undefined) setIsGlobalEnabled(state.newGlobalSearch)
    }
  }, [state])

  return (
    <form action={formAction} className="rounded-[2.5rem] border border-border bg-card p-6 md:p-10 space-y-10 shadow-sm transition-all duration-500">
      
      {/* Feedback Alerts */}
      {state?.error && (
        <div className="flex items-center gap-3 p-4 rounded-2xl bg-destructive/10 border border-destructive/20 text-destructive animate-in fade-in slide-in-from-top-2">
          <AlertCircle size={16} />
          <p className="text-[10px] font-black uppercase tracking-widest">{state.error}</p>
        </div>
      )}

      {state?.success && (
        <div className="flex items-center gap-3 p-4 rounded-2xl bg-primary/10 border border-primary/20 text-primary animate-in fade-in slide-in-from-top-2">
          <CheckCircle2 size={16} />
          <p className="text-[10px] font-black uppercase tracking-widest">{state.success}</p>
        </div>
      )}

      {/* Profile: Screen Name */}
      <div className="space-y-3">
        <label className="text-[10px] font-black uppercase tracking-[0.3em] text-muted-foreground/60 italic">Identity / Screen Name</label>
        <input
          name="screen_name"
          defaultValue={currentScreenName}
          className="w-full text-2xl font-black italic uppercase tracking-tighter outline-none bg-transparent border-b border-border focus:border-primary pb-3 transition-all text-foreground placeholder:text-muted-foreground/20"
          required
          placeholder="Archive Alias..."
        />
      </div>

      {/* Profile: Experience Level */}
      <div className="space-y-4">
        <label className="text-[10px] font-black uppercase tracking-[0.3em] text-muted-foreground/60 flex items-center gap-2 italic">
          <Award size={14} /> Proficiency Level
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
              <div className="flex flex-col items-center justify-center p-4 h-28 rounded-[1.5rem] border border-border bg-muted/20 text-[10px] font-black uppercase tracking-[0.2em] transition-all peer-checked:bg-primary peer-checked:text-primary-foreground peer-checked:border-primary text-muted-foreground group-hover:border-primary/40 group-hover:bg-muted/40">
                {level}
              </div>
            </label>
          ))}
        </div>
      </div>

      {/* Modular Theme Picker */}
      <div className="space-y-6 pt-4 border-t border-border/50">
        <div className="space-y-1">
          <label className="text-[10px] font-black uppercase tracking-[0.3em] text-muted-foreground/60 flex items-center gap-2 italic">
            <Palette size={14} /> Archive Aesthetic
          </label>
          <p className="text-[9px] font-bold uppercase tracking-widest text-amber-600/80 italic leading-tight">
            System Note: Themes are currently in active calibration.
          </p>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-5 gap-4">
          {ARCHIVE_THEMES.map((t) => (
            <label key={t.id} className="cursor-pointer group">
              <input
                type="radio"
                name="theme"
                value={t.id}
                defaultChecked={currentTheme === t.id}
                onChange={() => setPreviewTheme(t.id)}
                className="peer hidden"
              />
              <div className="flex flex-col items-center justify-center p-4 h-28 rounded-[1.5rem] border border-border bg-muted/20 transition-all peer-checked:bg-primary peer-checked:text-primary-foreground peer-checked:border-primary text-muted-foreground hover:border-primary/30">
                <div className={`h-8 w-8 rounded-full ${t.previewClass} mb-3 border-2 border-white/10 shadow-lg group-hover:scale-110 transition-transform`} />
                <span className="text-[9px] font-black uppercase tracking-widest">{t.name}</span>
              </div>
            </label>
          ))}
        </div>
      </div>
      
      {/* Feature Flags: Discovery */}
      <div className="space-y-4 pt-4 border-t border-border/50">
        <div className="flex items-center justify-between p-8 bg-muted/20 border border-border rounded-[2rem] hover:bg-muted/30 transition-colors">
          <div className="space-y-2 pr-6">
            <label className="text-[11px] font-black uppercase tracking-[0.2em] text-foreground flex items-center gap-2">
              <Globe size={14} className="text-primary" /> Global Discovery
            </label>
            <p className="text-[9px] font-bold text-muted-foreground uppercase tracking-widest leading-relaxed max-w-sm">
              Sync with the collective roaster database. When disabled, the archive only references your personal history.
            </p>
          </div>

          <div className="relative inline-flex h-7 w-12 shrink-0 cursor-pointer items-center rounded-full transition-all">
            <input
              type="checkbox"
              name="global_roaster_search"
              checked={isGlobalEnabled}
              onChange={(e) => setIsGlobalEnabled(e.target.checked)}
              className="peer absolute h-full w-full opacity-0 cursor-pointer z-10"
            />
            <div className="h-7 w-12 rounded-full bg-border peer-checked:bg-primary transition-colors" />
            <span className="absolute left-1 pointer-events-none block h-5 w-5 rounded-full bg-white shadow-md transition-transform peer-checked:translate-x-5" />
          </div>
        </div>
      </div>

      <Button
        disabled={isPending}
        type="submit"
        className="w-full font-black uppercase tracking-[0.4em] text-[11px] py-8 rounded-[1.8rem] bg-primary text-primary-foreground hover:opacity-90 active:scale-[0.98] transition-all shadow-xl flex items-center gap-3"
      >
        {isPending ? 'Syncing...' : (
          <>
            Save Changes <ChevronRight size={14} />
          </>
        )}
      </Button>
    </form>
  )
}