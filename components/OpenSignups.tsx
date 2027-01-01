'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { setOpenSignups, type SignupStatus } from '@/app/actions'

/** Admin switch: let new people straight in, or have them wait for approval. */
export default function OpenSignups({ status }: { status: SignupStatus | null }) {
  const router = useRouter()
  const [saving, startSaving] = useTransition()
  const [error, setError] = useState<string | null>(null)

  if (!status) {
    return <p role="alert" className="rounded-2xl border border-amber-200 bg-amber-50 px-5 py-3 text-sm font-bold text-amber-900">Couldn&apos;t load the sign-up setting. Refresh to try again.</p>
  }

  const full = status.joinedToday >= status.perDay
  function toggle() {
    setError(null)
    startSaving(async () => {
      try {
        const r = await setOpenSignups(!status!.open)
        if (r.error) setError(r.error)
        else router.refresh()
      } catch {
        setError("Couldn't reach the server. Please try again.")
      }
    })
  }

  return (
    <div className="rounded-[2rem] border border-zinc-100 bg-white px-6 py-5 shadow-sm space-y-3">
      <div className="flex items-center justify-between gap-4">
        <p id="open-signups" className="text-sm font-black uppercase italic tracking-tight text-zinc-900">Open sign-ups</p>
        <button
          type="button" role="switch" aria-checked={status.open} aria-labelledby="open-signups" aria-describedby="open-signups-info"
          disabled={saving} onClick={toggle}
          className="-m-2 shrink-0 p-2 disabled:opacity-50"
        >
          <span className={`flex h-8 w-14 items-center rounded-full p-1 transition-colors ${status.open ? 'bg-zinc-900' : 'bg-zinc-300'}`}>
            <span className={`h-6 w-6 rounded-full bg-white shadow transition-transform ${status.open ? 'translate-x-6' : ''}`} />
          </span>
        </button>
      </div>
      <p id="open-signups-info" className="text-sm text-zinc-600">
        {status.open
          ? <>New people get Standard access once they confirm their email, up to {status.perDay} a day. After that, they wait here for you.</>
          : <>Everyone who signs up waits here until you approve them.</>}
      </p>
      {status.open && (
        <p className={`text-sm font-bold ${full ? 'text-amber-700' : 'text-zinc-900'}`}>
          {status.joinedToday} of {status.perDay} joined in the last 24 hours{full ? '. New people are waiting for approval.' : ''}
        </p>
      )}
      {error && <p role="alert" className="text-sm font-bold text-red-600">{error}</p>}
    </div>
  )
}
