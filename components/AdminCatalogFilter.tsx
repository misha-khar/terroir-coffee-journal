'use client'

import { useRouter, useSearchParams } from 'next/navigation'
import { useTransition, useEffect, useState } from 'react'

export default function AdminCatalogFilter({ 
  initialQuery, 
  initialSort 
}: { 
  initialQuery: string, 
  initialSort: string 
}) {
  const router = useRouter()
  const searchParams = useSearchParams()
  const [isPending, startTransition] = useTransition()
  const [inputValue, setInputValue] = useState(initialQuery)

  // Debounced Live Sync to prevent infinite request loops
  useEffect(() => {
    if (inputValue === initialQuery) return;

    const timer = setTimeout(() => {
      const params = new URLSearchParams(searchParams.toString())
      if (inputValue) params.set('q', inputValue)
      else params.delete('q')

      startTransition(() => {
        router.push(`/admin?${params.toString()}`, { scroll: false })
      })
    }, 400)

    return () => clearTimeout(timer)
  }, [inputValue, router, initialQuery, searchParams])

  const handleSortChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const params = new URLSearchParams(searchParams.toString())
    params.set('sort', e.target.value)
    router.push(`/admin?${params.toString()}`, { scroll: false })
  }

  return (
    <div className="flex items-center gap-2 w-full sm:w-auto">
      <div className="relative flex-1 sm:flex-initial">
        <input
          type="text"
          value={inputValue}
          onChange={(e) => setInputValue(e.target.value)}
          placeholder="Search roasts..."
          className={`placeholder:text-zinc-500 w-full sm:w-40 bg-white border border-zinc-100 rounded-lg px-3 py-1.5 text-[11px] font-bold uppercase tracking-widest focus:outline-none focus:ring-1 focus:ring-zinc-900 transition-opacity ${isPending ? 'opacity-50' : 'opacity-100'}`}
        />
      </div>
      <select 
        defaultValue={initialSort}
        onChange={handleSortChange}
        className="bg-white border border-zinc-100 rounded-lg px-2 py-1.5 text-[11px] font-bold uppercase tracking-widest focus:outline-none cursor-pointer h-[30px]"
      >
        <option value="total_logs">Most Logged</option>
        <option value="avg_rating">Top Rated</option>
      </select>
    </div>
  )
}