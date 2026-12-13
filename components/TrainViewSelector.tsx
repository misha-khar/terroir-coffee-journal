'use client'

import { useRouter } from 'next/navigation'

type View = 'new' | 'history' | 'dial-in'

const TABS: { view: View; label: string; href: string }[] = [
  { view: 'new', label: 'New Session', href: '/train' },
  { view: 'history', label: 'History', href: '/train?view=history' },
  { view: 'dial-in', label: 'Dial-in', href: '/train?view=dial-in' },
]

/** Train tabs. Dial-in is admin-only: the page decides and passes showDialIn. */
export default function TrainViewSelector({ currentView, showDialIn = false }: { currentView: View; showDialIn?: boolean }) {
  const router = useRouter()

  return (
    <div className="flex items-center gap-1 p-1 bg-zinc-100 rounded-2xl border border-zinc-100">
      {TABS.filter(t => t.view !== 'dial-in' || showDialIn).map(t => (
        <button
          key={t.view}
          type="button"
          aria-current={currentView === t.view ? 'page' : undefined}
          onClick={() => router.push(t.href)}
          className={`px-2.5 sm:px-4 py-2 rounded-xl text-[11px] font-black uppercase tracking-wider sm:tracking-widest whitespace-nowrap transition-all ${
            currentView === t.view ? 'bg-zinc-900 text-white shadow-md' : 'text-zinc-600 hover:text-zinc-800'
          }`}
        >
          {t.label}
        </button>
      ))}
    </div>
  )
}
