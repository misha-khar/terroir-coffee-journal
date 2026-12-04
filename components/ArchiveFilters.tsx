'use client'

import { useState, useEffect } from 'react'
import { 
  Search, SlidersHorizontal, MapPin, Filter, 
  Globe, Sparkles, RotateCcw, ChevronUp, ChevronDown, Heart
} from 'lucide-react'

// Define the shape of our filter state for the parent
export interface FilterCriteria {
  searchTerm: string
  flavorSearch: string
  selectedRoasters: string[]
  selectedProcesses: string[]
  selectedCountries: string[]
  favoritesOnly: boolean
}

interface ArchiveFiltersProps {
  options: {
    roasters: string[]
    processes: string[]
    countries: string[]
  }
  onFilterChange: (criteria: FilterCriteria) => void
  activeMatchCount: number
  /** How many coffees have a heart; the Favourites button shows only when there are some. */
  favoriteCount?: number
}

export default function ArchiveFilters({ options, onFilterChange, activeMatchCount, favoriteCount = 0 }: ArchiveFiltersProps) {
  const [isFilterOpen, setIsFilterOpen] = useState(false)
  
  // Internal Filter State
  const [searchTerm, setSearchTerm] = useState('')
  const [flavorSearch, setFlavorSearch] = useState('')
  const [selectedRoasters, setSelectedRoasters] = useState<string[]>([])
  const [selectedProcesses, setSelectedProcesses] = useState<string[]>([])
  const [selectedCountries, setSelectedCountries] = useState<string[]>([])
  const [favoritesOnly, setFavoritesOnly] = useState(false)

  // Notify parent whenever any internal state changes
  useEffect(() => {
    onFilterChange({
      searchTerm,
      flavorSearch,
      selectedRoasters,
      selectedProcesses,
      selectedCountries,
      favoritesOnly
    })
  }, [searchTerm, flavorSearch, selectedRoasters, selectedProcesses, selectedCountries, favoritesOnly, onFilterChange])

  const toggleSelection = (list: string[], setList: (v: string[]) => void, value: string) => {
    setList(list.includes(value) ? list.filter(i => i !== value) : [...list, value])
  }

  const resetFilters = () => {
    setSearchTerm('')
    setFlavorSearch('')
    setSelectedRoasters([])
    setSelectedProcesses([])
    setSelectedCountries([])
    setFavoritesOnly(false)
  }

  const activeCount = (searchTerm ? 1 : 0) + (flavorSearch ? 1 : 0) + 
                     selectedRoasters.length + selectedProcesses.length + selectedCountries.length +
                     (favoritesOnly ? 1 : 0)

  return (
    <section className="space-y-6">
      {/* Search Bar & Toggle */}
      <div className="flex flex-col md:flex-row gap-4">
        <div className="relative flex-1 group">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-zinc-300 group-focus-within:text-zinc-900 transition-colors" size={18} />
          <input 
            type="text"
            placeholder="Search name, roaster, or origin..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="placeholder:text-zinc-500 w-full bg-white border border-zinc-100 rounded-2xl py-4 pl-12 pr-4 text-sm font-bold focus:outline-none focus:border-zinc-900 transition-all"
          />
        </div>
        <div className="flex gap-3">
        {favoriteCount > 0 && (
          <button
            type="button"
            onClick={() => setFavoritesOnly(f => !f)}
            aria-pressed={favoritesOnly}
            title="Your top 10% of scores"
            className={`flex flex-1 md:flex-none min-w-0 items-center justify-center gap-2 px-4 py-4 rounded-2xl border font-black uppercase text-[11px] tracking-widest whitespace-nowrap transition-all ${favoritesOnly ? 'bg-zinc-900 border-zinc-900 text-white shadow-xl' : 'bg-white border-zinc-100 text-zinc-600 hover:border-zinc-900 hover:text-zinc-900'}`}
          >
            <Heart size={14} className="fill-red-500 text-red-500" />
            Favourites ({favoriteCount})
          </button>
        )}
        <button 
          onClick={() => setIsFilterOpen(!isFilterOpen)}
          className={`flex flex-1 md:flex-none min-w-0 items-center justify-center gap-2 px-4 py-4 rounded-2xl border font-black uppercase text-[11px] tracking-widest whitespace-nowrap transition-all ${isFilterOpen ? 'bg-zinc-900 border-zinc-900 text-white shadow-xl' : 'bg-white border-zinc-100 text-zinc-500 hover:border-zinc-900 hover:text-zinc-900'}`}
        >
          <SlidersHorizontal size={16} />
          Filters {activeCount > 0 && `(${activeCount})`}
          {isFilterOpen ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
        </button>
        </div>
      </div>

      {/* Expanded Filter Panel */}
      {isFilterOpen && (
        <div className="bg-white border border-zinc-100 rounded-[2.5rem] p-8 shadow-sm animate-in fade-in slide-in-from-top-4 duration-300 space-y-8">
          
          {/* Sensory Search */}
          <div className="space-y-3">
            <h4 className="text-[11px] font-black uppercase tracking-[0.2em] text-zinc-500 flex items-center gap-2">
              <Sparkles size={12} /> Sensory Search
            </h4>
            <input 
              type="text"
              placeholder="Search flavors (comma separated)..."
              value={flavorSearch}
              onChange={(e) => setFlavorSearch(e.target.value)}
              className="placeholder:text-zinc-600 w-full bg-zinc-50 border-none rounded-2xl px-5 py-3 text-[11px] font-black uppercase tracking-widest outline-none focus:bg-zinc-100 transition-colors"
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8 pt-4">
            {/* Roasters List */}
            <div className="space-y-4">
              <h4 className="text-[11px] font-black uppercase tracking-[0.2em] text-zinc-500 flex items-center gap-2">
                <MapPin size={12} /> Roasters
              </h4>
              <div className="flex flex-wrap gap-2 max-h-40 overflow-y-auto pr-2 custom-scrollbar">
                {options.roasters.map(r => (
                  <button
                    key={r}
                    onClick={() => toggleSelection(selectedRoasters, setSelectedRoasters, r)}
                    className={`px-3 py-1.5 rounded-full text-[11px] font-black uppercase tracking-tighter border transition-all ${selectedRoasters.includes(r) ? 'bg-zinc-900 border-zinc-900 text-white' : 'bg-zinc-50 border-transparent text-zinc-600 hover:bg-zinc-100'}`}
                  >
                    {r}
                  </button>
                ))}
              </div>
            </div>

            {/* Process List */}
            <div className="space-y-4">
              <h4 className="text-[11px] font-black uppercase tracking-[0.2em] text-zinc-500 flex items-center gap-2">
                <Filter size={12} /> Process
              </h4>
              <div className="flex flex-wrap gap-2">
                {options.processes.map(p => (
                  <button
                    key={p}
                    onClick={() => toggleSelection(selectedProcesses, setSelectedProcesses, p)}
                    className={`px-3 py-1.5 rounded-full text-[11px] font-black uppercase tracking-tighter border transition-all ${selectedProcesses.includes(p) ? 'bg-zinc-900 border-zinc-900 text-white' : 'bg-zinc-50 border-transparent text-zinc-600 hover:bg-zinc-100'}`}
                  >
                    {p}
                  </button>
                ))}
              </div>
            </div>

            {/* Country List */}
            <div className="space-y-4">
              <h4 className="text-[11px] font-black uppercase tracking-[0.2em] text-zinc-500 flex items-center gap-2">
                <Globe size={12} /> Country
              </h4>
              <div className="flex flex-wrap gap-2 max-h-40 overflow-y-auto pr-2 custom-scrollbar">
                {options.countries.map(c => (
                  <button
                    key={c}
                    onClick={() => toggleSelection(selectedCountries, setSelectedCountries, c)}
                    className={`px-3 py-1.5 rounded-full text-[11px] font-black uppercase tracking-tighter border transition-all ${selectedCountries.includes(c) ? 'bg-zinc-900 border-zinc-900 text-white' : 'bg-zinc-50 border-transparent text-zinc-600 hover:bg-zinc-100'}`}
                  >
                    {c}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="mt-8 pt-6 border-t border-zinc-50 flex justify-between items-center">
            <p className="text-[11px] font-bold text-zinc-500 uppercase tracking-widest">
              {activeMatchCount} matches found
            </p>
            <button 
              onClick={resetFilters}
              className="flex items-center gap-2 text-[11px] font-black uppercase tracking-widest text-zinc-900 hover:text-red-500 transition-colors"
            >
              <RotateCcw size={14} /> Reset Vault
            </button>
          </div>
        </div>
      )}
    </section>
  )
}