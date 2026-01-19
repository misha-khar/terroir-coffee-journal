'use client'

import { useState } from 'react'
import { CoffeeLog } from '@/app/(journal)/dashboard/page'
import LogEntryForm from './LogEntryForm'
import { Edit3, Star, Plus, Globe, MapPin, Heart, ChevronRight, Beaker } from 'lucide-react'

interface LogControllerProps {
  initialLogs: CoffeeLog[]
  experienceLevel: string
}

export default function LogController({ initialLogs, experienceLevel }: LogControllerProps) {
  const [isAdding, setIsAdding] = useState(false)
  const [editingLog, setEditingLog] = useState<CoffeeLog | null>(null)

  // Experience Visibility Tiers
  const isIntermediate = ['Intermediate', 'Advanced', 'Barista'].includes(experienceLevel)
  const isExpert = ['Advanced', 'Barista'].includes(experienceLevel)

  // Bento Stats
  const totalArchive = initialLogs.length
  const uniqueRoasters = new Set(initialLogs.map(l => l.roaster_name)).size
  const favoritesCount = initialLogs.filter(l => l.buy_again === 'Yes').length

  // Autocomplete Data
  const roasterList = Array.from(new Set(initialLogs.map(l => l.roaster_name))).sort()
  const cafeList = Array.from(new Set(initialLogs.map(l => l.cafe_name).filter(Boolean) as string[])).sort()

  const formatDate = (dateStr: string) => {
    return new Date(dateStr).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
  }

  return (
    <div className="space-y-16">
      {/* Bento Header */}
      <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
        <div className="bg-white border border-zinc-100 p-6 rounded-[2rem] flex flex-col justify-between h-32 shadow-sm">
          <span className="text-[9px] font-black uppercase tracking-widest text-zinc-300">Total Archive</span>
          <span className="text-4xl font-black italic tracking-tighter leading-none">{totalArchive}</span>
        </div>
        <div className="bg-white border border-zinc-100 p-6 rounded-[2rem] flex flex-col justify-between h-32 shadow-sm">
          <span className="text-[9px] font-black uppercase tracking-widest text-zinc-300">Roasters Logged</span>
          <span className="text-4xl font-black italic tracking-tighter leading-none">{uniqueRoasters}</span>
        </div>
        <div className="col-span-2 md:col-span-1 bg-zinc-900 p-6 rounded-[2rem] flex flex-col justify-between h-32 shadow-xl">
          <span className="text-[9px] font-black uppercase tracking-widest text-zinc-500 italic">Curated Favorites</span>
          <div className="flex items-center justify-between">
            <span className="text-4xl font-black italic tracking-tighter text-white">{favoritesCount}</span>
            <Heart size={20} className="fill-red-500 text-red-500" />
          </div>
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
        <span className="text-xs font-black uppercase tracking-[0.3em] text-zinc-400 group-hover:text-zinc-900">Initialize New Discovery</span>
      </button>

      {/* The Shelf Feed */}
      <div className="space-y-4">
        {initialLogs.map((log) => (
          <div 
            key={log.id} 
            onClick={() => setEditingLog(log)}
            className="group flex flex-col md:flex-row md:items-center gap-6 p-6 md:p-10 bg-white border border-zinc-50 rounded-[2.5rem] hover:shadow-xl hover:border-zinc-200 transition-all duration-500 cursor-pointer"
          >
            {/* Timeline Column */}
            <div className="flex md:flex-col items-center md:items-start justify-between w-full md:w-24 md:border-r border-zinc-100 md:pr-6">
              <span className="text-xs font-black text-zinc-900 italic tracking-tighter">{formatDate(log.logged_at)}</span>
              <span className="text-[9px] font-black uppercase tracking-widest text-zinc-300">{log.entry_type}</span>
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
                <p className="text-[10px] font-black uppercase tracking-[0.2em] text-zinc-400 mb-3 italic">By {log.roaster_name}</p>
              )}

              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[10px] font-bold text-zinc-400 uppercase tracking-widest italic">
                <span className="flex items-center gap-1"><Globe size={10} /> {log.origin_country}</span>
                {log.cafe_name && <span className="flex items-center gap-1 text-orange-400"><MapPin size={10} /> {log.cafe_name}</span>}
                
                {/* Tiered Details */}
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
                <span className="text-lg font-bold text-zinc-200">.0</span>
              </div>
              <div className="h-12 w-12 rounded-full bg-zinc-50 flex items-center justify-center text-zinc-200 group-hover:bg-zinc-900 group-hover:text-white transition-all shadow-sm">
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
            initialData={editingLog} 
            roasterList={roasterList}
            cafeList={cafeList}
            onClose={() => { setIsAdding(false); setEditingLog(null); }} 
          />
        </div>
      )}
    </div>
  )
}