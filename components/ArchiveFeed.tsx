'use client'

import { useState } from 'react'
import { CoffeeLog } from '@/app/(journal)/dashboard/page'
import LogEntryForm from './LogEntryForm'
import { Globe, MapPin, Heart, ChevronRight, Beaker } from 'lucide-react'

export default function ArchiveFeed({ initialLogs, experienceLevel }: { initialLogs: CoffeeLog[], experienceLevel: string }) {
  const [editingLog, setEditingLog] = useState<CoffeeLog | null>(null)
  const isIntermediate = ['Intermediate', 'Advanced', 'Barista'].includes(experienceLevel)

  const roasterList = Array.from(new Set(initialLogs.map(l => l.roaster_name))).sort()
  const cafeList = Array.from(new Set(initialLogs.map(l => l.cafe_name).filter(Boolean) as string[])).sort()

  return (
    <div className="space-y-4">
      {initialLogs.map((log) => (
        <div 
          key={log.id} 
          onClick={() => setEditingLog(log)}
          className="group flex flex-col md:flex-row md:items-center gap-6 p-6 md:p-10 bg-white border border-zinc-50 rounded-[2.5rem] hover:shadow-xl hover:border-zinc-200 transition-all duration-500 cursor-pointer"
        >
          {/* Timeline */}
          <div className="flex md:flex-col items-center md:items-start justify-between w-full md:w-24 md:border-r border-zinc-100 md:pr-6 shrink-0">
            <span className="text-xs font-black text-zinc-900 italic tracking-tighter">
              {new Date(log.logged_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
            </span>
            <span className="text-[9px] font-black uppercase tracking-widest text-zinc-300">{log.entry_type}</span>
          </div>

          {/* Identity Column */}
          <div className="flex-1 min-w-0">
            <div className="flex items-start gap-3 mb-1">
              {/* REMOVED 'truncate', ADDED 'whitespace-normal' and 'break-words' */}
              <h3 className="text-2xl md:text-3xl font-black italic uppercase tracking-tighter text-zinc-900 leading-[0.9] whitespace-normal break-words overflow-visible">
                {log.coffee_name || log.roaster_name}
              </h3>
              {log.buy_again === 'Yes' && (
                <Heart size={14} className="fill-red-500 text-red-500 shrink-0 mt-1.5 animate-pulse" />
              )}
            </div>
            
            {log.coffee_name && (
              <p className="text-[10px] font-black uppercase tracking-[0.2em] text-zinc-400 mb-3 italic">
                By {log.roaster_name}
              </p>
            )}

            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[10px] font-bold text-zinc-400 uppercase tracking-widest italic">
              <span className="flex items-center gap-1"><Globe size={10} /> {log.origin_country}</span>
              {log.cafe_name && (
                <span className="flex items-center gap-1 text-orange-400">
                  <MapPin size={10} /> {log.cafe_name}
                </span>
              )}
              {isIntermediate && log.brewing_type && (
                <span className="text-zinc-900 border-b border-zinc-900 leading-none">
                  {log.brewing_type}
                </span>
              )}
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
      ))}

      {/* Re-use the form for editing */}
      {editingLog && (
        <div className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-zinc-900/40 backdrop-blur-md p-4 animate-in fade-in duration-300">
          <LogEntryForm 
            initialData={editingLog} 
            roasterList={roasterList}
            cafeList={cafeList}
            onClose={() => setEditingLog(null)} 
          />
        </div>
      )}
    </div>
  )
}