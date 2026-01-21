'use client'

import { useState, useMemo, useCallback } from 'react'
// 1. Remove the import from dashboard/page if it's causing conflicts
// import { CoffeeLog } from '@/app/(journal)/dashboard/page' 

import ArchiveFilters, { FilterCriteria } from './ArchiveFilters'
import CoffeeViewCard from './CoffeeViewCard'
import LogEntryForm from './LogEntryForm'
import { 
  Globe, MapPin, Heart, ChevronRight, 
  AlignJustify, LayoutGrid, Maximize2, Filter 
} from 'lucide-react'
import { fuzzyMatch } from '@/lib/utils'

// 2. Define the strict interface locally to satisfy LogEntryForm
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
    caffeine: string; // This was the missing property
  };
}

type DetailLevel = 'low' | 'medium' | 'high'

export default function ArchiveFeed({ initialLogs: rawLogs = [], experienceLevel }: { initialLogs: any[], experienceLevel: string }) {
  const [viewingLog, setViewingLog] = useState<CoffeeLog | null>(null)
  const [editingLog, setEditingLog] = useState<CoffeeLog | null>(null)
  const [filters, setFilters] = useState<FilterCriteria | null>(null)

  // 3. Transform raw logs into the strict CoffeeLog type
  const initialLogs = useMemo<CoffeeLog[]>(() => {
    return rawLogs.map(log => ({
      ...log,
      flavor_notes: log.flavor_notes || [],
      notes: log.notes || '',
      metadata: {
        variety: log.metadata?.variety || null,
        elevation: log.metadata?.elevation || null,
        process: log.metadata?.process || null,
        caffeine: log.metadata?.caffeine || '4', // Fallback for legacy data
      }
    }))
  }, [rawLogs])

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

  // ... (rest of the component JSX remains the same)
  
  return (
    <div className="space-y-10">
      {/* ... header and filters ... */}
      
      {/* Updated Render with 0.5 rating display logic */}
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
                {/* ... detail logic ... */}
              </div>

              <div className="flex items-center gap-6 shrink-0 ml-4">
                <div className="flex items-baseline gap-1">
                  {/* Fixed: Rating display for 0.5 steps */}
                  <span className={`${detailLevel === 'low' ? 'text-2xl' : 'text-4xl'} font-black italic tracking-tighter text-zinc-900`}>
                    {Math.floor(log.rating)}
                  </span>
                  <span className={`${detailLevel === 'low' ? 'text-sm' : 'text-lg'} font-bold text-zinc-200`}>
                    {log.rating % 1 === 0 ? '.0' : '.5'}
                  </span>
                </div>
              </div>
            </div>
            {/* ... sensory preview ... */}
          </div>
        ))}
      </div>

      {/* Overlays */}
      {viewingLog && <CoffeeViewCard log={viewingLog} experienceLevel={experienceLevel} onClose={() => setViewingLog(null)} onEdit={() => { setEditingLog(viewingLog); setViewingLog(null); }} />}
      {editingLog && (
        <div className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-zinc-900/40 backdrop-blur-md p-4 animate-in fade-in duration-300">
          <LogEntryForm 
             initialData={editingLog} 
             experienceLevel={experienceLevel} 
             onClose={() => setEditingLog(null)} 
          />
        </div>
      )}
    </div>
  )
}