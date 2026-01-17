'use client'

import { useState } from 'react'
import LogEntryForm from './LogEntryForm'
import { CoffeeLog } from '@/app/(journal)/dashboard/page'
import { Edit3, Star, MapPin, Coffee, Plus, Globe } from 'lucide-react'

export default function LogController({ initialLogs }: { initialLogs: CoffeeLog[] }) {
  const [isAdding, setIsAdding] = useState(false)
  const [editingLog, setEditingLog] = useState<CoffeeLog | null>(null)

  return (
    <div className="space-y-8">
      {/* Discovery Shelf */}
      <div className="grid gap-8">
        {initialLogs.length > 0 ? (
          initialLogs.map((log) => (
            <div 
              key={log.id} 
              className="group relative flex flex-col gap-6 rounded-[3.5rem] border border-zinc-100 bg-white p-10 shadow-sm transition-all hover:shadow-xl hover:border-zinc-200"
            >
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-8">
                  {/* Visual Identity Icon */}
                  <div className={`flex h-20 w-20 items-center justify-center rounded-[2rem] shadow-inner ${
                    log.entry_type === 'cafe' ? 'bg-orange-50 text-orange-600' : 'bg-zinc-50 text-zinc-900'
                  }`}>
                    {log.entry_type === 'cafe' ? <MapPin size={32} /> : <Coffee size={32} />}
                  </div>
                  
                  <div>
                    <h3 className="text-3xl font-black text-zinc-900 tracking-tighter leading-none mb-3">
                      {log.roaster_name}
                    </h3>
                    <div className="flex items-center gap-2 text-sm font-black text-zinc-400 uppercase tracking-widest italic">
                      <Globe size={14} strokeWidth={3} />
                      {log.origin_country}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-4">
                  <button 
                    onClick={() => setEditingLog(log)}
                    className="flex h-12 w-12 items-center justify-center rounded-full bg-zinc-50 text-zinc-300 hover:bg-zinc-900 hover:text-white transition-all"
                  >
                    <Edit3 size={20} />
                  </button>
                  <div className="flex items-center gap-2 rounded-3xl bg-zinc-900 px-5 py-3 text-xl font-black text-white italic shadow-2xl shadow-zinc-200">
                    <span>{log.rating}</span>
                    <Star size={16} className="fill-yellow-400 text-yellow-400 border-none mb-1" />
                  </div>
                </div>
              </div>

              {/* Technical Specifications Row */}
              {(log.metadata?.variety || log.metadata?.process) && (
                <div className="flex items-center gap-10 border-t border-zinc-50 pt-8">
                  {log.metadata.variety && (
                    <div className="space-y-1.5">
                      <p className="text-[10px] font-black uppercase tracking-[0.25em] text-zinc-300">Variety</p>
                      <p className="text-sm font-bold text-zinc-700">{log.metadata.variety}</p>
                    </div>
                  )}
                  {log.metadata.process && (
                    <div className="space-y-1.5">
                      <p className="text-[10px] font-black uppercase tracking-[0.25em] text-zinc-300">Process</p>
                      <p className="text-sm font-bold text-zinc-700">{log.metadata.process}</p>
                    </div>
                  )}
                </div>
              )}

              {/* Flavor Profile Tags */}
              {log.flavor_notes && log.flavor_notes.length > 0 && (
                <div className="flex flex-wrap gap-2.5">
                  {log.flavor_notes.map((note) => (
                    <span 
                      key={note} 
                      className="rounded-full border border-zinc-100 bg-white px-5 py-2 text-[10px] font-black uppercase tracking-widest text-zinc-500 shadow-sm"
                    >
                      {note}
                    </span>
                  ))}
                </div>
              )}
            </div>
          ))
        ) : (
          <div className="py-24 text-center text-zinc-300 font-black uppercase tracking-widest">
            The Shelf is currently empty.
          </div>
        )}
      </div>

      {/* Entry Overlay Modal */}
      {(isAdding || editingLog) && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-900/60 backdrop-blur-md p-6 animate-in fade-in duration-300">
          <LogEntryForm 
            initialData={editingLog} 
            onClose={() => { setIsAdding(false); setEditingLog(null); }} 
          />
        </div>
      )}

      {/* Floating Action Button */}
      <button 
        onClick={() => setIsAdding(true)}
        className="fixed bottom-12 left-1/2 -translate-x-1/2 flex items-center gap-4 rounded-full bg-zinc-900 px-10 py-6 font-black text-white shadow-2xl hover:scale-105 active:scale-95 transition-all z-40 uppercase tracking-[0.2em] text-xs"
      >
        <Plus size={20} strokeWidth={4} />
        Log Discovery
      </button>
    </div>
  )
}