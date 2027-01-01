'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { X, Zap, FlaskConical, ShieldCheck, Check, Hand, Ban } from 'lucide-react'
import { setUserAccessTier, setUserBlocked } from '@/app/actions'
import { ACCESS_TIER, ACCESS_TIERS, ACCESS_TIER_LABEL, type AccessTier } from '@/lib/access'

const TIER_DESCRIPTION: Record<AccessTier, string> = {
  0: 'Logging, photo scan, share codes, past entries, stats',
  1: 'Adds AI insights & recs and the Train section',
  2: 'Adds features in testing: voice logging, comparisons, “Will I like it?”, Brew Buddy',
}

interface UserStat {
  id: string
  email: string
  name: string
  accessTier: AccessTier
  isAdmin: boolean
  blocked: boolean
  aiRequestedAt: string | null
  entryCount: number
}

interface Props {
  users: UserStat[]
}

export default function AdminUsersPanel({ users }: Props) {
  const router = useRouter()
  const [selected, setSelected] = useState<UserStat | null>(null)
  const [localTier, setLocalTier] = useState<AccessTier>(ACCESS_TIER.GLOBAL)
  const [isPending, setIsPending] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)
  const [confirmBlock, setConfirmBlock] = useState(false)

  function openModal(u: UserStat) {
    setSelected(u)
    setLocalTier(u.accessTier)
    setSaveError(null)
    setConfirmBlock(false)
  }

  function closeModal() {
    if (isPending) return
    setSelected(null)
    setSaveError(null)
  }

  async function handleSave() {
    if (!selected || isPending) return
    setIsPending(true)
    setSaveError(null)

    const fd = new FormData()
    fd.append('user_id', selected.id)
    fd.append('access_tier', String(localTier))

    const result = await setUserAccessTier(fd)

    if (result?.error) {
      setSaveError('Failed to save. Please try again.')
      setIsPending(false)
      return
    }

    router.refresh()
    setSelected(null)
    setIsPending(false)
  }

  async function handleBlock(blocked: boolean) {
    if (!selected || isPending) return
    setIsPending(true)
    setSaveError(null)
    try {
      const result = await setUserBlocked(selected.id, blocked)
      if (result.error) setSaveError(result.error)
      else {
        router.refresh()
        setSelected(null)
      }
    } catch {
      setSaveError("Couldn't reach the server. Please try again.")
    }
    setIsPending(false)
  }

  const isDirty = selected !== null && localTier !== selected.accessTier

  return (
    <>
      <div className="rounded-[2.5rem] border border-zinc-100 bg-white overflow-hidden shadow-sm">
        {users.length > 0 ? (
          users.map((u) => (
            <button
              key={u.id}
              onClick={() => openModal(u)}
              className="w-full px-8 py-6 border-b border-zinc-50 last:border-0 flex justify-between items-center hover:bg-zinc-50/60 active:bg-zinc-100 transition-colors text-left"
            >
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-black uppercase italic tracking-tight text-zinc-900">{u.name}</span>
                  {u.blocked && (
                    <span className="bg-red-100 text-red-800 text-[11px] font-black px-2 py-0.5 rounded-full uppercase tracking-[0.1em] flex items-center gap-1">
                      <Ban size={8} /> Blocked
                    </span>
                  )}
                  {u.aiRequestedAt && u.accessTier === ACCESS_TIER.GLOBAL && !u.isAdmin && (
                    <span className="bg-amber-100 text-amber-800 text-[11px] font-black px-2 py-0.5 rounded-full uppercase tracking-[0.1em] flex items-center gap-1">
                      <Hand size={8} /> Requested AI
                    </span>
                  )}
                  {u.isAdmin && (
                    <span className="bg-zinc-900 text-white text-[11px] font-black px-2 py-0.5 rounded-full uppercase tracking-[0.1em] flex items-center gap-1">
                      <ShieldCheck size={8} /> Admin
                    </span>
                  )}
                  {u.accessTier === ACCESS_TIER.ADVANCED && (
                    <span className="bg-zinc-900 text-white text-[11px] font-black px-2 py-0.5 rounded-full uppercase tracking-[0.1em] flex items-center gap-1">
                      <Zap size={8} className="fill-white" /> AI
                    </span>
                  )}
                  {u.accessTier === ACCESS_TIER.BETA && (
                    <span className="bg-zinc-900 text-white text-[11px] font-black px-2 py-0.5 rounded-full uppercase tracking-[0.1em] flex items-center gap-1">
                      <FlaskConical size={8} /> Beta
                    </span>
                  )}
                </div>
                <p className="text-[11px] font-bold text-zinc-500 font-mono">{u.email}</p>
              </div>
              <div className="text-right">
                <span className="text-2xl font-black italic tracking-tighter text-zinc-900">{u.entryCount}</span>
                <p className="text-[11px] font-black uppercase tracking-widest text-zinc-500">Entries</p>
              </div>
            </button>
          ))
        ) : (
          <div className="p-16 text-center text-[11px] font-black uppercase tracking-widest text-zinc-500 italic">No users yet.</div>
        )}
      </div>

      {/* Modal */}
      {selected && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 backdrop-blur-sm panel animate-in fade-in duration-200"
          onClick={closeModal}
        >
          <div
            className="max-h-full w-full max-w-sm overflow-y-auto overscroll-contain rounded-[2.5rem] bg-white shadow-2xl border border-zinc-100"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="flex items-center justify-between px-8 pt-8 pb-4">
              <p className="text-[11px] font-black uppercase tracking-[0.3em] text-zinc-500 italic">User Access</p>
              <button
                onClick={closeModal}
                disabled={isPending}
                className="h-8 w-8 rounded-full bg-zinc-100 flex items-center justify-center text-zinc-600 hover:bg-zinc-200 hover:text-zinc-700 transition disabled:opacity-50"
              >
                <X size={14} />
              </button>
            </div>

            <div className="px-8 pb-8 space-y-8">
              {/* User identity */}
              <div className="space-y-1">
                <p className="text-xl font-black italic uppercase tracking-tight text-zinc-900">{selected.name}</p>
                <p className="text-[11px] font-bold text-zinc-500 font-mono">{selected.email}</p>
                <p className="text-[11px] font-bold text-zinc-500 uppercase tracking-widest">{selected.entryCount} entries</p>
              </div>

              {/* Access level */}
              <div className="space-y-2" role="radiogroup" aria-label="Access level">
                <p className="text-[11px] font-black uppercase tracking-[0.3em] text-zinc-500 italic">Access level</p>
                {ACCESS_TIERS.map((tier) => {
                  const active = localTier === tier
                  return (
                    <button
                      key={tier}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      disabled={isPending}
                      onClick={() => setLocalTier(tier)}
                      className={`w-full p-4 rounded-[1.25rem] border text-left flex items-start justify-between gap-3 transition-colors disabled:opacity-50 ${
                        active ? 'border-zinc-900 bg-zinc-900 text-white' : 'border-zinc-100 bg-zinc-50 text-zinc-900 hover:border-zinc-300'
                      }`}
                    >
                      <span className="space-y-0.5">
                        <span className="block text-[11px] font-black uppercase tracking-widest">{ACCESS_TIER_LABEL[tier]}</span>
                        <span className={`block text-[11px] font-bold ${active ? 'text-white/60' : 'text-zinc-600'}`}>{TIER_DESCRIPTION[tier]}</span>
                      </span>
                      {active && <Check size={14} className="shrink-0 mt-0.5" />}
                    </button>
                  )
                })}
                {selected.aiRequestedAt && selected.accessTier === ACCESS_TIER.GLOBAL && !selected.isAdmin && (
                  <p className="text-[11px] font-bold text-amber-700 flex items-center gap-1.5 pt-1">
                    <Hand size={11} /> Requested AI access on {new Date(selected.aiRequestedAt).toLocaleDateString()}. Choosing a higher level grants it.
                  </p>
                )}
                {selected.isAdmin && (
                  <p className="text-[11px] font-bold text-zinc-500 flex items-center gap-1.5 pt-1">
                    <ShieldCheck size={11} /> Admins have every feature, whatever their level.
                  </p>
                )}
              </div>

              {/* Error */}
              {saveError && (
                <p className="text-[11px] font-bold text-red-500 uppercase tracking-widest text-center">{saveError}</p>
              )}

              {/* Block */}
              {!selected.isAdmin && (selected.blocked || confirmBlock ? (
                <div className="space-y-3 rounded-[1.25rem] border border-red-200 bg-red-50 p-4">
                  <p className="text-sm font-bold text-red-900">
                    {selected.blocked
                      ? 'This account is blocked. Unblocking lets them back into their journal.'
                      : 'They lose access straight away and can’t sign up again with this email. Their journal is kept.'}
                  </p>
                  <div className="flex gap-3">
                    {!selected.blocked && (
                      <button type="button" disabled={isPending} onClick={() => setConfirmBlock(false)}
                        className="h-11 flex-1 rounded-xl border border-red-200 bg-white text-[11px] font-black uppercase tracking-widest text-zinc-700 disabled:opacity-50">
                        Keep
                      </button>
                    )}
                    <button type="button" disabled={isPending} onClick={() => handleBlock(!selected.blocked)}
                      className="h-11 flex-1 rounded-xl bg-red-700 text-[11px] font-black uppercase tracking-widest text-white hover:bg-red-800 disabled:opacity-50">
                      {selected.blocked ? 'Unblock' : 'Yes, block'}
                    </button>
                  </div>
                </div>
              ) : (
                <button type="button" disabled={isPending} onClick={() => setConfirmBlock(true)}
                  className="flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-red-200 text-[11px] font-black uppercase tracking-widest text-red-700 hover:bg-red-50 disabled:opacity-50">
                  <Ban size={12} /> Block this account
                </button>
              ))}

              {/* Actions */}
              <div className="flex gap-3">
                <button
                  onClick={closeModal}
                  disabled={isPending}
                  className="flex-1 py-3 rounded-2xl border border-zinc-200 text-[11px] font-black uppercase tracking-widest text-zinc-500 hover:bg-zinc-50 active:scale-95 transition disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  onClick={handleSave}
                  disabled={isPending || !isDirty}
                  className="flex-1 py-3 rounded-2xl bg-zinc-900 text-white text-[11px] font-black uppercase tracking-widest hover:bg-zinc-700 active:scale-95 transition shadow-md disabled:opacity-40"
                >
                  {isPending ? 'Saving…' : 'Save'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
