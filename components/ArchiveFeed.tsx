'use client'

import { useState, useMemo, useCallback } from 'react'
import { CoffeeLog } from '@/app/(journal)/dashboard/page'
import ArchiveFilters, { FilterCriteria } from './ArchiveFilters'
import CoffeeViewCard from './CoffeeViewCard'
import LogEntryForm from './LogEntryForm'
import { 
  Globe, MapPin, Heart, ChevronRight, 
  AlignJustify, LayoutGrid, Maximize2, Filter 
} from 'lucide-react'

type DetailLevel = 'low' | 'medium' | 'high'

// Fuzzy match utility for search logic
function fuzzyMatch(term: string, target: string) {
  const s1 = term.toLowerCase().trim()
  const s2 = (target || '').toLowerCase().trim()
  if (s2.includes(s1)) return true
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
  return distance(s1, s2) <= (s1.length > 5 ? 2 : 1)
}

// FIX: Added userMetadata to the component props
export default function ArchiveFeed({ 
  initialLogs = [], 
  experienceLevel, 
  userMetadata 
}: { 
  initialLogs: CoffeeLog[], 
  experienceLevel: string,
  userMetadata: any 
}) {

  console.log("🧑‍💻 ArchiveFeed User Metadata:", userMetadata);
  const [viewingLog, setViewingLog] = useState<CoffeeLog | null>(null)
  const [editingLog, setEditingLog] = useState<CoffeeLog | null>(null)
  const [filters, setFilters] = useState<FilterCriteria | null>(null)

  const getDefaultDetail = (): DetailLevel => {
    if (experienceLevel === 'Barista') return 'high'
    if (experienceLevel === 'Home Pro') return 'medium'
    return 'low'
  }

  const [detailLevel, setDetailLevel] = useState<DetailLevel>(getDefaultDetail())

  const filterOptions = useMemo(() => ({
    roasters: Array.from(new Set(initialLogs.map(l => l.roaster_name))).sort(),
    processes: Array.from(new Set(initialLogs.map(l => l.metadata?.process).filter(Boolean) as string[])).sort(),
    countries: Array.from(new Set(initialLogs.map(l => l.origin_country))).sort(),
    cafeList: Array.from(new Set(initialLogs.map(l => l.cafe_name).filter(Boolean) as string[])).sort(),
  }), [initialLogs])

  const filteredLogs = useMemo(() => {
    if (!filters) return initialLogs
    return initialLogs.filter(log => {
      const matchesSearch = !filters.searchTerm || 
        fuzzyMatch(filters.searchTerm, log.coffee_name || '') || 
        fuzzyMatch(filters.searchTerm, log.roaster_name) ||
        fuzzyMatch(filters.searchTerm, log.origin_country)

      const flavorTerms = filters.flavorSearch.split(',').map(t => t.trim()).filter(Boolean)
      const matchesFlavors = flavorTerms.length === 0 || 
        log.flavor_notes.some(note => flavorTerms.some(term => fuzzyMatch(term, note)))

      const matchesRoaster = filters.selectedRoasters.length === 0 || filters.selectedRoasters.includes(log.roaster_name)
      const matchesProcess = filters.selectedProcesses.length === 0 || filters.selectedProcesses.includes(log.metadata?.process || '')
      const matchesCountry = filters.selectedCountries.length === 0 || filters.selectedCountries.includes(log.origin_country)

      return matchesSearch && matchesFlavors && matchesRoaster && matchesProcess && matchesCountry
    })
  }, [initialLogs, filters])

  const handleFilterChange = useCallback((newCriteria: FilterCriteria) => {
    setFilters(newCriteria)
  }, [])

  return (
    <div className="space-y-10">
      {/* Header with Integrated Detail Controls */}
      <header className="flex flex-col md:flex-row md:items-end justify-between gap-8 mb-16">
        <div className="space-y-2">
          <p className="text-[10px] font-black uppercase tracking-[0.4em] text-zinc-300">Archive Vault</p>
          <h1 className="text-5xl md:text-7xl font-black italic uppercase tracking-tighter leading-none">
            The<br />Shelf
          </h1>
        </div>

        {/* Detail Level Selector */}
        <div className="flex flex-col gap-3">
          <p className="text-[9px] font-black uppercase tracking-widest text-zinc-300 ml-1">View Density</p>
          <div className="flex items-center gap-1 p-1 bg-zinc-100/50 rounded-2xl w-fit">
            <button
              onClick={() => setDetailLevel('low')}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-[9px] font-black uppercase tracking-widest transition-all ${detailLevel === 'low' ? 'bg-zinc-900 text-white shadow-lg' : 'text-zinc-400 hover:text-zinc-900'}`}
              title="Compact list view"
            >
              <AlignJustify size={14} /> low
            </button>
            <button
              onClick={() => setDetailLevel('medium')}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-[9px] font-black uppercase tracking-widest transition-all ${detailLevel === 'medium' ? 'bg-zinc-900 text-white shadow-lg' : 'text-zinc-400 hover:text-zinc-900'}`}
              title="Balanced grid view"
            >
              <LayoutGrid size={14} /> med
            </button>
            <button
              onClick={() => setDetailLevel('high')}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-[9px] font-black uppercase tracking-widest transition-all ${detailLevel === 'high' ? 'bg-zinc-900 text-white shadow-lg' : 'text-zinc-400 hover:text-zinc-900'}`}
              title="Deep sensory view"
            >
              <Maximize2 size={14} /> high
            </button>
          </div>
        </div>
      </header>

      <ArchiveFilters 
        options={filterOptions} 
        onFilterChange={handleFilterChange} 
        activeMatchCount={filteredLogs.length}
      />

      {/* Adaptive Layout Grid */}
      <div className={`grid gap-4 ${detailLevel === 'high' ? 'grid-cols-1 md:grid-cols-2' : 'grid-cols-1'}`}>
        {filteredLogs.map((log) => (
          <div
            key={log.id}
            onClick={() => setViewingLog(log)}
            className={`group flex flex-col bg-white border border-zinc-50 rounded-[2.5rem] hover:shadow-xl hover:border-zinc-200 active:scale-[0.99] transition-all duration-500 cursor-pointer overflow-hidden ${detailLevel === 'low' ? 'p-6 py-4' : 'p-8 md:p-10'}`}
          >
            <div className="flex items-start justify-between w-full">
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-3 mb-1">
                  <h3 className={`${detailLevel === 'low' ? 'text-lg' : 'text-2xl md:text-3xl'} font-black italic uppercase tracking-tighter text-zinc-900 leading-[0.9] break-words`}>
                    {log.coffee_name || log.roaster_name}
                  </h3>
                  {log.buy_again === 'Yes' && <Heart size={detailLevel === 'low' ? 12 : 14} className="fill-red-500 text-red-500 shrink-0 animate-pulse" />}
                </div>
                
                {detailLevel !== 'low' && log.coffee_name && (
                  <p className="text-[10px] font-black uppercase tracking-[0.2em] text-zinc-400 mb-3 italic">By {log.roaster_name}</p>
                )}

                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[9px] font-bold text-zinc-400 uppercase tracking-widest italic">
                  <span className="flex items-center gap-1"><Globe size={10} /> {log.origin_country}</span>
                  {detailLevel === 'high' && log.metadata?.process && (
                     <span className="flex items-center gap-1"><Filter size={10} /> {log.metadata.process}</span>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-6 shrink-0 ml-4">
                <div className="flex items-baseline gap-1">
                  <span className={`${detailLevel === 'low' ? 'text-2xl' : 'text-4xl'} font-black italic tracking-tighter text-zinc-900`}>{log.rating}</span>
                  <span className={`${detailLevel === 'low' ? 'text-sm' : 'text-lg'} font-bold text-zinc-200`}>.0</span>
                </div>
                {detailLevel !== 'low' && (
                  <div className="h-10 w-10 rounded-full bg-zinc-50 flex items-center justify-center text-zinc-200 group-hover:bg-zinc-900 group-hover:text-white transition-all shadow-sm">
                    <ChevronRight size={18} />
                  </div>
                )}
              </div>
            </div>

            {/* High Detail Sensory Preview */}
            {detailLevel === 'high' && log.flavor_notes?.length > 0 && (
              <div className="mt-6 pt-6 border-t border-zinc-50">
                <div className="flex flex-wrap gap-2">
                  {log.flavor_notes.slice(0, 4).map((note, i) => (
                    <span key={i} className="px-2 py-1 bg-zinc-50 rounded-lg text-[8px] font-black uppercase tracking-widest text-zinc-400">
                      {note}
                    </span>
                  ))}
                  {log.flavor_notes.length > 4 && <span className="text-[8px] font-bold text-zinc-200 self-center">+{log.flavor_notes.length - 4} MORE</span>}
                </div>
              </div>
            )}
          </div>
        ))}
      </div>

      {/* Overlays for viewing/editing */}
      {viewingLog && <CoffeeViewCard log={viewingLog} experienceLevel={experienceLevel} onClose={() => setViewingLog(null)} onEdit={() => { setEditingLog(viewingLog); setViewingLog(null); }} />}
      
      {editingLog && (
        <div className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-zinc-900/40 backdrop-blur-md p-4 animate-in fade-in duration-300">
          <LogEntryForm 
            initialData={editingLog} 
            experienceLevel={experienceLevel} 
            userMetadata={userMetadata} // FIX: Pass metadata to the form
            onClose={() => setEditingLog(null)} 
          />
        </div>
      )}
    </div>
  )
}