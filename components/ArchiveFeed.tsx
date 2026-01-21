'use client'

import { useState, useMemo } from 'react'
import { CoffeeLog } from '@/app/(journal)/dashboard/page'
import LogEntryForm from './LogEntryForm'
import CoffeeViewCard from './CoffeeViewCard'
import { 
  Globe, MapPin, Heart, ChevronRight, 
  Search, SlidersHorizontal, X, Filter,
  CheckCircle2, RotateCcw 
} from 'lucide-react'

// --- FUZZY MATCH UTILITY ---
// Checks if the search term is close enough to the target string (Levenshtein distance)
function fuzzyMatch(term: string, target: string) {
  const s1 = term.toLowerCase().trim()
  const s2 = (target || '').toLowerCase().trim()
  
  // Direct match or substring
  if (s2.includes(s1)) return true
  
  // Levenshtein distance for typos
  const distance = (a: string, b: string) => {
    const matrix = Array.from({ length: a.length + 1 }, (_, i) => [i])
    for (let j = 1; j <= b.length; j++) matrix[0][j] = j
    for (let i = 1; i <= a.length; i++) {
      for (let j = 1; j <= b.length; j++) {
        const cost = a[i - 1] === b[j - 1] ? 0 : 1
        matrix[i][j] = Math.min(matrix[i - 1][j] + 1, matrix[i][j - 1] + 1, matrix[i - 1][j - 1] + cost)
      }
    }
    return matrix[a.length][b.length]
  }

  // Allow 1 typo for short terms, 2 for longer terms
  const threshold = s1.length > 5 ? 2 : 1
  return distance(s1, s2) <= threshold
}

