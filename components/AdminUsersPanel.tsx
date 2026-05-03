'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { X, Zap } from 'lucide-react'
import { setUserTesterFlag } from '@/app/actions'

interface UserStat {
  id: string
  email: string
  name: string
  isTester: boolean
  entryCount: number
}

interface Props {
  users: UserStat[]
}

export default function AdminUsersPanel({ users }: Props) {
  const router = useRouter()
  const [selected, setSelected] = useState<UserStat | null>(null)
  const [localTester, setLocalTester] = useState(false)
  const [isPending, setIsPending] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)

  function openModal(u: UserStat) {
    setSelected(u)
    setLocalTester(u.isTester)
    setSaveError(null)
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
    fd.append('is_tester', String(localTester))

    const result = await setUserTesterFlag(fd)

    if (result?.error) {
      setSaveError('Failed to save. Please try again.')
      setIsPending(false)
      return
    }

    router.refresh()
    setSelected(null)
    setIsPending(false)
  }

  const isDirty = selected !== null && localTester !== selected.isTester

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
                  {u.isTester && (
                    <span className="bg-zinc-900 text-white text-[7px] font-black px-2 py-0.5 rounded-full uppercase tracking-[0.1em] flex items-center gap-1">
                      <Zap size={8} className="fill-white" /> AI
                    </span>
                  )}
                </div>
                <p className="text-[10px] font-bold text-zinc-400 font-mono">{u.email}</p>
              </div>
              <div className="text-right">
                <span className="text-2xl font-black italic tracking-tighter text-zinc-900">{u.entryCount}</span>
                <p className="text-[8px] font-black uppercase tracking-widest text-zinc-300">Entries</p>
              </div>
            </button>
          ))
        ) : (
          <div className="p-16 text-center text-[10px] font-black uppercase tracking-widest text-zinc-300 italic">No users yet.</div>
        )}
      </div>

      {/* Modal */}
      {selected && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 backdrop-blur-sm p-4 animate-in fade-in duration-200"
          onClick={closeModal}
        >
          <div
            className="w-full max-w-sm rounded-[2.5rem] bg-white shadow-2xl border border-zinc-100 overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="flex items-center justify-between px-8 pt-8 pb-4">
              <p className="text-[9px] font-black uppercase tracking-[0.3em] text-zinc-400 italic">User Access</p>
              <button
                onClick={closeModal}
                disabled={isPending}
                className="h-8 w-8 rounded-full bg-zinc-100 flex items-center justify-center text-zinc-400 hover:bg-zinc-200 hover:text-zinc-700 transition-all disabled:opacity-50"
              >
                <X size={14} />
              </button>
            </div>

            <div className="px-8 pb-8 space-y-8">
              {/* User identity */}
              <div className="space-y-1">
                <p className="text-xl font-black italic uppercase tracking-tight text-zinc-900">{selected.name}</p>
                <p className="text-[10px] font-bold text-zinc-400 font-mono">{selected.email}</p>
                <p className="text-[9px] font-bold text-zinc-300 uppercase tracking-widest">{selected.entryCount} entries</p>
              </div>

              {/* AI access toggle */}
              <div className="p-6 rounded-[1.5rem] border border-zinc-100 bg-zinc-50 flex items-center justify-between gap-4">
                <div className="space-y-0.5">
                  <p className="text-[10px] font-black uppercase tracking-widest text-zinc-900 flex items-center gap-1.5">
                    <Zap size={11} /> AI Access
                  </p>
                  <p className="text-[9px] text-zinc-400 font-bold">
                    {localTester ? 'Access granted' : 'No access'}
                  </p>
                </div>
                <button
                  onClick={() => setLocalTester(v => !v)}
                  disabled={isPending}
                  aria-label={localTester ? 'Revoke AI access' : 'Grant AI access'}
                  className={`relative h-7 w-12 rounded-full transition-colors duration-200 focus:outline-none disabled:opacity-50 ${
                    localTester ? 'bg-zinc-900' : 'bg-zinc-200'
                  }`}
                >
                  <span
                    className={`absolute top-0.5 left-0.5 h-6 w-6 rounded-full bg-white shadow-sm transition-transform duration-200 ${
                      localTester ? 'translate-x-5' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>

              {/* Error */}
              {saveError && (
                <p className="text-[9px] font-bold text-red-500 uppercase tracking-widest text-center">{saveError}</p>
              )}

              {/* Actions */}
              <div className="flex gap-3">
                <button
                  onClick={closeModal}
                  disabled={isPending}
                  className="flex-1 py-3 rounded-2xl border border-zinc-200 text-[9px] font-black uppercase tracking-widest text-zinc-500 hover:bg-zinc-50 active:scale-95 transition-all disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  onClick={handleSave}
                  disabled={isPending || !isDirty}
                  className="flex-1 py-3 rounded-2xl bg-zinc-900 text-white text-[9px] font-black uppercase tracking-widest hover:bg-zinc-700 active:scale-95 transition-all shadow-md disabled:opacity-40"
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
