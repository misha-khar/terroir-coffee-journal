'use client'

import { useState, useEffect, useRef } from 'react'
import { searchCoffees } from '@/app/actions'
import { Search, X, Loader2, CheckCircle2 } from 'lucide-react'
import { Input } from '@/components/ui/input'

interface Coffee {
  id: string;
  coffee_name: string;
  roaster_name: string;
}

// Added 'name' prop to ensure the hidden input matches your Server Action
export default function CoffeeSearch({ side, name, onSelect }: { side: 'A' | 'B', name: string, onSelect: (coffee: Coffee | null) => void }) {
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<Coffee[]>([])
  const [selected, setSelected] = useState<Coffee | null>(null)
  const [isSearching, setIsSearching] = useState(false)
  const [isOpen, setIsOpen] = useState(false)
  const containerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const delayDebounceFn = setTimeout(async () => {
      if (query.length > 1 && !selected) {
        setIsSearching(true)
        const data = await searchCoffees(query)
        setResults(data)
        setIsOpen(true)
        setIsSearching(false)
      } else {
        setResults([])
      }
    }, 250)
    return () => clearTimeout(delayDebounceFn)
  }, [query, selected])

  const handleSelect = (coffee: Coffee) => {
    setSelected(coffee)
    // UI Update: Format the input text as "Name — Roaster"
    setQuery(`${coffee.coffee_name} — ${coffee.roaster_name}`)
    setIsOpen(false)
    onSelect(coffee)
  }

  const handleClear = () => {
    setSelected(null)
    setQuery('')
    onSelect(null)
  }

  return (
    <div className="relative space-y-2" ref={containerRef}>
      {/* CRITICAL: This 'name' must match your formData.get('coffee_a_id') or 'coffee_b_id' */}
      <input type="hidden" name={name} value={selected?.id || ''} />
      
      <div className="flex justify-between items-end px-1">
        <label className="text-[11px] font-black uppercase tracking-widest text-zinc-500 font-sans">Identity #{side}</label>
        {selected && (
          <span className="flex items-center gap-1 text-[11px] font-black text-green-600 uppercase tracking-tighter">
            <CheckCircle2 size={10} /> Verified
          </span>
        )}
      </div>
      
      <div className="relative">
        <div className="absolute left-4 top-1/2 -translate-y-1/2 text-zinc-500">
          {isSearching ? <Loader2 size={14} className="animate-spin" /> : <Search size={14} />}
        </div>
        
        <Input
          placeholder="Search prior entries..."
          value={query}
          autoComplete="off"
          onChange={(e) => {
            setQuery(e.target.value)
            if (selected) { setSelected(null); onSelect(null); }
          }}
          className={`placeholder:text-zinc-600 pl-11 h-14 rounded-2xl border-zinc-100 bg-zinc-50 font-bold text-sm transition-all ${
            selected ? 'border-zinc-900 bg-white ring-1 ring-zinc-900' : 'focus:ring-2 focus:ring-zinc-900'
          }`}
        />

        {selected && (
          <button type="button" onClick={handleClear} className="absolute right-3 top-1/2 -translate-y-1/2 p-1.5 bg-zinc-200 hover:bg-zinc-300 rounded-full">
            <X size={12} />
          </button>
        )}
      </div>

      {isOpen && results.length > 0 && (
        <div className="absolute z-50 w-full mt-2 bg-white border border-zinc-200 rounded-2xl shadow-2xl overflow-hidden">
          {results.map((coffee) => (
            <button
              key={coffee.id}
              type="button"
              onMouseDown={(e) => { e.preventDefault(); handleSelect(coffee); }}
              className="w-full px-5 py-4 text-left hover:bg-zinc-50 border-b border-zinc-50 last:border-0 flex flex-col transition-colors"
            >
              <span className="text-[11px] font-black uppercase tracking-tight text-zinc-900">{coffee.coffee_name}</span>
              <span className="text-[11px] text-zinc-500 font-bold uppercase italic">{coffee.roaster_name}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  )
}