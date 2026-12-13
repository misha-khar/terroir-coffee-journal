'use client'

import { useActionState, useState, useEffect } from 'react'
import { updateProfile, deleteAccount } from '@/app/actions'
import { Button } from "@/components/ui/button"
import { 
  Award, CheckCircle2, AlertCircle, Globe, Palette, 
  ChevronRight, Unlock, Lock, Trash2, ChevronDown, AlertTriangle 
} from 'lucide-react'
import { ARCHIVE_THEMES } from '@/lib/themes'

interface SettingsFormProps {
  currentScreenName: string
  currentExp: string
  globalRoasterSearch: boolean
  currentTheme?: string
  currentIsPublic: boolean
}

export default function SettingsForm({
  currentScreenName,
  currentExp,
  globalRoasterSearch,
  currentTheme = 'default',
  currentIsPublic
}: SettingsFormProps) {
  // Action States
  const [state, formAction, isPending] = useActionState(updateProfile, null)
  const [deleteState, deleteFormAction, isDeletePending] = useActionState(deleteAccount, null)
  
  // Controlled UI States
  const [isGlobalEnabled, setIsGlobalEnabled] = useState(!!globalRoasterSearch)
  const [isPublic, setIsPublic] = useState(!!currentIsPublic)
  const [previewTheme, setPreviewTheme] = useState<string | null>(null)
  
  // Danger Zone States
  const [isDangerOpen, setIsDangerOpen] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState('')

  const activeTheme = previewTheme || currentTheme

  // Live Theme Preview
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', activeTheme)
    const bar = ARCHIVE_THEMES.find(t => t.id === activeTheme)?.barColor
    if (bar) document.querySelector('meta[name="theme-color"]')?.setAttribute('content', bar)
  }, [activeTheme])

  // Sync state after a successful save (once per result, during render)
  const [seenState, setSeenState] = useState(state)
  if (state !== seenState) {
    setSeenState(state)
    if (state?.success) {
      setPreviewTheme(null)
      if (state.newIsPublic !== undefined) setIsPublic(!!state.newIsPublic)
      if (state.newGlobalSearch !== undefined) setIsGlobalEnabled(!!state.newGlobalSearch)
    }
  }

  return (
    <div className="space-y-6">
      <form action={formAction} className="rounded-[2.5rem] border border-border bg-card p-6 md:p-10 space-y-10 shadow-sm transition-all duration-500">
        
        {/* Global Notifications */}
        {state?.error && (
          <div className="flex items-center gap-3 p-4 rounded-2xl bg-destructive/10 border border-destructive/20 text-destructive animate-in fade-in slide-in-from-top-2">
            <AlertCircle size={16} />
            <p className="text-[11px] font-black uppercase tracking-widest">{state.error}</p>
          </div>
        )}
        {state?.success && (
          <div className="flex items-center gap-3 p-4 rounded-2xl bg-primary/10 border border-primary/20 text-primary animate-in fade-in slide-in-from-top-2">
            <CheckCircle2 size={16} />
            <p className="text-[11px] font-black uppercase tracking-widest">{state.success}</p>
          </div>
        )}

        {/* 1. Identity */}
        <div className="space-y-3">
          <label className="text-[11px] font-black uppercase tracking-[0.3em] text-muted-foreground italic">Screen name</label>
          <input
            name="screen_name"
            defaultValue={currentScreenName}
            className="w-full text-2xl font-black italic uppercase tracking-tighter outline-none bg-transparent border-b border-border focus:border-primary pb-3 transition-all text-foreground"
            required
          />
        </div>

        {/* 2. Proficiency Selection */}
        <div className="space-y-4">
          <label className="text-[11px] font-black uppercase tracking-[0.3em] text-muted-foreground flex items-center gap-2 italic">
            <Award size={14} /> Proficiency Level
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {['Beginner', 'Home Pro', 'Barista'].map((level) => (
              <label key={level} className="relative cursor-pointer group">
                <input type="radio" name="experience_level" value={level} defaultChecked={currentExp === level} className="peer sr-only" />
                <div className="peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 flex flex-col items-center justify-center p-4 h-28 rounded-[1.5rem] border border-border bg-muted/20 text-[11px] font-black uppercase tracking-[0.2em] transition-all peer-checked:bg-primary peer-checked:text-primary-foreground peer-checked:border-primary text-muted-foreground group-hover:bg-muted/40 text-center">
                  {level}
                </div>
              </label>
            ))}
          </div>
        </div>

        {/* 3. Theme Picker */}
        <div className="space-y-6 pt-4 border-t border-border/50">
          <label className="text-[11px] font-black uppercase tracking-[0.3em] text-muted-foreground flex items-center gap-2 italic">
            <Palette size={14} /> Theme
          </label>
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-4">
            {ARCHIVE_THEMES.map((t) => (
              <label key={t.id} className="relative cursor-pointer group">
                <input type="radio" name="theme" value={t.id} defaultChecked={currentTheme === t.id} onChange={() => setPreviewTheme(t.id)} className="peer sr-only" />
                <div className="peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 flex flex-col items-center justify-center p-4 h-28 rounded-[1.5rem] border border-border bg-muted/20 transition-all peer-checked:bg-primary peer-checked:text-primary-foreground peer-checked:border-primary text-muted-foreground hover:border-primary/30">
                  <div className={`h-8 w-8 rounded-full ${t.previewClass} mb-3 border-2 border-white/10 shadow-lg group-hover:scale-110 transition-transform`} />
                  <span className="text-[11px] font-black uppercase tracking-widest">{t.name}</span>
                </div>
              </label>
            ))}
          </div>
        </div>
        
        {/* 4. Global Discovery Toggle */}
        <div className="space-y-4 pt-4 border-t border-border/50">
          <div className="flex items-center justify-between p-8 bg-muted/20 border border-border rounded-[2rem] hover:bg-muted/30 transition-colors">
            <div className="space-y-2 pr-6">
              <label className="text-[11px] font-black uppercase tracking-[0.2em] text-foreground flex items-center gap-2 italic">
                <Globe size={14} className={isGlobalEnabled ? "text-primary" : "text-muted-foreground/40"} /> 
                Global Discovery
              </label>
              <p className="text-[11px] font-bold text-muted-foreground uppercase tracking-widest leading-relaxed max-w-sm">
                Sync with community data. Disable to only search your personal log history.
              </p>
            </div>
            <div 
              className="relative inline-flex h-7 w-12 shrink-0 cursor-pointer items-center rounded-full transition-all"
              onClick={() => setIsGlobalEnabled(!isGlobalEnabled)}
            >
              <input type="hidden" name="global_roaster_search" value={String(isGlobalEnabled)} />
              <div className={`h-7 w-12 rounded-full transition-colors duration-300 ${isGlobalEnabled ? 'bg-primary' : 'bg-border'}`} />
              <span className={`absolute left-1 block h-5 w-5 rounded-full bg-white shadow-md transition-transform duration-300 ${isGlobalEnabled ? 'translate-x-5' : 'translate-x-0'}`} />
            </div>
          </div>
        </div>

        {/* 5. Archive Privacy Toggle */}
        <div className="space-y-4 pt-4 border-t border-border/50">
          <div className="flex items-center justify-between p-8 bg-muted/20 border border-border rounded-[2rem] hover:bg-muted/30 transition-colors">
            <div className="space-y-2 pr-6">
              <label className="text-[11px] font-black uppercase tracking-[0.2em] text-foreground flex items-center gap-2 italic">
                {isPublic ? <Unlock size={14} className="text-primary" /> : <Lock size={14} className="text-muted-foreground/40" />}
                Public Archive Sharing
              </label>
              <p className="text-[11px] font-bold text-muted-foreground uppercase tracking-widest leading-relaxed max-w-sm">
                {isPublic 
                  ? "Your share codes are active. Others can import your coffee logs." 
                  : "Your archive is private. Your share codes are deactivated."}
              </p>
            </div>
            <div 
              className="relative inline-flex h-7 w-12 shrink-0 cursor-pointer items-center rounded-full transition-all"
              onClick={() => setIsPublic(!isPublic)}
            >
              <input type="hidden" name="is_public_archive" value={String(isPublic)} />
              <div className={`h-7 w-12 rounded-full transition-colors duration-300 ${isPublic ? 'bg-primary' : 'bg-border'}`} />
              <span className={`absolute left-1 block h-5 w-5 rounded-full bg-white shadow-md transition-transform duration-300 ${isPublic ? 'translate-x-5' : 'translate-x-0'}`} />
            </div>
          </div>
        </div>

        <Button 
          disabled={isPending} 
          type="submit" 
          className="w-full font-black uppercase tracking-[0.4em] text-[11px] py-8 rounded-[1.8rem] bg-primary text-primary-foreground shadow-xl flex items-center gap-3 justify-center transition-all hover:opacity-90 active:scale-[0.98]"
        >
          {isPending ? 'Saving...' : <>Save Changes <ChevronRight size={14} /></>}
        </Button>
      </form>

      {/* 6. Danger Zone (Account Deletion) */}
      <div className="rounded-[2.5rem] border border-destructive/20 bg-destructive/5 overflow-hidden transition-all duration-500">
        <button 
          onClick={() => setIsDangerOpen(!isDangerOpen)}
          className="w-full flex items-center justify-between p-6 text-[11px] font-black uppercase tracking-[0.3em] text-destructive hover:bg-destructive/10 transition-colors"
        >
          <div className="flex items-center gap-3">
            <AlertTriangle size={16} /> Danger Zone
          </div>
          <ChevronDown size={16} className={`transition-transform duration-500 ${isDangerOpen ? 'rotate-180' : ''}`} />
        </button>

        {isDangerOpen && (
          <div className="p-8 space-y-6 border-t border-destructive/10 animate-in fade-in slide-in-from-top-4">
            {deleteState?.error && (
              <div className="p-4 rounded-xl bg-destructive/10 border border-destructive/20 text-destructive text-[11px] font-black uppercase tracking-widest flex items-center gap-2 italic">
                <AlertCircle size={14} /> {deleteState.error}
              </div>
            )}
            
            <div className="space-y-2">
              <p className="text-[11px] font-black uppercase tracking-widest text-foreground italic">Delete Account</p>
              <p className="text-[11px] font-bold uppercase tracking-widest text-muted-foreground leading-relaxed">
                This will permanently delete your profile and all coffee logs. This action cannot be undone.
              </p>
            </div>

            <div className="space-y-3">
              <label className="text-[11px] font-black uppercase tracking-[0.2em] text-destructive/60 italic">Type &ldquo;DELETE&rdquo; to confirm</label>
              <input 
                value={confirmDelete}
                onChange={(e) => setConfirmDelete(e.target.value.toUpperCase())}
                placeholder="DELETE"
                className="w-full bg-transparent border-b border-destructive/20 pb-2 text-sm font-black uppercase tracking-widest outline-none focus:border-destructive text-destructive placeholder:text-muted-foreground"
              />
            </div>

            <form action={deleteFormAction}>
              <Button 
                type="submit"
                disabled={confirmDelete !== 'DELETE' || isDeletePending}
                variant="destructive"
                className="w-full font-black uppercase tracking-[0.4em] text-[11px] py-6 rounded-2xl flex items-center gap-3"
              >
                {isDeletePending ? 'Purging...' : <><Trash2 size={14} /> Wipe All Records</>}
              </Button>
            </form>
          </div>
        )}
      </div>
    </div>
  )
}