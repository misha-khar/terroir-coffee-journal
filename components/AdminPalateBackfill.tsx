'use client'

import { useRef, useState } from 'react'
import { Loader2, Sparkles } from 'lucide-react'
import { backfillPalateProfiles, type BackfillResult } from '@/app/actions/palate-admin'

export default function AdminPalateBackfill() {
  const [running, setRunning] = useState(false)
  const [totals, setTotals] = useState<Omit<BackfillResult, 'remaining' | 'error'> | null>(null)
  const [message, setMessage] = useState<string | null>(null)
  const stopRef = useRef(false)

  async function run() {
    if (running) return
    setRunning(true); setMessage(null); stopRef.current = false
    const sum = { built: 0, upToDate: 0, notEnough: 0, failed: 0 }
    setTotals(sum)
    // Each call builds a couple of profiles; keep going until none remain.
    // upToDate/notEnough are recounted every pass, so keep the latest pass's.
    for (let pass = 0; pass < 50 && !stopRef.current; pass++) {
      let r: BackfillResult
      try { r = await backfillPalateProfiles() } catch { setMessage('Request failed — try again.'); break }
      if (r.error) { setMessage(r.error); break }
      sum.built += r.built; sum.failed += r.failed; sum.upToDate = r.upToDate; sum.notEnough = r.notEnough
      setTotals({ ...sum })
      if (r.remaining === 0) { setMessage('Done.'); break }
      if (r.built === 0 && r.failed > 0) { setMessage('Stopped: builds are failing. Check the logs and try again.'); break }
    }
    setRunning(false)
  }

  return (
    <div className="rounded-[2rem] border border-zinc-100 bg-white px-6 py-5 shadow-sm flex flex-wrap items-center justify-between gap-4">
      <div className="space-y-1">
        <p className="text-[10px] font-black uppercase tracking-[0.2em] text-zinc-900 flex items-center gap-2"><Sparkles size={12} /> Palate profiles</p>
        <p className="text-[9px] font-bold text-zinc-400">
          {totals
            ? `${totals.built} built · ${totals.upToDate} already up to date · ${totals.notEnough} need more ratings${totals.failed ? ` · ${totals.failed} failed` : ''}`
            : 'Build or refresh profiles for everyone with 3+ rated coffees. Profiles also build on their own when used.'}
        </p>
        {message && <p className="text-[9px] font-bold text-zinc-500" role="status">{message}</p>}
      </div>
      <button
        type="button"
        onClick={run}
        disabled={running}
        className="flex items-center gap-2 px-5 py-3 rounded-2xl bg-zinc-900 text-white text-[9px] font-black uppercase tracking-widest hover:bg-zinc-700 transition-all disabled:opacity-50"
      >
        {running ? <><Loader2 size={12} className="animate-spin" /> Building…</> : 'Build profiles'}
      </button>
    </div>
  )
}
