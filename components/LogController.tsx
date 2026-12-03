'use client'

import { useState } from 'react'
import LogEntryForm from './LogEntryForm'
import { Plus, Globe, MapPin, Heart, ChevronRight, Beaker } from 'lucide-react'

// --- Interfaces ---

/** * Represents the raw data shape coming directly from the database.
 * We use optional properties (?) here because older entries might not have them.
 */
export interface RawCoffeeLog {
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
  flavor_notes: string[] | null;
  notes: string | null;
  metadata: {
    variety?: string | null;
    elevation?: string | null;
    process?: string | null;
    caffeine?: string | null;
  } | null;
}

/**
 * Represents the strict data shape required by the UI and the LogEntryForm.
 */
export interface CoffeeMetadata {
  variety: string | null;
  elevation: string | null;
  process: string | null;
  caffeine: string; 
}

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
  metadata: CoffeeMetadata;
}

interface LogControllerProps {
  initialLogs: RawCoffeeLog[] // Fixed: replaced 'any[]' with 'RawCoffeeLog[]'
  experienceLevel: string
}

export default function LogController({ initialLogs, experienceLevel }: LogControllerProps) {
  const [isAdding, setIsAdding] = useState(false)
  const [editingLog, setEditingLog] = useState<CoffeeLog | null>(null)

  // Experience Visibility Tiers
  const isIntermediate = ['Intermediate', 'Advanced', 'Barista'].includes(experienceLevel)
  const isExpert = ['Advanced', 'Barista'].includes(experienceLevel)

  // --- Transformation Logic ---
  // Safely map RawCoffeeLog[] -> CoffeeLog[]
  const logs: CoffeeLog[] = initialLogs.map(log => ({
    id: log.id,
    coffee_name: log.coffee_name,
    roaster_name: log.roaster_name,
    origin_country: log.origin_country,
    entry_type: log.entry_type,
    cafe_name: log.cafe_name,
    brewing_type: log.brewing_type,
    logged_at: log.logged_at,
    buy_again: log.buy_again,
    rating: log.rating,
    flavor_notes: log.flavor_notes || [],
    notes: log.notes || '',
    metadata: {
      variety: log.metadata?.variety || null,
      elevation: log.metadata?.elevation || null,
      process: log.metadata?.process || null,
      caffeine: log.metadata?.caffeine || '4', // Fallback for legacy data
    }
  }))

  const totalArchive = logs.length
  const uniqueRoasters = new Set(logs.map(l => l.roaster_name)).size

  const formatDate = (dateStr: string) => {
    return new Date(dateStr).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
  }

  return (
    <div className="space-y-16">
      {/* Bento Header */}
      <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
        <div className="bg-white border border-zinc-100 p-6 rounded-[2rem] flex flex-col justify-between h-32 shadow-sm">
          <span className="text-[11px] font-black uppercase tracking-widest text-zinc-500">Total Archive</span>
          <span className="text-4xl font-black italic tracking-tighter leading-none">{totalArchive}</span>
        </div>
        <div className="bg-white border border-zinc-100 p-6 rounded-[2rem] flex flex-col justify-between h-32 shadow-sm">
          <span className="text-[11px] font-black uppercase tracking-widest text-zinc-500">Roasters Logged</span>
          <span className="text-4xl font-black italic tracking-tighter leading-none">{uniqueRoasters}</span>
        </div>
      </div>

      {/* Primary Action */}
      <button 
        onClick={() => setIsAdding(true)}
        className="w-full bg-white border-2 border-dashed border-zinc-200 p-10 rounded-[2.5rem] flex items-center justify-center gap-4 group hover:border-zinc-900 transition-all active:scale-[0.98]"
      >
        <div className="h-10 w-10 rounded-full bg-zinc-100 flex items-center justify-center group-hover:bg-zinc-900 group-hover:text-white transition-all">
          <Plus size={20} />
        </div>
        <span className="text-xs font-black uppercase tracking-[0.3em] text-zinc-500 group-hover:text-zinc-900">Initialize New Discovery</span>
      </button>

      {/* The Shelf Feed */}
      <div className="space-y-4">
        {logs.map((log) => (
          <div 
            key={log.id} 
            onClick={() => setEditingLog(log)}
            className="group flex flex-col md:flex-row md:items-center gap-6 p-6 md:p-10 bg-white border border-zinc-50 rounded-[2.5rem] hover:shadow-xl hover:border-zinc-200 transition-all duration-500 cursor-pointer"
          >
            {/* Timeline Column */}
            <div className="flex md:flex-col items-center md:items-start justify-between w-full md:w-24 md:border-r border-zinc-100 md:pr-6">
              <span className="text-xs font-black text-zinc-900 italic tracking-tighter">{formatDate(log.logged_at)}</span>
              <span className="text-[11px] font-black uppercase tracking-widest text-zinc-500">{log.entry_type}</span>
            </div>

            {/* Content Column */}
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-3 mb-1">
                <h3 className="text-2xl md:text-3xl font-black italic uppercase tracking-tighter text-zinc-900 truncate">
                  {log.coffee_name || log.roaster_name}
                </h3>
                {log.buy_again === 'Yes' && <Heart size={14} className="fill-red-500 text-red-500 shrink-0 animate-pulse" />}
              </div>
              
              {log.coffee_name && (
                <p className="text-[11px] font-black uppercase tracking-[0.2em] text-zinc-500 mb-3 italic">By {log.roaster_name}</p>
              )}

              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] font-bold text-zinc-500 uppercase tracking-widest italic">
                <span className="flex items-center gap-1"><Globe size={10} /> {log.origin_country}</span>
                {log.cafe_name && <span className="flex items-center gap-1 text-orange-400"><MapPin size={10} /> {log.cafe_name}</span>}
                
                {isIntermediate && log.brewing_type && (
                  <span className="text-zinc-900 border-b border-zinc-900 leading-none">{log.brewing_type}</span>
                )}
                {isExpert && log.metadata?.process && (
                  <span className="flex items-center gap-1"><Beaker size={10} /> {log.metadata.process}</span>
                )}
              </div>
            </div>

            {/* Score Column */}
            <div className="flex items-center justify-between md:justify-end gap-6 shrink-0 pt-4 md:pt-0 border-t md:border-none border-zinc-50">
              <div className="flex items-baseline gap-1">
                <span className="text-4xl font-black italic tracking-tighter text-zinc-900">{log.rating}</span>
                <span className="text-lg font-bold text-zinc-500">.0</span>
              </div>
              <div className="h-12 w-12 rounded-full bg-zinc-50 flex items-center justify-center text-zinc-600 group-hover:bg-zinc-900 group-hover:text-white transition-all shadow-sm">
                <ChevronRight size={20} />
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Overlays */}
      {(isAdding || editingLog) && (
        <div className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-zinc-900/40 backdrop-blur-md p-4 animate-in fade-in duration-300">
          <LogEntryForm 
            key={editingLog?.id || 'new_discovery'}
            initialData={editingLog} 
            experienceLevel={experienceLevel}
            onClose={() => { setIsAdding(false); setEditingLog(null); }} 
          />
        </div>
      )}
    </div>
  )
}