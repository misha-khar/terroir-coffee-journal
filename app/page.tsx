import Link from 'next/link'
import { Coffee, Shield, Microscope, ScrollText, ArrowRight, Zap } from 'lucide-react'

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-white font-sans text-zinc-900 selection:bg-zinc-900 selection:text-white">
      {/* Navigation */}
      <nav className="flex items-center justify-between px-6 py-8 max-w-7xl mx-auto">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-zinc-900 text-white text-lg font-black italic tracking-tighter shadow-xl shadow-zinc-200">
            T
          </div>
          <span className="text-xl font-black italic tracking-tighter uppercase">Terroir</span>
        </div>
        <Link 
          href="/login" 
          className="group flex items-center gap-2 rounded-full bg-zinc-900 px-6 py-3 text-[10px] font-black uppercase tracking-[0.2em] text-white hover:bg-zinc-800 transition-all shadow-xl shadow-zinc-100"
        >
          Enter Archive <ArrowRight size={14} className="group-hover:translate-x-1 transition-transform" />
        </Link>
      </nav>

      <main className="max-w-7xl mx-auto px-6 py-20 lg:py-32">
        {/* Hero Section */}
        <div className="max-w-4xl">
          <div className="inline-flex items-center gap-2 rounded-full bg-zinc-50 px-4 py-1.5 text-[10px] font-black uppercase tracking-[0.2em] text-zinc-400 border border-zinc-100 mb-8">
            <Zap size={12} className="fill-zinc-400" /> Specialty Coffee Discovery Protocol
          </div>
          <h1 className="text-7xl md:text-9xl font-black italic tracking-tighter leading-[0.8] uppercase mb-12">
            The <br />Sensory <br />Vault.
          </h1>
          <p className="text-xl md:text-2xl text-zinc-500 font-medium leading-relaxed max-w-2xl">
            A forensic journaling platform for the modern coffee professional. 
            Catalog technical agricultural metadata and track terroir impact with absolute precision.
          </p>
        </div>

        {/* Feature Matrix */}
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-8 mt-32 border-t border-zinc-100 pt-20">
          <div className="group space-y-6">
            <div className="h-14 w-14 rounded-[2rem] bg-zinc-50 flex items-center justify-center text-zinc-900 shadow-inner group-hover:bg-zinc-900 group-hover:text-white transition-all duration-500">
              <Microscope size={28} />
            </div>
            <h3 className="text-xs font-black uppercase tracking-[0.2em]">Agricultural Context</h3>
            <p className="text-sm text-zinc-500 leading-relaxed font-medium">
              Log variety, process, and elevation (MASL) to map the genetic and environmental factors behind every discovery.
            </p>
          </div>

          <div className="group space-y-6">
            <div className="h-14 w-14 rounded-[2rem] bg-zinc-50 flex items-center justify-center text-zinc-900 shadow-inner group-hover:bg-zinc-900 group-hover:text-white transition-all duration-500">
              <Coffee size={28} />
            </div>
            <h3 className="text-xs font-black uppercase tracking-[0.2em]">Sensory Analysis</h3>
            <p className="text-sm text-zinc-500 leading-relaxed font-medium">
              Record nuances using a standardized sensory lexicon. Trace acidity, mouthfeel, and complex chemical flavor profiles.
            </p>
          </div>

          <div className="group space-y-6">
            <div className="h-14 w-14 rounded-[2rem] bg-zinc-50 flex items-center justify-center text-zinc-900 shadow-inner group-hover:bg-zinc-900 group-hover:text-white transition-all duration-500">
              <Shield size={28} />
            </div>
            <h3 className="text-xs font-black uppercase tracking-[0.2em]">Privacy Protocol</h3>
            <p className="text-sm text-zinc-500 leading-relaxed font-medium">
              Your discovery data is protected by Supabase RLS. Your archive is private by default and owned exclusively by you.
            </p>
          </div>
        </div>
      </main>

      {/* Verification Footer */}
      <footer className="border-t border-zinc-50 bg-zinc-50/50 mt-20 px-6 py-24">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row justify-between items-start md:items-center gap-16">
          <div className="space-y-4">
            <div className="text-2xl font-black italic uppercase tracking-tighter">Terroir</div>
            <p className="text-[10px] font-bold text-zinc-300 uppercase tracking-[0.4em]">Archiving Excellence since 2026</p>
          </div>
          
          <div className="flex flex-wrap gap-12 border-l border-zinc-200 pl-12">
            <Link href="/privacy" className="group flex flex-col gap-1">
              <span className="text-[10px] font-black uppercase tracking-[0.25em] text-zinc-400 group-hover:text-zinc-900 transition-colors">Privacy Policy</span>
              <span className="text-[10px] font-bold text-zinc-300 italic">Data Usage Agreement</span>
            </Link>
            <Link href="/terms" className="group flex flex-col gap-1">
              <span className="text-[10px] font-black uppercase tracking-[0.25em] text-zinc-400 group-hover:text-zinc-900 transition-colors">Terms of Service</span>
              <span className="text-[10px] font-bold text-zinc-300 italic">Access Protocol</span>
            </Link>
          </div>
        </div>
      </footer>
    </div>
  )
}