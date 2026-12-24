'use client'

import { useEffect, useId, useState } from 'react'
import { AlertCircle, Link2, Loader2 } from 'lucide-react'
import { extractCoffeeFromLink, getLinkLogAccess } from '@/app/actions/link-extract'
import type { LinkExtraction } from '@/lib/link-extract'
import { LINK_MAX_CHARS } from '@/lib/link-page'

/** Paste a roaster's page and fill the form from it. Sits inside the log form, so it must never submit it. */
export default function LinkCapture({ onExtracted }: { onExtracted: (r: LinkExtraction) => void }) {
  const id = useId()
  const [allowed, setAllowed] = useState(false)
  const [link, setLink] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Beta feature. The server re-checks access on every request.
  useEffect(() => {
    let cancelled = false
    getLinkLogAccess().then(ok => { if (!cancelled) setAllowed(ok) }).catch(() => {})
    return () => { cancelled = true }
  }, [])

  const run = async () => {
    if (loading || !link.trim()) return
    setError(null)
    setLoading(true)
    try {
      const res = await extractCoffeeFromLink(link)
      if (res.error !== undefined) setError(res.error)
      else { onExtracted(res.result); setLink('') }
    } catch {
      setError('Something went wrong. Check your connection and try again.')
    } finally {
      setLoading(false)
    }
  }

  if (!allowed) return null

  return (
    <div className="space-y-2">
      <label htmlFor={id} className="text-[11px] font-black uppercase tracking-[0.2em] text-muted-foreground flex items-center gap-2">
        <Link2 size={10} aria-hidden="true" /> Fill in from a roaster&apos;s link
      </label>
      <div className={`flex items-center rounded-2xl border transition-colors ${error ? 'bg-destructive/5 border-destructive/30' : 'bg-muted/50 border-border'}`}>
        {/* Not type="url": a half-typed link would then block saving the entry. */}
        <input
          id={id}
          type="text"
          inputMode="url"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          maxLength={LINK_MAX_CHARS}
          value={link}
          readOnly={loading}
          onChange={e => { setLink(e.target.value); setError(null) }}
          onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); run() } }}
          placeholder="Paste the coffee's page"
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-error` : undefined}
          className="flex-1 min-w-0 rounded-2xl bg-transparent px-5 py-3 text-sm font-medium outline-none text-foreground placeholder:text-muted-foreground"
        />
        <button
          type="button"
          onClick={run}
          disabled={loading || !link.trim()}
          className="mr-1.5 shrink-0 flex items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-[11px] font-black uppercase tracking-widest text-primary-foreground active:scale-95 transition disabled:opacity-40"
        >
          {loading && <Loader2 size={12} className="animate-spin" aria-hidden="true" />}
          {loading ? 'Reading' : 'Fill in'}
        </button>
      </div>
      {error && (
        <p id={`${id}-error`} role="alert" className="flex items-start gap-2 px-1 text-sm text-destructive">
          <AlertCircle size={14} className="shrink-0 mt-0.5" aria-hidden="true" /> {error}
        </p>
      )}
    </div>
  )
}
