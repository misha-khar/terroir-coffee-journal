'use client'

import { useRouter } from 'next/navigation'

export default function TrainViewSelector({ currentView }: { currentView: 'new' | 'history' }) {
  const router = useRouter()

  return (
    <div className="flex items-center gap-1 p-1 bg-zinc-100 rounded-2xl border border-zinc-100">
      <button
        type="button"
        onClick={() => router.push('/train')}
        className={`px-4 py-2 rounded-xl text-[11px] font-black uppercase tracking-widest transition-all ${
          currentView === 'new' ? 'bg-zinc-900 text-white shadow-md' : 'text-zinc-500 hover:text-zinc-700'
        }`}
      >
        New Session
      </button>
      <button
        type="button"
        onClick={() => router.push('/train?view=history')}
        className={`px-4 py-2 rounded-xl text-[11px] font-black uppercase tracking-widest transition-all ${
          currentView === 'history' ? 'bg-zinc-900 text-white shadow-md' : 'text-zinc-500 hover:text-zinc-700'
        }`}
      >
        History
      </button>
    </div>
  )
}
