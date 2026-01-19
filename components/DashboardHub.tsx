'use client'

import { useState } from 'react'
import Link from 'next/link'
import LogEntryForm from './LogEntryForm'
import { Plus, ArrowRight, BarChart3, Sparkles } from 'lucide-react'

interface DashboardHubProps {
  roasterList: string[]
  cafeList: string[]
  experienceLevel: string
}

export default function DashboardHub({ roasterList, cafeList, experienceLevel }: DashboardHubProps) {
  const [isLogging, setIsLogging] = useState(false)

  return (
    <div className="flex flex-col gap-6 w-full">
      {/* Action 01: Log Coffee */}
      <button 
        onClick={() => setIsLogging(true)}
        className="group relative w-full aspect-[16/6] md:aspect-[16/4] overflow-hidden rounded-[2.5rem] bg-zinc-900 p-8 text-white shadow-2xl transition-all hover:scale-[1.01] active:scale-[0.99] flex flex-col justify-center items-start text-left"
      >
        <Plus className="absolute top-1/2 -translate-y-1/2 right-12 text-zinc-700 group-hover:text-white transition-colors" size={40} strokeWidth={3} />
        <div className="space-y-1">
          <h2 className="text-3xl md:text-4xl font-black italic uppercase tracking-tighter leading-none">Log a Coffee</h2>
        </div>
      </button>

      {/* Action 02: View Archive */}
      <Link 
        href="/archive"
        className="group relative w-full aspect-[16/6] md:aspect-[16/4] overflow-hidden rounded-[2.5rem] bg-white border border-zinc-100 p-8 text-zinc-900 shadow-sm transition-all hover:shadow-xl hover:border-zinc-200 hover:scale-[1.01] active:scale-[0.99] flex flex-col justify-center items-start text-left"
      >
        <ArrowRight className="absolute top-1/2 -translate-y-1/2 right-12 text-zinc-200 group-hover:text-zinc-900 transition-all -translate-x-2 group-hover:translate-x-0" size={40} strokeWidth={3} />
        <div className="space-y-1">
          <h2 className="text-3xl md:text-4xl font-black italic uppercase tracking-tighter leading-none">View Past Entries</h2>
        </div>
      </Link>

      {/* Action 03: My Stats */}
      <Link 
        href="/stats"
        className="group relative w-full aspect-[16/6] md:aspect-[16/4] overflow-hidden rounded-[2.5rem] bg-white border border-zinc-100 p-8 text-zinc-900 shadow-sm transition-all hover:shadow-xl hover:border-zinc-200 hover:scale-[1.01] active:scale-[0.99] flex flex-col justify-center items-start text-left"
      >
        <BarChart3 className="absolute top-1/2 -translate-y-1/2 right-12 text-zinc-100 group-hover:text-zinc-900 transition-colors" size={40} strokeWidth={3} />
        <div className="space-y-1">
          <h2 className="text-3xl md:text-4xl font-black italic uppercase tracking-tighter leading-none">My Stats</h2>
        </div>
      </Link>

      {/* Action 04: My Recs (Coming Soon) */}
      <div 
        className="group relative w-full aspect-[16/6] md:aspect-[16/4] overflow-hidden rounded-[2.5rem] bg-zinc-50 border border-zinc-100 p-8 text-zinc-300 flex flex-col justify-center items-start text-left cursor-not-allowed"
      >
        <div className="absolute top-1/2 -translate-y-1/2 right-12 flex flex-col items-end gap-2">
            <div className="px-3 py-1 bg-zinc-900 text-white text-[8px] font-black uppercase tracking-[0.2em] rounded-full shadow-lg">
                Coming Soon
            </div>
            <Sparkles className="opacity-20" size={32} strokeWidth={3} />
        </div>
        <div className="space-y-1">
          <h2 className="text-3xl md:text-4xl font-black italic uppercase tracking-tighter leading-none">My Recs</h2>
        </div>
      </div>

      {isLogging && (
        <div className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-zinc-900/40 backdrop-blur-md p-4 animate-in fade-in duration-300">
          <LogEntryForm 
            roasterList={roasterList}
            cafeList={cafeList}
            experienceLevel={experienceLevel}
            onClose={() => setIsLogging(false)} 
          />
        </div>
      )}
    </div>
  )
}