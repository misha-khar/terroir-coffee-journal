'use client'

import { useState } from 'react'
import Link from 'next/link'
import { saveComparisonAction } from '@/app/actions'
import CoffeeSearch from '@/components/CoffeeSearch'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { Scale, Loader2, ArrowLeft, Lock, CheckCircle2 } from 'lucide-react'

export default function ComparisonForm() {
  const [isPending, setIsPending] = useState(false)
  const [idA, setIdA] = useState<string | null>(null)
  const [idB, setIdB] = useState<string | null>(null)

  const isReady = idA && idB && !isPending

  return (
    <>
      <nav className="max-w-6xl mx-auto mb-8">
        <Link 
          href="/dashboard" 
          className="inline-flex items-center gap-2 text-[11px] font-black uppercase tracking-[0.2em] text-zinc-500 hover:text-zinc-900 transition-colors group"
        >
          <ArrowLeft size={14} className="group-hover:-translate-x-1 transition-transform" />
          Home
        </Link>
      </nav>

      <header className="max-w-5xl mx-auto mb-12 text-center space-y-4">
        <div className="flex justify-center">
          <div className="p-5 bg-zinc-900 rounded-[2.5rem] text-white shadow-2xl rotate-3">
            <Scale size={36} />
          </div>
        </div>
        <div className="space-y-1">
          <h1 className="text-5xl md:text-6xl font-black italic uppercase tracking-tighter text-zinc-900 leading-none">
            Comparative Analysis
          </h1>
        </div>
      </header>

      <form 
        action={saveComparisonAction} 
        onSubmit={() => setIsPending(true)}
        className="max-w-6xl mx-auto grid grid-cols-1 md:grid-cols-2 gap-px bg-zinc-200 border border-zinc-200 rounded-[3rem] overflow-hidden shadow-2xl relative"
      >
        <div className="hidden md:flex absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 z-10">
          <div className="bg-zinc-900 text-white text-[11px] font-black italic w-12 h-12 rounded-full flex items-center justify-center border-4 border-[#FAFAFA] shadow-xl">VS</div>
        </div>

        {/* SIDE A */}
        <div className="bg-white p-8 md:p-14 space-y-10">
          <CoffeeSearch side="A" name="coffee_a_id" onSelect={(c) => setIdA(c?.id || null)} />
          <div className="space-y-8">
            <div className="space-y-2">
              <label className="text-[11px] font-black uppercase tracking-widest text-zinc-500 px-1">Brewing Notes</label>
              <Textarea name="brew_notes_a" placeholder="Dose, temp, total time..." className="placeholder:text-zinc-600 min-h-[160px] rounded-[1.5rem] border-zinc-100 bg-zinc-50 p-5 font-medium text-sm focus:ring-2 focus:ring-zinc-900 outline-none transition-all resize-none shadow-inner" />
            </div>
            <div className="space-y-2">
              <label className="text-[11px] font-black uppercase tracking-widest text-zinc-500 px-1">Sensory Evaluation</label>
              <Textarea name="taste_notes_a" placeholder="Aroma, acidity, sweetness..." className="placeholder:text-zinc-600 min-h-[160px] rounded-[1.5rem] border-zinc-100 bg-zinc-50 p-5 font-medium text-sm focus:ring-2 focus:ring-zinc-900 outline-none transition-all resize-none shadow-inner" />
            </div>
          </div>
        </div>

        {/* SIDE B */}
        <div className="bg-white p-8 md:p-14 space-y-10 border-t md:border-t-0 md:border-l border-zinc-200">
          <CoffeeSearch side="B" name="coffee_b_id" onSelect={(c) => setIdB(c?.id || null)} />
          <div className="space-y-8">
            <div className="space-y-2">
              <label className="text-[11px] font-black uppercase tracking-widest text-zinc-500 px-1">Brewing Notes</label>
              <Textarea name="brew_notes_b" placeholder="Dose, temp, total time..." className="placeholder:text-zinc-600 min-h-[160px] rounded-[1.5rem] border-zinc-100 bg-zinc-50 p-5 font-medium text-sm focus:ring-2 focus:ring-zinc-900 outline-none transition-all resize-none shadow-inner" />
            </div>
            <div className="space-y-2">
              <label className="text-[11px] font-black uppercase tracking-widest text-zinc-500 px-1">Sensory Evaluation</label>
              <Textarea name="taste_notes_b" placeholder="Aroma, acidity, sweetness..." className="placeholder:text-zinc-600 min-h-[160px] rounded-[1.5rem] border-zinc-100 bg-zinc-50 p-5 font-medium text-sm focus:ring-2 focus:ring-zinc-900 outline-none transition-all resize-none shadow-inner" />
            </div>
          </div>
        </div>

        <div className="md:col-span-2 bg-zinc-50 p-10 flex flex-col items-center gap-4 border-t border-zinc-200">
          <Button 
            disabled={!isReady}
            className={`w-full max-w-md py-8 text-[11px] font-black uppercase tracking-[0.3em] italic shadow-2xl rounded-2xl transition-all duration-300 ${
              !isReady ? 'bg-zinc-200 text-zinc-600 cursor-not-allowed opacity-70' : 'bg-zinc-900 hover:bg-zinc-800 text-white active:scale-95'
            }`}
          >
            {isPending ? (
              <span className="flex items-center gap-2"><Loader2 className="animate-spin" size={16} /> Syncing Lab Results...</span>
            ) : !isReady ? (
              <span className="flex items-center gap-2"><Lock size={14} /> Identify Two Entries</span>
            ) : (
              <span className="flex items-center gap-2"><CheckCircle2 size={16} /> Archive Comparison</span>
            )}
          </Button>
        </div>
      </form>
    </>
  )
}