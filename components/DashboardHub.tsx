'use client'

import { useState } from 'react'
import Link from 'next/link'
import LogEntryForm from './LogEntryForm'
import { Plus, Library, ArrowRight } from 'lucide-react'

interface DashboardHubProps {
  roasterList: string[]
  cafeList: string[]
}

export default function DashboardHub({ roasterList, cafeList }: DashboardHubProps) {
  const [isLogging, setIsLogging] = useState(false)

  return (
    <div className="grid grid-cols-1 gap-6">
      {/* Action 1: Log Coffee */}
      <button 
        onClick={() => setIsLogging(true)}
        className="group relative w-full aspect-[16/9] md:aspect-auto md:h-64 overflow-hidden rounded-[3rem] bg-zinc-900 p-8 md:p-12 text-white shadow-2xl transition-all hover:scale-[1.01] active:scale-[0.99] flex flex-col justify-end items-start text-left"
      >
        <Plus className="absolute top-8 right-8 text-zinc-700 group-hover:text-white transition-colors" size={48} strokeWidth={3} />
        <div className="space-y-1">
          <span className="block text-[10px] font-black uppercase tracking-[0.4em] text-zinc-500">Action 01</span>
          <h2 className="text-3xl md:text-5xl font-black italic uppercase tracking-tighter">Log Discovery</h2>
        </div>
      </button>

      {/* Action 2: View Archive */}
      <Link 
        href="/archive"
        className="group relative w-full aspect-[16/9] md:aspect-auto md:h-64 overflow-hidden rounded-[3rem] bg-white border border-zinc-100 p-8 md:p-12 text-zinc-900 shadow-sm transition-all hover:shadow-xl hover:border-zinc-200 flex flex-col justify-end items-start text-left"
      >
        <ArrowRight className="absolute top-8 right-8 text-zinc-200 group-hover:text-zinc-900 transition-all translate-x-[-10px] group-hover:translate-x-0" size={48} strokeWidth={3} />
        <div className="space-y-1">
          <span className="block text-[10px] font-black uppercase tracking-[0.4em] text-zinc-300">Action 02</span>
          <h2 className="text-3xl md:text-5xl font-black italic uppercase tracking-tighter">View Archive</h2>
        </div>
      </Link>

      {isLogging && (
        <div className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-zinc-900/40 backdrop-blur-md p-4 animate-in fade-in duration-300">
          <LogEntryForm 
            roasterList={roasterList}
            cafeList={cafeList}
            onClose={() => setIsLogging(false)} 
          />
        </div>
      )}
    </div>
  )
}