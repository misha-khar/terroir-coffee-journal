'use client'

import { useState } from 'react'
import LogEntryForm from './LogEntryForm'
import { Plus } from 'lucide-react'

export default function LogController() {
  const [isOpen, setIsOpen] = useState(false)

  if (isOpen) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-900/40 p-4 backdrop-blur-sm">
        <div className="w-full max-w-lg">
          <LogEntryForm onClose={() => setIsOpen(false)} />
        </div>
      </div>
    )
  }

  return (
    <div className="fixed bottom-8 left-1/2 -translate-x-1/2">
      <button 
        onClick={() => setIsOpen(true)}
        className="flex items-center gap-2 rounded-full bg-zinc-900 px-6 py-4 font-bold text-white shadow-xl transition-all hover:scale-105 active:scale-95"
      >
        <Plus size={20} />
        <span>Log a Coffee</span>
      </button>
    </div>
  )
}