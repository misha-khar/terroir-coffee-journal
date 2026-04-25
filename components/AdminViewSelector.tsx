'use client'

import { useRouter, useSearchParams } from 'next/navigation'

const VIEWS = [
  { id: 'requests', label: 'Access Requests' },
  { id: 'users',    label: 'Active Discoverers' },
  { id: 'ai',       label: 'Neural Reconciliation' },
  { id: 'roasters', label: 'Roaster Management' },
  { id: 'catalog',  label: 'Global Trends' },
]

export default function AdminViewSelector({
  currentView,
  pendingCount,
}: {
  currentView: string
  pendingCount: number
}) {
  const router = useRouter()
  const searchParams = useSearchParams()

  const handleChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const next = e.target.value
    const params = new URLSearchParams(searchParams.toString())
    params.set('view', next)
    // Drop catalog-specific params when leaving that view
    if (next !== 'catalog') {
      params.delete('q')
      params.delete('sort')
    }
    router.push(`/admin?${params.toString()}`)
  }

  return (
    <div className="relative flex items-center gap-2">
      {pendingCount > 0 && (
        <span className="h-5 min-w-5 px-1.5 rounded-full bg-amber-500 text-white text-[9px] font-black flex items-center justify-center tabular-nums">
          {pendingCount}
        </span>
      )}
      <select
        value={currentView}
        onChange={handleChange}
        className="appearance-none bg-zinc-900 text-white text-[10px] font-black uppercase tracking-widest rounded-xl px-4 py-2 pr-8 focus:outline-none cursor-pointer"
        style={{ backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='10' height='6' viewBox='0 0 10 6'%3E%3Cpath d='M1 1l4 4 4-4' stroke='%23fff' stroke-width='1.5' fill='none' stroke-linecap='round'/%3E%3C/svg%3E")`, backgroundRepeat: 'no-repeat', backgroundPosition: 'right 12px center' }}
      >
        {VIEWS.map(v => (
          <option key={v.id} value={v.id}>
            {v.id === 'requests' && pendingCount > 0
              ? `${v.label} (${pendingCount})`
              : v.label}
          </option>
        ))}
      </select>
    </div>
  )
}
