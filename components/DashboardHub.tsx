'use client'

import { useState, useEffect, useSyncExternalStore } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { User } from '@supabase/supabase-js'
import LogEntryForm from './LogEntryForm'
import { Plus, X, Check, Camera, Hash } from 'lucide-react'
import Link from 'next/link'
import type { Notice } from '@/lib/notices'
import { FeatureTile, ViewMoreTile, PinHintTile } from './FeatureTile'
import type { TileData } from '@/lib/features'

const noSubscribe = () => () => {}

interface DashboardHubProps {
  user: User | null
  experienceLevel: string
  /** Pinned tiles, already filtered to what this user can see (server-side). */
  pinned: TileData[]
  /** How many other features are in "View more". */
  moreCount: number
  /** Admin tile for admins (verified on the server), else null. */
  admin: TileData | null
  /** How many coffees this user has logged (0 shows the first-coffee card). */
  entryCount?: number
  /** A message another page sent here (already mapped to fixed text on the server). */
  notice?: Notice | null
}

export default function DashboardHub({ experienceLevel, pinned, moreCount, admin, entryCount = 0, notice = null }: DashboardHubProps) {
  const router = useRouter()
  const searchParams = useSearchParams()
  const [isLogging, setIsLogging] = useState(false)
  const [importCode, setImportCode] = useState<string | null>(null)
  const [showNotice, setShowNotice] = useState(true)
  const [justSaved, setJustSaved] = useState(false)

  // --- DEEP LINK LISTENER ---
  // ?import=CODE opens the log form with a share code; ?log=1 just opens it
  // (e.g. from the empty journal). Handled once per URL, during render
  // (React's pattern for reacting to a changed input without an extra pass).
  // Browser only: the form shows today's date, which differs between the
  // server (UTC) and the browser around midnight.
  const inBrowser = useSyncExternalStore(noSubscribe, () => true, () => false)
  const query = searchParams.toString()
  const [handledQuery, setHandledQuery] = useState<string | null>(null)
  if (inBrowser && query !== handledQuery) {
    setHandledQuery(query)
    const code = searchParams.get('import')
    if (code) {
      setImportCode(code.toUpperCase())
      setIsLogging(true)
    } else if (searchParams.get('log') === '1') {
      setIsLogging(true)
    }
  }

  // Then tidy the URL: drop those, and ?error=/?message= (already shown as a
  // notice by the server), so a refresh doesn't repeat them.
  useEffect(() => {
    if (['import', 'log', 'error', 'message'].some(k => searchParams.has(k))) {
      const params = new URLSearchParams(searchParams.toString())
      for (const k of ['import', 'log', 'error', 'message']) params.delete(k)
      const newUrl = `${window.location.pathname}${params.toString() ? `?${params.toString()}` : ''}`
      router.replace(newUrl)
    }
  }, [searchParams, router])

  return (
    <div className="flex flex-col gap-6 w-full transition-colors duration-300">
      {/* Message from another page (fixed text only) */}
      {notice && showNotice && (
        <div role={notice.tone === 'warn' ? 'alert' : 'status'} data-testid="dashboard-notice"
          className={`flex items-center justify-between gap-3 rounded-2xl border px-5 py-3 text-sm font-bold ${notice.tone === 'warn' ? 'border-amber-200 bg-amber-50 text-amber-900' : 'border-emerald-200 bg-emerald-50 text-emerald-900'}`}>
          <span>{notice.text}</span>
          <button type="button" onClick={() => setShowNotice(false)} aria-label="Dismiss" className="shrink-0 opacity-60 hover:opacity-100"><X size={16} /></button>
        </div>
      )}

      {/* Confirmation after logging a coffee from here */}
      {justSaved && (
        <div role="status" data-testid="saved-notice" className="flex items-center justify-between gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 px-5 py-3 text-sm font-bold text-emerald-900">
          <span className="flex items-center gap-2"><Check size={16} /> Coffee saved</span>
          <span className="flex items-center gap-3">
            <Link href="/archive" className="underline underline-offset-2">View in Past Entries</Link>
            <button type="button" onClick={() => setJustSaved(false)} aria-label="Dismiss" className="opacity-60 hover:opacity-100"><X size={16} /></button>
          </span>
        </div>
      )}

      {/* Action 01: Log Coffee */}
      <button
        onClick={() => {
          setImportCode(null)
          setIsLogging(true)
        }}
        className="group relative w-full aspect-[16/6] md:aspect-[16/4] overflow-hidden rounded-[2.5rem] bg-primary p-8 text-primary-foreground shadow-2xl transition-all hover:scale-[1.01] active:scale-[0.99] flex flex-col justify-center items-start text-left"
      >
        <Plus className="absolute top-1/2 -translate-y-1/2 right-12 text-primary-foreground/20 group-hover:text-primary-foreground transition-colors" size={40} strokeWidth={3} />
        <div className="space-y-1">
          <h2 className="text-3xl md:text-4xl font-black italic uppercase tracking-tighter leading-none">Log a Coffee</h2>
        </div>
      </button>

      {/* First visit: how to log a first coffee */}
      {entryCount === 0 && !justSaved && (
        <div className="rounded-[2rem] border border-border bg-card px-6 py-5 space-y-3" data-testid="first-coffee">
          <p className="text-[11px] font-black uppercase tracking-[0.2em] text-foreground">Start here: log your first coffee</p>
          <ul className="space-y-2 text-sm text-muted-foreground">
            <li className="flex gap-2"><Plus size={16} className="shrink-0 mt-0.5" /> Tap <span className="font-bold text-foreground">Log a Coffee</span> and fill in what you know</li>
            <li className="flex gap-2"><Camera size={16} className="shrink-0 mt-0.5" /> Or snap the bag and we&apos;ll fill it in for you</li>
            <li className="flex gap-2"><Hash size={16} className="shrink-0 mt-0.5" /> Got a share code from a friend? Paste it at the top of the form</li>
          </ul>
        </div>
      )}

      {/* Pinned features (0–3, in the user's order) */}
      {pinned.map(t => <FeatureTile key={t.id} tile={t} />)}
      {pinned.length === 0 && <PinHintTile />}

      {/* Everything else */}
      <ViewMoreTile count={moreCount} />

      {/* Admins: always last, never pinnable */}
      {admin && <FeatureTile tile={admin} />}

      {isLogging && (
        <div className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-background/60 backdrop-blur-md p-4 animate-in fade-in duration-300">
          <LogEntryForm
            experienceLevel={experienceLevel}
            initialImportCode={importCode}
            onSaved={() => setJustSaved(true)}
            onClose={() => {
              setIsLogging(false)
              setImportCode(null)
            }}
          />
        </div>
      )}
    </div>
  )
}