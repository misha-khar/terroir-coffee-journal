'use client'

import { useState } from 'react'
import { X } from 'lucide-react'
import { approveUser, dismissWaitlistUser } from '@/app/actions'

interface PendingUser { id: string; name: string; email: string }
interface Notice { tone: 'info' | 'warn'; text: string; resend?: PendingUser }

export default function PendingUsers({ users }: { users: PendingUser[] }) {
  const [busy, setBusy] = useState<string | null>(null)
  const [notice, setNotice] = useState<Notice | null>(null)

  async function approve(u: PendingUser) {
    if (busy) return
    setBusy(u.id)
    setNotice(null)
    try {
      const r = await approveUser(u.id)
      if (!r.ok) setNotice({ tone: 'warn', text: r.error })
      else if (r.emailed) setNotice({ tone: 'info', text: `${u.email} is approved and has been emailed a sign-in link.` })
      // Approved people leave the list, so keep a way to try the email again.
      else setNotice({ tone: 'warn', text: `${u.email} is approved, but the email couldn't be sent. If they've confirmed their address, they can already sign in, so you could tell them yourself.`, resend: u })
    } catch {
      setNotice({ tone: 'warn', text: "Couldn't reach the server. Refresh to see whether they were approved." })
    }
    setBusy(null)
  }

  async function dismiss(u: PendingUser) {
    if (busy) return
    setBusy(u.id)
    setNotice(null)
    const fd = new FormData()
    fd.append('user_id', u.id)
    try { await dismissWaitlistUser(fd) }
    catch { setNotice({ tone: 'warn', text: "Couldn't dismiss them. Please try again." }) }
    setBusy(null)
  }

  return (
    <>
      {notice && (
        <div role={notice.tone === 'warn' ? 'alert' : 'status'} data-testid="approve-notice"
          className={`flex items-start justify-between gap-3 rounded-2xl border px-5 py-3 text-sm font-bold ${notice.tone === 'warn' ? 'border-amber-200 bg-amber-50 text-amber-900' : 'border-emerald-200 bg-emerald-50 text-emerald-900'}`}>
          <div className="min-w-0 space-y-2 break-words">
            <p>{notice.text}</p>
            {notice.resend && (
              <button type="button" disabled={busy !== null} onClick={() => approve(notice.resend!)} className="underline underline-offset-2 disabled:opacity-50">
                Send the email again
              </button>
            )}
          </div>
          <button type="button" onClick={() => setNotice(null)} aria-label="Close message" className="shrink-0 opacity-70 hover:opacity-100"><X size={16} /></button>
        </div>
      )}
      <div className="rounded-[2.5rem] border border-zinc-100 bg-white overflow-hidden shadow-sm">
        {users.length > 0 ? users.map(u => (
          <div key={u.id} className="px-8 py-6 border-b border-zinc-50 last:border-0 flex items-center gap-4 hover:bg-zinc-50/50 transition-colors">
            <div className="space-y-1 min-w-0 flex-1">
              <span className="text-sm font-black uppercase italic tracking-tight text-zinc-900 block truncate">{u.name}</span>
              <p className="text-[11px] font-bold text-zinc-500 font-mono truncate">{u.email}</p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button" title="Dismiss" aria-label={`Dismiss ${u.email}`} disabled={busy !== null} onClick={() => dismiss(u)}
                className="h-9 w-9 flex items-center justify-center rounded-xl bg-zinc-100 text-zinc-600 hover:bg-zinc-200 hover:text-zinc-700 active:scale-95 transition disabled:opacity-50"
              >
                <X size={14} />
              </button>
              <button
                type="button" aria-label={`Approve ${u.email}`} disabled={busy !== null} onClick={() => approve(u)}
                className="px-5 py-2.5 rounded-xl bg-zinc-900 text-white text-[11px] font-black uppercase tracking-widest hover:bg-zinc-700 active:scale-95 transition shadow-md disabled:opacity-50"
              >
                {busy === u.id ? 'Saving…' : 'Approve'}
              </button>
            </div>
          </div>
        )) : (
          <div className="p-16 text-center text-[11px] font-black uppercase tracking-widest text-zinc-500 italic">No pending requests.</div>
        )}
      </div>
    </>
  )
}
