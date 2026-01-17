'use client'

import { useState } from 'react'
import LogEntryForm from './LogEntryForm'
import { Edit3, Star, MapPin, Coffee, Plus } from 'lucide-react'

export default function LogController({ initialLogs }: { initialLogs: any[] }) {
  const [isAdding, setIsAdding] = useState(false)
  const [editingLog, setEditingLog] = useState<any>(null)

  return (
    <div className="space-y-6">
      {initialLogs.map((log) => (
        <div key={log.id} className="group relative rounded-3xl border border-zinc-100 bg-white p-6 shadow-sm hover:shadow-md transition-all">
          <div className="flex justify-between items-start">
             <div className="flex gap-4">
                <div className="h-12 w-12 rounded-2xl bg-zinc-50 flex items-center justify-center text-zinc-400">
                  {log.entry_type === 'cafe' ? <MapPin size={20}/> : <Coffee size={20}/>}
                </div>
                <div>
                  <h3 className="font-bold text-zinc-900">{log.roaster_name}</h3>
                  <p className="text-xs text-zinc-500">{log.origin_country}</p>
                </div>
             </div>
             <div className="flex items-center gap-3">
                <button onClick={() => setEditingLog(log)} className="text-zinc-300 hover:text-zinc-900"><Edit3 size={16}/></button>
                <div className="flex items-center gap-1 rounded-full bg-zinc-900 px-3 py-1 text-xs font-black text-white">
                  {log.rating} <Star size={10} className="fill-yellow-400 text-yellow-400 border-none"/>
                </div>
             </div>
          </div>
          
          {log.metadata?.variety && (
             <div className="mt-4 text-[10px] font-bold uppercase tracking-widest text-zinc-400">
                Variety: {log.metadata.variety} • {log.metadata.process}
             </div>
          )}
        </div>
      ))}

      {/* Modal Overlay */}
      {(isAdding || editingLog) && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-900/60 backdrop-blur-sm p-4">
          <LogEntryForm 
            initialData={editingLog} 
            onClose={() => { setIsAdding(false); setEditingLog(null); }} 
          />
        </div>
      )}

      {/* FAB */}
      <button 
        onClick={() => setIsAdding(true)}
        className="fixed bottom-8 left-1/2 -translate-x-1/2 flex items-center gap-2 rounded-full bg-zinc-900 px-8 py-4 font-bold text-white shadow-2xl hover:scale-105 transition-all"
      >
        <Plus size={20} /> Log Coffee
      </button>
    </div>
  )
}