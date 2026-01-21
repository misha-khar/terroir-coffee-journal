'use client'

import { useState, useMemo, useCallback } from 'react'
import ArchiveFilters, { FilterCriteria } from './ArchiveFilters'
import CoffeeViewCard from './CoffeeViewCard'
import LogEntryForm from './LogEntryForm'
import { 
  Globe, MapPin, Heart, ChevronRight, 
  AlignJustify, LayoutGrid, Maximize2, Filter as FilterIcon 
} from 'lucide-react'
import { fuzzyMatch } from '@/lib/utils'

// --- Interfaces ---
export interface CoffeeLog {
  id: string;
  coffee_name: string | null;
  roaster_name: string;
  origin_country: string;
  entry_type: string;
  cafe_name: string | null;
  brewing_type: string | null;
  logged_at: string;
  buy_again: string | null;
  rating: number;
  flavor_notes: string[];
  notes: string;
  metadata: {
    variety: string | null;
    elevation: string | null;
    process: string | null;
    caffeine: string;
  };
}

type DetailLevel = 'low' | 'medium' | 'high'

export default function ArchiveFeed({ initialLogs: rawLogs = [], experienceLevel }: { initialLogs: any[], experienceLevel: string }) {
  const [viewingLog, setViewingLog] = useState<CoffeeLog | null>(null)
  const [editingLog, setEditingLog] = useState<CoffeeLog | null>(null)
  const [filters, setFilters] = useState<FilterCriteria | null>(null)

  // 1. Transform raw logs into the strict CoffeeLog type once on load/update
  const initialLogs = useMemo<CoffeeLog[]>(() => {
    return rawLogs.map(log => ({
      ...log,
      flavor_notes: Array.isArray(log.flavor_notes) ? log.flavor_notes : [],
      notes: log.notes || '',
      metadata: {
        variety: log.metadata?.variety || null,
        elevation: log.metadata?.elevation || null,
        process: log.metadata?.process || null,
        caffeine: log.metadata?.caffeine || '4', 
      }
    }))
  }, [rawLogs])

  const getDefaultDetail = (): DetailLevel => {
    if (experienceLevel === 'Barista') return 'high'
    if (experienceLevel === 'Home Pro') return 'medium'
    return 'low'
  }

  const [detailLevel, setDetailLevel] = useState<DetailLevel>(getDefaultDetail())

  // 2. Generate filter options based on the available data
  const filterOptions = useMemo(() => ({
    roasters: Array.from(new Set(initialLogs.map(l => l.roaster_name))).sort(),
    processes: Array.from(new Set(initialLogs.map(l => l.metadata?.process).filter(Boolean) as string[])).sort(),
    countries: Array.from(new Set(initialLogs.map(l => l.origin_country))).sort(),
  }), [initialLogs])

  // 3. Core Filtering Logic
  const filteredLogs = useMemo(() => {
    if (!filters) return initialLogs

    return initialLogs.filter(log => {
      // Global Search: Name, Roaster, Origin, Cafe, and Notes
      const matchesSearch = !filters.searchTerm || 
        fuzzyMatch(filters.searchTerm, log.coffee_name || '') || 
        fuzzyMatch(filters.searchTerm, log.roaster_name) ||
        fuzzyMatch(filters.searchTerm, log.origin_country) ||
        fuzzyMatch(filters.searchTerm, log.cafe_name || '') ||
        fuzzyMatch(filters.searchTerm, log.notes)

      // Flavor Tag Search (Comma-separated)
      const flavorTerms = filters.flavorSearch.split(',').map(t => t.trim()).filter(Boolean)
      const matchesFlavors = flavorTerms.length === 0 || 
        log.flavor_notes.some(note => flavorTerms.some(term => fuzzyMatch(term, note)))

      // Category Dropdowns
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
      <header className="flex flex-col md:flex-row md:items-end justify-between gap-8 mb-16">
        <div className="space-y-2">
          <p className="text-[10px] font-black uppercase tracking-[0.4em] text-zinc-300">Archive Vault</p>
          <h1 className="text-5xl md:text-7xl font-black italic uppercase tracking-tighter leading-none">
            The<br />Shelf
          </h1>
        </div>

        <div className="flex flex-col gap-3">
          <p className="text-[9px] font-black uppercase tracking-widest text-zinc-300 ml-1">View Density</p>
          <div className="flex items-center gap-1 p-1 bg-zinc-100/50 rounded-2xl w-fit">
            {(['low', 'medium', 'high'] as DetailLevel[]).map((level) => (
              <button
                key={level}
                onClick={() => setDetailLevel(level)}
                className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-[9px] font-black uppercase tracking-widest transition-all ${detailLevel === level ? 'bg-zinc-900 text-white shadow-lg' : 'text-zinc-400 hover:text-zinc-900'}`}
              >
                {level === 'low' && <AlignJustify size={14} />}
                {level === 'medium' && <LayoutGrid size={14} />}
                {level === 'high' && <Maximize2 size={14} />}
                {level}
              </button>
            ))}
          </div>
        </div>
      </header>

      <ArchiveFilters 
        options={filterOptions} 
        onFilterChange={handleFilterChange} 
        activeMatchCount={filteredLogs.length}
      />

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
                
                {detailLevel !== 'low' && (
                   <p className="text-[10px] font-black uppercase tracking-[0.2em] text-zinc-400 mb-3 italic">
                     By {log.roaster_name}
                   </p>
                )}

                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[9px] font-bold text-zinc-400 uppercase tracking-widest italic">
                  <span className="flex items-center gap-1"><Globe size={10} /> {log.origin_country}</span>
                  {log.cafe_name && <span className="flex items-center gap-1 text-orange-400"><MapPin size={10} /> {log.cafe_name}</span>}
                  {detailLevel === 'high' && log.metadata?.process && (
                     <span className="flex items-center gap-1"><FilterIcon size={10} /> {log.metadata.process}</span>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-6 shrink-0 ml-4">
                <div className="flex items-baseline gap-1">
                  <span className={`${detailLevel === 'low' ? 'text-2xl' : 'text-4xl'} font-black italic tracking-tighter text-zinc-900`}>
                    {Math.floor(log.rating)}
                  </span>
                  <span className={`${detailLevel === 'low' ? 'text-sm' : 'text-lg'} font-bold text-zinc-200`}>
                    {log.rating % 1 === 0 ? '.0' : '.5'}
                  </span>
                </div>
                {detailLevel !== 'low' && (
                  <div className="h-10 w-10 rounded-full bg-zinc-50 flex items-center justify-center text-zinc-200 group-hover:bg-zinc-900 group-hover:text-white transition-all shadow-sm">
                    <ChevronRight size={18} />
                  </div>
                )}
              </div>
            </div>

            {detailLevel === 'high' && log.flavor_notes.length > 0 && (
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

      {viewingLog && <CoffeeViewCard log={viewingLog} experienceLevel={experienceLevel} onClose={() => setViewingLog(null)} onEdit={() => { setEditingLog(viewingLog); setViewingLog(null); }} />}
      
      {editingLog && (
        <div className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-zinc-900/40 backdrop-blur-md p-4 animate-in fade-in duration-300">
          <LogEntryForm 
             key={editingLog.id}
             initialData={editingLog} 
             experienceLevel={experienceLevel} 
             onClose={() => setEditingLog(null)} 
          />
        </div>
      )}
    </div>
  )
}