export default function ArchiveFeed({ initialLogs = [], experienceLevel }: { initialLogs: CoffeeLog[], experienceLevel: string }) {
  const [viewingLog, setViewingLog] = useState<CoffeeLog | null>(null)
  const [editingLog, setEditingLog] = useState<CoffeeLog | null>(null)
  const [isFilterOpen, setIsFilterOpen] = useState(false)
  
  // --- FILTER STATES ---
  const [searchTerm, setSearchTerm] = useState('')
  const [selectedRoasters, setSelectedRoasters] = useState<string[]>([])
  const [selectedProcesses, setSelectedProcesses] = useState<string[]>([])
  const [selectedCountries, setSelectedCountries] = useState<string[]>([])

  const isIntermediate = ['Intermediate', 'Advanced', 'Barista'].includes(experienceLevel)

  // --- DERIVED DATA ---
  const roasterOptions = useMemo(() => Array.from(new Set(initialLogs.map(l => l.roaster_name))).sort(), [initialLogs])
  const processOptions = useMemo(() => Array.from(new Set(initialLogs.map(l => l.metadata?.process).filter(Boolean) as string[])).sort(), [initialLogs])
  const countryOptions = useMemo(() => Array.from(new Set(initialLogs.map(l => l.origin_country))).sort(), [initialLogs])
  const cafeList = useMemo(() => Array.from(new Set(initialLogs.map(l => l.cafe_name).filter(Boolean) as string[])).sort(), [initialLogs])

  // --- FILTERING LOGIC ---
  const filteredLogs = initialLogs.filter(log => {
    const matchesSearch = !searchTerm || 
      fuzzyMatch(searchTerm, log.coffee_name || '') || 
      fuzzyMatch(searchTerm, log.roaster_name) ||
      fuzzyMatch(searchTerm, log.origin_country)

    const matchesRoaster = selectedRoasters.length === 0 || selectedRoasters.includes(log.roaster_name)
    const matchesProcess = selectedProcesses.length === 0 || selectedProcesses.includes(log.metadata?.process || '')
    const matchesCountry = selectedCountries.length === 0 || selectedCountries.includes(log.origin_country)

    return matchesSearch && matchesRoaster && matchesProcess && matchesCountry
  })

  const toggleSelection = (list: string[], setList: (v: string[]) => void, value: string) => {
    setList(list.includes(value) ? list.filter(i => i !== value) : [...list, value])
  }

  const resetFilters = () => {
    setSearchTerm('')
    setSelectedRoasters([])
    setSelectedProcesses([])
    setSelectedCountries([])
  }

  const activeFilterCount = selectedRoasters.length + selectedProcesses.length + selectedCountries.length

  return (
    <div className="space-y-6">
      {/* --- TOP CONTROL BAR --- */}
      <div className="flex flex-col md:flex-row gap-4">
        <div className="relative flex-1">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-zinc-300" size={18} />
          <input 
            type="text"
            placeholder="Search by name, roaster, or origin..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full bg-white border border-zinc-100 rounded-2xl py-4 pl-12 pr-4 text-sm font-bold focus:outline-none focus:border-zinc-900 focus:ring-1 focus:ring-zinc-900 transition-all"
          />
        </div>
        <button 
          onClick={() => setIsFilterOpen(!isFilterOpen)}
          className={`flex items-center justify-center gap-2 px-6 py-4 rounded-2xl border font-black uppercase text-[10px] tracking-widest transition-all ${isFilterOpen ? 'bg-zinc-900 border-zinc-900 text-white shadow-xl' : 'bg-white border-zinc-100 text-zinc-400 hover:border-zinc-900 hover:text-zinc-900'}`}
        >
          <SlidersHorizontal size={16} />
          Filters {activeFilterCount > 0 && `(${activeFilterCount})`}
        </button>
      </div>

      {/* --- REWORKED FILTER PANEL --- */}
      {isFilterOpen && (
        <div className="bg-white border border-zinc-100 rounded-[2.5rem] p-8 shadow-sm animate-in fade-in slide-in-from-top-4 duration-300">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {/* Category: Roasters */}
            <div className="space-y-4">
              <h4 className="text-[10px] font-black uppercase tracking-[0.2em] text-zinc-300 flex items-center gap-2">
                <MapPin size={12} /> Roasters
              </h4>
              <div className="flex flex-wrap gap-2 max-h-40 overflow-y-auto pr-2 custom-scrollbar">
                {roasterOptions.map(r => (
                  <button
                    key={r}
                    onClick={() => toggleSelection(selectedRoasters, setSelectedRoasters, r)}
                    className={`px-3 py-1.5 rounded-full text-[9px] font-black uppercase tracking-tighter border transition-all ${selectedRoasters.includes(r) ? 'bg-zinc-900 border-zinc-900 text-white' : 'bg-zinc-50 border-transparent text-zinc-400 hover:bg-zinc-100'}`}
                  >
                    {r}
                  </button>
                ))}
              </div>
            </div>

            {/* Category: Process */}
            <div className="space-y-4">
              <h4 className="text-[10px] font-black uppercase tracking-[0.2em] text-zinc-300 flex items-center gap-2">
                <Filter size={12} /> Process
              </h4>
              <div className="flex flex-wrap gap-2">
                {processOptions.map(p => (
                  <button
                    key={p}
                    onClick={() => toggleSelection(selectedProcesses, setSelectedProcesses, p)}
                    className={`px-3 py-1.5 rounded-full text-[9px] font-black uppercase tracking-tighter border transition-all ${selectedProcesses.includes(p) ? 'bg-zinc-900 border-zinc-900 text-white' : 'bg-zinc-50 border-transparent text-zinc-400 hover:bg-zinc-100'}`}
                  >
                    {p}
                  </button>
                ))}
              </div>
            </div>

            {/* Category: Country */}
            <div className="space-y-4">
              <h4 className="text-[10px] font-black uppercase tracking-[0.2em] text-zinc-300 flex items-center gap-2">
                <Globe size={12} /> Country
              </h4>
              <div className="flex flex-wrap gap-2 max-h-40 overflow-y-auto pr-2 custom-scrollbar">
                {countryOptions.map(c => (
                  <button
                    key={c}
                    onClick={() => toggleSelection(selectedCountries, setSelectedCountries, c)}
                    className={`px-3 py-1.5 rounded-full text-[9px] font-black uppercase tracking-tighter border transition-all ${selectedCountries.includes(c) ? 'bg-zinc-900 border-zinc-900 text-white' : 'bg-zinc-50 border-transparent text-zinc-400 hover:bg-zinc-100'}`}
                  >
                    {c}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="mt-8 pt-6 border-t border-zinc-50 flex justify-between items-center">
            <p className="text-[9px] font-bold text-zinc-300 uppercase tracking-widest">
              {filteredLogs.length} matches found
            </p>
            <button 
              onClick={resetFilters}
              className="flex items-center gap-2 text-[10px] font-black uppercase tracking-widest text-zinc-900 hover:text-red-500 transition-colors"
            >
              <RotateCcw size={14} /> Clear All
            </button>
          </div>
        </div>
      )}

      {/* --- RESULTS FEED --- */}
      <div className="space-y-4">
        {filteredLogs.length > 0 ? (
          filteredLogs.map((log) => (
            <div
              key={log.id}
              onClick={() => setViewingLog(log)}
              className="group flex flex-col md:flex-row md:items-center gap-6 p-6 md:p-10 bg-white border border-zinc-50 rounded-[2.5rem] hover:shadow-xl hover:border-zinc-200 active:scale-[0.99] transition-all duration-500 cursor-pointer"
            >
              {/* Date Column */}
              <div className="flex md:flex-col items-center md:items-start justify-between w-full md:w-24 md:border-r border-zinc-100 md:pr-6 shrink-0">
                <span className="text-xs font-black text-zinc-900 italic tracking-tighter">
                  {new Date(log.logged_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                </span>
                <span className="text-[9px] font-black uppercase tracking-widest text-zinc-300">{log.entry_type}</span>
              </div>

              {/* Identity Section */}
              <div className="flex-1 min-w-0">
                <div className="flex items-start gap-3 mb-1">
                  <h3 className="text-2xl md:text-3xl font-black italic uppercase tracking-tighter text-zinc-900 leading-[0.9] whitespace-normal break-words overflow-visible">
                    {log.coffee_name || log.roaster_name}
                  </h3>
                  {log.buy_again === 'Yes' && (
                    <Heart size={14} className="fill-red-500 text-red-500 shrink-0 mt-1.5 animate-pulse" />
                  )}
                </div>
                {log.coffee_name && <p className="text-[10px] font-black uppercase tracking-[0.2em] text-zinc-400 mb-3 italic">By {log.roaster_name}</p>}

                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[10px] font-bold text-zinc-400 uppercase tracking-widest italic">
                  <span className="flex items-center gap-1"><Globe size={10} /> {log.origin_country}</span>
                  {log.cafe_name && <span className="flex items-center gap-1 text-orange-400"><MapPin size={10} /> {log.cafe_name}</span>}
                  {isIntermediate && log.brewing_type && <span className="text-zinc-900 border-b border-zinc-900 leading-none">{log.brewing_type}</span>}
                </div>
              </div>

              {/* Rating & Action */}
              <div className="flex items-center justify-between md:justify-end gap-6 shrink-0 pt-4 md:pt-0 border-t md:border-none border-zinc-50">
                <div className="flex items-baseline gap-1">
                  <span className="text-4xl font-black italic tracking-tighter text-zinc-900">{log.rating}</span>
                  <span className="text-lg font-bold text-zinc-200">.0</span>
                </div>
                <div className="h-12 w-12 rounded-full bg-zinc-50 flex items-center justify-center text-zinc-200 group-hover:bg-zinc-900 group-hover:text-white transition-all shadow-sm">
                  <ChevronRight size={20} />
                </div>
              </div>
            </div>
          ))
        ) : (
          <div className="py-24 text-center bg-white border border-zinc-50 rounded-[3rem] border-dashed">
            <p className="text-[10px] font-black uppercase tracking-[0.4em] text-zinc-200 italic mb-4">Vault is empty for these parameters</p>
            <button onClick={resetFilters} className="text-[10px] font-black uppercase tracking-widest text-zinc-900 border-b-2 border-zinc-900 pb-1">Reset Search</button>
          </div>
        )}
      </div>

      {/* --- OVERLAYS --- */}
      {viewingLog && (
        <CoffeeViewCard
          log={viewingLog}
          experienceLevel={experienceLevel}
          onClose={() => setViewingLog(null)}
          onEdit={() => { setEditingLog(viewingLog); setViewingLog(null); }}
        />
      )}

      {editingLog && (
        <div className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-zinc-900/40 backdrop-blur-md p-4 animate-in fade-in duration-300">
          <LogEntryForm initialData={editingLog} roasterList={roasterOptions} cafeList={cafeList} experienceLevel={experienceLevel} onClose={() => setEditingLog(null)} />
        </div>
      )}
    </div>
  )
}