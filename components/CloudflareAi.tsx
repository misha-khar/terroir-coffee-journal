'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { setCloudflareAi } from '@/app/actions'
import { CLOUDFLARE_AI_MODES, type AiServiceStatus, type CloudflareAiMode } from '@/lib/ai-settings'

const LABELS: Record<CloudflareAiMode, string> = { off: 'Off', admins: 'Admins', everyone: 'Everyone' }
const INFO: Record<CloudflareAiMode, string> = {
  off: 'Scans and roaster clean-up use Gemini.',
  admins: 'Your scans and roaster clean-up try Cloudflare first, with Gemini as the backup. Everyone else uses Gemini.',
  everyone: 'All scans and roaster clean-up try Cloudflare first, with Gemini as the backup.',
}
const FEATURES = { scan: 'Scans', roaster: 'Clean-up' }
const SERVICES = { cloudflare: 'Cloudflare', gemini: 'Gemini' }

/** Admin setting: who gets Cloudflare for scans and roaster clean-up, and how it's doing. */
export default function CloudflareAi({ status }: { status: AiServiceStatus | null }) {
  const router = useRouter()
  const [saving, startSaving] = useTransition()
  const [error, setError] = useState<string | null>(null)

  if (!status) {
    return <p role="alert" className="rounded-2xl border border-amber-200 bg-amber-50 px-5 py-3 text-sm font-bold text-amber-900">Couldn&apos;t load the Cloudflare setting. Refresh to try again.</p>
  }

  function choose(mode: CloudflareAiMode) {
    setError(null)
    startSaving(async () => {
      try {
        const r = await setCloudflareAi(mode)
        if (r.error) setError(r.error)
        else router.refresh()
      } catch {
        setError("Couldn't reach the server. Please try again.")
      }
    })
  }

  return (
    <div className="rounded-[2rem] border border-zinc-100 bg-white px-6 py-5 shadow-sm space-y-4">
      <p id="cloudflare-ai" className="text-sm font-black uppercase italic tracking-tight text-zinc-900">Cloudflare AI</p>
      <div role="group" aria-labelledby="cloudflare-ai" aria-describedby="cloudflare-ai-info" className="grid grid-cols-3 gap-1 rounded-2xl bg-zinc-100 p-1">
        {CLOUDFLARE_AI_MODES.map(mode => (
          <button
            key={mode} type="button" aria-pressed={status.mode === mode}
            disabled={saving || (mode !== 'off' && !status.hasKeys)}
            onClick={() => { if (mode !== status.mode) choose(mode) }}
            className={`h-11 rounded-xl text-sm font-bold transition-colors disabled:opacity-50 ${status.mode === mode ? 'bg-zinc-900 text-white' : 'text-zinc-600 hover:text-zinc-900'}`}
          >
            {LABELS[mode]}
          </button>
        ))}
      </div>
      <p id="cloudflare-ai-info" className="text-sm text-zinc-600">
        {status.hasKeys ? INFO[status.mode] : 'Cloudflare’s keys aren’t set up in Vercel yet, so everything uses Gemini.'}
      </p>
      {status.week.length > 0 && (
        <div className="space-y-1 border-t border-zinc-100 pt-4">
          <p className="text-sm font-bold text-zinc-900">Last 7 days</p>
          <ul className="space-y-1 text-sm text-zinc-600">
            {status.week.map(r => (
              <li key={r.feature + r.service}>
                {FEATURES[r.feature]} on {SERVICES[r.service]}: {r.calls}
                {r.median_ms !== null && `, usually ${(r.median_ms / 1000).toFixed(1)}s`}
                {r.failed > 0 && <span className="font-bold text-amber-700">, {r.failed} failed</span>}
              </li>
            ))}
          </ul>
        </div>
      )}
      {error && <p role="alert" className="text-sm font-bold text-red-600">{error}</p>}
    </div>
  )
}
