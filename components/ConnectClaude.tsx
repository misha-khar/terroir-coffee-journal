'use client'

import { useState } from 'react'
import { Check, Loader2, X } from 'lucide-react'
import { answerConnection } from '@/app/actions/connector'

const CAN = ['See your coffees, brews, scores and notes', 'See your brewing gear', 'Add coffees', 'Log brews and correct them']
const CANNOT = ['Delete anything', "See anyone else's journal", 'Change your account or settings']

export default function ConnectClaude({ authorizationId, email }: { authorizationId: string; email: string }) {
  const [busy, setBusy] = useState<'allow' | 'deny' | null>(null)
  const [error, setError] = useState<string | null>(null)

  const answer = async (allow: boolean) => {
    if (busy) return
    setBusy(allow ? 'allow' : 'deny'); setError(null)
    try {
      const r = await answerConnection(authorizationId, allow)
      if (r.error === undefined) { window.location.assign(r.url); return }
      setError(r.error)
    } catch {
      setError('Something went wrong. Check your connection and try again.')
    }
    setBusy(null)
  }

  return (
    <main className="min-h-svh flex items-center justify-center px-6 py-12">
      <div className="w-full max-w-md rounded-[2.5rem] border border-border bg-card p-8 space-y-6">
        <header className="space-y-2">
          <h1 className="text-3xl font-black italic uppercase tracking-tighter text-foreground">Connect Claude to your journal?</h1>
          <p className="text-sm text-muted-foreground break-words">Signed in as {email}. Only allow this if you just started it from Claude.</p>
        </header>
        <div className="space-y-2">
          <h2 className="text-sm font-black text-foreground">Claude will be able to</h2>
          <ul className="space-y-1.5">{CAN.map(t => <li key={t} className="flex gap-2 text-sm text-foreground"><Check size={16} className="mt-0.5 shrink-0" aria-hidden="true" /> {t}</li>)}</ul>
        </div>
        <div className="space-y-2">
          <h2 className="text-sm font-black text-foreground">It won&apos;t be able to</h2>
          <ul className="space-y-1.5">{CANNOT.map(t => <li key={t} className="flex gap-2 text-sm text-muted-foreground"><X size={16} className="mt-0.5 shrink-0" aria-hidden="true" /> {t}</li>)}</ul>
        </div>
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        <div className="flex gap-3">
          <button type="button" disabled={busy !== null} onClick={() => answer(false)} className="flex-1 rounded-2xl border border-border px-4 py-3.5 text-sm font-bold text-foreground hover:bg-muted disabled:opacity-50">Don&apos;t allow</button>
          <button type="button" disabled={busy !== null} onClick={() => answer(true)} className="flex flex-1 items-center justify-center gap-2 rounded-2xl bg-primary px-4 py-3.5 text-sm font-bold text-primary-foreground disabled:opacity-50">
            {busy === 'allow' && <Loader2 size={14} className="animate-spin" aria-hidden="true" />} Allow
          </button>
        </div>
        <p className="text-sm text-muted-foreground">You can disconnect any time in Settings.</p>
      </div>
    </main>
  )
}
