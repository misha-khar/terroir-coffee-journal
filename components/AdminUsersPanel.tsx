'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { setUserTesterFlag } from '@/app/actions'
import { X } from 'lucide-react'

interface UserStat {
  id: string
  email: string
  name: string
  isTester: boolean
  entryCount: number
  approved: boolean
  waitlistIgnored: boolean
}

interface Props {
  users: UserStat[]
}

function UserModal({ user, onClose }: { user: UserStat; onClose: () => void }) {
  const router = useRouter()
  const [localTester, setLocalTester] = useState(user.isTester)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const isDirty = localTester !== user.isTester

  async function handleSave() {
    setSaving(true)
    setError(null)
    const fd = new FormData()
    fd.append('user_id', user.id)
    fd.append('is_tester', String(localTester))
    const result = await setUserTesterFlag(fd)
    if (result?.error) {
      setError(result.error)
      setSaving(false)
    } else {
      router.refresh()
      onClose()
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm px-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-sm bg-white rounded-[2.5rem] border border-zinc-100 shadow-2xl p-8 space-y-6"
        onClick={e => e.stopPropagation()}
      >
        <div className="flex items-start justify-between">
          <div className="space-y-0.5 min-w-0 pr-4">
            <p className="text-sm font-black italic uppercase tracking-tight text-zinc-900 truncate">{user.name}</p>
            <p className="text-[10px] font-bold text-zinc-400 font-mono truncate">{user.email}</p>
            <p className="text-[10px] font-bold text-zinc-300 uppercase tracking-widest">{user.entryCount} entries</p>
          </div>
          <button
            onClick={onClose}
            className="h-8 w-8 flex items-center justify-center rounded-xl bg-zinc-100 text-zinc-400 hover:bg-zinc-200 hover:text-zinc-700 shrink-0 transition-all"
          >
            <X size={14} />
          </button>
        </div>

        <div className="rounded-2xl border border-zinc-100 bg-zinc-50 px-5 py-4 flex items-center justify-between">
          <div className="space-y-0.5">
            <p className="text-[10px] font-black uppercase tracking-widest text-zinc-900">AI Access</p>
            <p className="text-[9px] font-bold text-zinc-400 uppercase tracking-wider">Beta tester flag</p>
          </div>
          <button
            onClick={() => setLocalTester(v => !v)}
            className={`relative w-12 h-6 rounded-full transition-all duration-200 ${localTester ? 'bg-zinc-900' : 'bg-zinc-200'}`}
          >
            <span className={`absolute top-0.5 left-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform duration-200 ${localTester ? 'translate-x-6' : 'translate-x-0'}`} />
          </button>
        </div>

        {error && (
          <p className="text-[10px] font-black uppercase tracking-widest text-red-400 text-center">{error}</p>
        )}

        <div className="flex gap-3">
          <button
            onClick={onClose}
            className="flex-1 py-3 rounded-2xl border border-zinc-200 text-[10px] font-black uppercase tracking-widest text-zinc-400 hover:bg-zinc-50 transition-all"
          >
            Cancel
          </button>
          <button
            onClick={handleSave}
            disabled={!isDirty || saving}
            className="flex-1 py-3 rounded-2xl bg-zinc-900 text-white text-[10px] font-black uppercase tracking-widest hover:bg-zinc-700 active:scale-95 transition-all disabled:opacity-30 shadow-md"
          >
            {saving ? 'Saving…' : 'Save'}
          </button>
        </div>
      </div>
    </div>
  )
}

export default function AdminUsersPanel({ users }: Props) {
  const [selectedUser, setSelectedUser] = useState<UserStat | null>(null)

  return (
    <>
      <div className="rounded-[2.5rem] border border-zinc-100 bg-white overflow-hidden shadow-sm">
        {users.length > 0 ? (
          users.map(u => (
            <button
              key={u.id}
              onClick={() => setSelectedUser(u)}
              className="w-full px-8 py-6 border-b border-zinc-50 last:border-0 flex items-center justify-between hover:bg-zinc-50/50 transition-colors text-left"
            >
              <div className="space-y-0.5 min-w-0">
                <span className="text-sm font-black uppercase italic tracking-tight text-zinc-900 block truncate">{u.name}</span>
                <p className="text-[10px] font-bold text-zinc-400 font-mono truncate">{u.email}</p>
              </div>
              <div className="flex items-center gap-3 shrink-0 ml-4">
                {u.isTester && (
                  <span className="text-[8px] font-black uppercase tracking-widest bg-indigo-50 text-indigo-600 px-2 py-0.5 rounded-full">AI</span>
                )}
                <span className="text-[10px] font-black text-zinc-300 tabular-nums">{u.entryCount}</span>
              </div>
            </button>
          ))
        ) : (
          <div className="p-16 text-center text-[10px] font-black uppercase tracking-widest text-zinc-300 italic">No users yet.</div>
        )}
      </div>

      {selectedUser && (
        <UserModal user={selectedUser} onClose={() => setSelectedUser(null)} />
      )}
    </>
  )
}
