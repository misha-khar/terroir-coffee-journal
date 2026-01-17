'use client'

import { useState } from 'react'
import LogEntryForm from './LogEntryForm'
import { CoffeeLog } from '@/app/(journal)/dashboard/page'
import { Edit3, Star, MapPin, Coffee, Plus, Search } from 'lucide-react'

export default function LogController({ initialLogs }: { initialLogs: CoffeeLog[] }) {
  const [isAdding, setIsAdding] = useState(false)
  const [editingLog, setEditingLog] = useState<CoffeeLog | null>(null)
  const [searchQuery, setSearchQuery] = useState('')

  // Filter logs based on search query
  const filteredLogs = initialLogs.filter(log => 
    log.roaster_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    log.origin_country.toLowerCase().includes(searchQuery.toLowerCase())
  )

  return (
    <div className="space-y-8">
      {/* Search Bar */}
      <div className="relative group">
        <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-zinc-300 group-focus-within:text-zinc-900 transition-colors" size={18} />
        <input 
          type="text" 
          placeholder="Search by roaster or origin..." 
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="w-full rounded-2xl border border-zinc-100 bg-white px-12 py-4 text-sm font-medium outline-none focus:ring-2 focus:ring-zinc-900 shadow-sm transition-all"
        />
      </div>

      {/* Log List */}
      <div className="grid gap-6">
        {filteredLogs.length > 0 ? (
          filteredLogs.map((log) => (
            <div 
              key={log.id} 
              className="group relative flex flex-col gap-5 rounded-[2rem] border border-zinc-100 bg-white p-7 shadow-sm transition-all hover:shadow-md hover:border-zinc-200"
            >
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-5">
                  <div className={`flex h-14 w-14 items-center justify-center rounded-2xl ${
                    log.entry_type === 'cafe' ? 'bg-orange-50 text-orange-600' : 'bg-zinc-50 text-zinc-600'
                  }`}>
                    {log.entry_type === 'cafe' ? <MapPin size={24} /> : <Coffee size={24} />}
                  </div>
                  
                  <div>
                    <h3 className="text-xl font-bold text-zinc-900 tracking-tight leading-none mb-1.5">
                      {log.roaster_name}
                    </h3>
                    <p className="text-sm font-semibold text-zinc-400 italic">
                      {log.origin_country}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <button 
                    onClick={() => setEditingLog(log)}
                    className="p-2 text-zinc-200 hover:text-zinc-900 transition-colors"
                  >
                    <Edit3 size={18} />
                  </button>
                  <div className="flex items-center gap-1 rounded-full bg-zinc-900 px-3.5 py-1.5 text-sm font-black text-white">
                    <span>{log.rating}</span>
                    <Star size={12} className="fill-yellow-400 text-yellow-400 border-none" />
                  </div>
                </div>
              </div>

              {/* Technical Metadata Row */}
              {(log.metadata?.variety || log.metadata?.process) && (
                <div className="flex flex-wrap gap-4 border-t border-zinc-50 pt-5">
                  {log.metadata.variety && (
                    <div className="space-y-0.5">
                      <p className="text-[9px] font-bold uppercase tracking-widest text-zinc-300">Variety</p>
                      <p className="text-xs font-bold text-zinc-600">{log.metadata.variety}</p>
                    </div>
                  )}
                  {log.metadata.process && (
                    <div className="space-y-0.5">
                      <p className="text-[9px] font-bold uppercase tracking-widest text-zinc-300">Process</p>
                      <p className="text-xs font-bold text-zinc-600">{log.metadata.process}</p>
                    </div>
                  )}
                  {log.metadata.elevation && (
                    <div className="space-y-0.5">
                      <p className="text-[9px] font-bold uppercase tracking-widest text-zinc-300">Elevation</p>
                      <p className="text-xs font-bold text-zinc-600">{log.metadata.elevation}</p>
                    </div>
                  )}
                </div>
              )}

              {/* Flavor Tags */}
              {log.flavor_notes && log.flavor_notes.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {log.flavor_notes.map((note) => (
                    <span 
                      key={note} 
                      className="rounded-full border border-zinc-100 bg-zinc-50/50 px-3 py-1 text-[10px] font-bold uppercase tracking-tight text-zinc-500"
                    >
                      {note}
                    </span>
                  ))}
                </div>
              )}
            </div>
          ))
        ) : (
          <div className="py-20 text-center text-zinc-400 font-medium">
            No discoveries found matching "{searchQuery}"
          </div>
        )}
      </div>

      {/* Form Modal Overlay */}
      {(isAdding || editingLog) && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-900/60 backdrop-blur-sm p-4 animate-in fade-in duration-200">
          <LogEntryForm 
            initialData={editingLog} 
            onClose={() => {
              setIsAdding(false)
              setEditingLog(null)
            }} 
          />
        </div>
      )}

      {/* Floating Action Button */}
      <button 
        onClick={() => setIsAdding(true)}
        className="fixed bottom-10 left-1/2 -translate-x-1/2 flex items-center gap-3 rounded-full bg-zinc-900 px-8 py-5 font-black text-white shadow-2xl transition-all hover:scale-105 active:scale-95 z-40"
      >
        <Plus size={20} strokeWidth={3} />
        <span className="uppercase tracking-widest text-xs">Log Coffee</span>
      </button>
    </div>
  )
}