'use client'

import { useState } from 'react'
import { Check, Copy, Loader2, MessageCircle } from 'lucide-react'
import { disconnectApp } from '@/app/actions/connector'

export interface ConnectedApp { id: string; name: string; since: string }

export default function ConnectorSettings({ url, apps }: { url: string; apps: ConnectedApp[] }) {
  const [copied, setCopied] = useState(false)
  const [gone, setGone] = useState<string[]>([])
  const [busy, setBusy] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const connected = apps.filter(a => !gone.includes(a.id))

  const copy = async () => {
    try { await navigator.clipboard.writeText(url); setCopied(true); setTimeout(() => setCopied(false), 2000) }
    catch { setError("Couldn't copy. Select the address and copy it instead.") }
  }
  const disconnect = async (id: string) => {
    if (busy) return
    setBusy(id); setError(null)
    try {
      const r = await disconnectApp(id)
      if (r.error !== undefined) setError(r.error)
      else setGone(g => [...g, id])
    } catch { setError("Couldn't disconnect. Check your connection and try again.") }
    setBusy(null)
  }

  return (
    <section className="rounded-[2.5rem] border border-border bg-card p-6 md:p-10 space-y-4 shadow-sm" aria-labelledby="connector-heading">
      <div className="space-y-1">
        <h2 id="connector-heading" className="text-[11px] font-black uppercase tracking-[0.3em] text-muted-foreground flex items-center gap-2 italic">
          <MessageCircle size={12} aria-hidden="true" /> Claude
        </h2>
        <p className="text-sm text-muted-foreground">Look up coffees and log brews while you chat. In Claude on the web, open Settings, then Connectors, add a custom connector, then enter this address and the client ID from Supabase. It then works in the phone app too.</p>
      </div>
      <div className="flex items-center gap-2 rounded-2xl border border-border bg-muted/40 p-2 pl-4">
        <code className="min-w-0 flex-1 break-all text-sm text-foreground">{url}</code>
        <button type="button" onClick={copy} className="flex shrink-0 items-center gap-1.5 rounded-xl border border-border bg-card px-3 py-2.5 text-sm font-bold text-foreground hover:bg-muted">
          {copied ? <Check size={14} aria-hidden="true" /> : <Copy size={14} aria-hidden="true" />} {copied ? 'Copied' : 'Copy'}
        </button>
      </div>
      {connected.map(a => (
        <div key={a.id} className="flex items-center justify-between gap-3">
          <p className="min-w-0 text-sm text-foreground break-words"><span className="font-bold">{a.name}</span> <span className="text-muted-foreground">connected {a.since}</span></p>
          <button type="button" disabled={busy !== null} onClick={() => disconnect(a.id)} className="flex shrink-0 items-center gap-1.5 rounded-xl border border-border px-3 py-2.5 text-sm font-bold text-destructive hover:bg-muted disabled:opacity-50">
            {busy === a.id && <Loader2 size={14} className="animate-spin" aria-hidden="true" />} Disconnect
          </button>
        </div>
      ))}
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    </section>
  )
}
