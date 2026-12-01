'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { User } from '@supabase/supabase-js'
import LogEntryForm from './LogEntryForm'
import {
  BarChart3, ShieldCheck, Plus, ArrowRight, Sparkles, FlaskConical, Scale, ScanSearch, Coffee
} from 'lucide-react'

interface DashboardHubProps {
  user: User | null
  experienceLevel: string
  isAdmin: boolean // Verified admin status passed from server
  canTrain: boolean // Verified on the server: AI & Advanced Logging or above
  canCompare: boolean // Verified on the server: Beta Tester or above
  canMatch: boolean // "Will I like it?" — verified on the server: Beta Tester or above
  canBrew: boolean // Brew Buddy — verified on the server: Beta Tester or above
}

export default function DashboardHub({ user, experienceLevel, isAdmin, canTrain, canCompare, canMatch, canBrew }: DashboardHubProps) {
  const router = useRouter()
  const searchParams = useSearchParams()
  const [isLogging, setIsLogging] = useState(false)
  const [importCode, setImportCode] = useState<string | null>(null)

  // --- DEEP LINK LISTENER ---
  useEffect(() => {
    const code = searchParams.get('import')
    if (code) {
      setImportCode(code.toUpperCase())
      setIsLogging(true)

      const params = new URLSearchParams(searchParams.toString())
      params.delete('import')
      const newUrl = `${window.location.pathname}${params.toString() ? `?${params.toString()}` : ''}`
      router.replace(newUrl)
    }
  }, [searchParams, router])

  return (
    <div className="flex flex-col gap-6 w-full transition-colors duration-300">
      {/* Action 01: Log Coffee */}
      <button
        onClick={() => {
          setImportCode(null)
          setIsLogging(true)
        }}
        className="group relative w-full aspect-[16/6] md:aspect-[16/4] overflow-hidden rounded-[2.5rem] bg-primary p-8 text-primary-foreground shadow-2xl transition-all hover:scale-[1.01] active:scale-[0.99] flex flex-col justify-center items-start text-left"
      >
        <Plus className="absolute top-1/2 -translate-y-1/2 right-12 text-primary-foreground/20 group-hover:text-primary-foreground transition-colors" size={40} strokeWidth={3} />
        <div className="space-y-1">
          <h2 className="text-3xl md:text-4xl font-black italic uppercase tracking-tighter leading-none">Log a Coffee</h2>
        </div>
      </button>

      {/* Action: Train (AI & Advanced Logging and above) */}
      {canTrain && (
        <Link
          href="/train"
          className="group relative w-full aspect-[16/6] md:aspect-[16/4] overflow-hidden rounded-[2.5rem] bg-primary p-8 text-primary-foreground shadow-2xl transition-all hover:scale-[1.01] active:scale-[0.99] flex flex-col justify-center items-start text-left"
        >
          <div className="absolute top-1/2 -translate-y-1/2 right-12 flex items-center gap-4">
            <FlaskConical
              className="text-primary-foreground/20 group-hover:text-primary-foreground transition-colors"
              size={40}
              strokeWidth={3}
            />
          </div>
          <div className="relative z-10 space-y-1">
            <div className="flex items-center gap-3">
              <h2 className="text-3xl md:text-4xl font-black italic uppercase tracking-tighter leading-none">
                Train
              </h2>
              <span className="bg-white/10 backdrop-blur-md text-primary-foreground text-[8px] font-black px-2 py-0.5 rounded-full uppercase tracking-widest border border-white/10">
                Tester
              </span>
            </div>
            <p className="text-[10px] font-black uppercase tracking-[0.2em] text-primary-foreground/50 italic">
              Brewers Cup Training Sessions
            </p>
          </div>
          <div className="absolute -right-4 -bottom-4 h-32 w-32 bg-white/10 blur-3xl rounded-full" />
        </Link>
      )}

      {/* Action: Will I like it? (Beta Tester and above) */}
      {canMatch && (
        <Link
          href="/match"
          className="group relative w-full aspect-[16/6] md:aspect-[16/4] overflow-hidden rounded-[2.5rem] bg-card border border-border p-8 text-foreground shadow-sm transition-all hover:shadow-xl hover:border-primary/20 hover:scale-[1.01] active:scale-[0.99] flex flex-col justify-center items-start text-left"
        >
          <ScanSearch className="absolute top-1/2 -translate-y-1/2 right-12 text-muted-foreground/20 group-hover:text-foreground transition-colors" size={40} strokeWidth={3} />
          <div className="space-y-1">
            <div className="flex items-center gap-3">
              <h2 className="text-3xl md:text-4xl font-black italic uppercase tracking-tighter leading-none">Will I Like It?</h2>
              <span className="bg-muted text-muted-foreground text-[8px] font-black px-2 py-0.5 rounded-full uppercase tracking-widest border border-border">Beta</span>
            </div>
            <p className="text-[10px] font-black uppercase tracking-[0.2em] text-muted-foreground/50 italic">Check a bag before you buy</p>
          </div>
        </Link>
      )}

      {/* Action: Brew Buddy (Beta Tester and above) */}
      {canBrew && (
        <Link
          href="/brew"
          className="group relative w-full aspect-[16/6] md:aspect-[16/4] overflow-hidden rounded-[2.5rem] bg-card border border-border p-8 text-foreground shadow-sm transition-all hover:shadow-xl hover:border-primary/20 hover:scale-[1.01] active:scale-[0.99] flex flex-col justify-center items-start text-left"
        >
          <Coffee className="absolute top-1/2 -translate-y-1/2 right-12 text-muted-foreground/20 group-hover:text-foreground transition-colors" size={40} strokeWidth={3} />
          <div className="space-y-1">
            <div className="flex items-center gap-3">
              <h2 className="text-3xl md:text-4xl font-black italic uppercase tracking-tighter leading-none">Brew Buddy</h2>
              <span className="bg-muted text-muted-foreground text-[8px] font-black px-2 py-0.5 rounded-full uppercase tracking-widest border border-border">Beta</span>
            </div>
            <p className="text-[10px] font-black uppercase tracking-[0.2em] text-muted-foreground/50 italic">A recipe for your gear</p>
          </div>
        </Link>
      )}

      {/* Action 02: View Archive */}
      <Link
        href="/archive"
        className="group relative w-full aspect-[16/6] md:aspect-[16/4] overflow-hidden rounded-[2.5rem] bg-card border border-border p-8 text-foreground shadow-sm transition-all hover:shadow-xl hover:border-primary/20 hover:scale-[1.01] active:scale-[0.99] flex flex-col justify-center items-start text-left"
      >
        <ArrowRight className="absolute top-1/2 -translate-y-1/2 right-12 text-muted-foreground/30 group-hover:text-foreground transition-all -translate-x-2 group-hover:translate-x-0" size={40} strokeWidth={3} />
        <div className="space-y-1">
          <h2 className="text-3xl md:text-4xl font-black italic uppercase tracking-tighter leading-none">View Past Entries</h2>
        </div>
      </Link>

      {/* Action: Compare Coffees (Beta Tester and above) */}
      {canCompare && (
        <Link
          href="/dashboard/comparison"
          className="group relative w-full aspect-[16/6] md:aspect-[16/4] overflow-hidden rounded-[2.5rem] bg-card border border-border p-8 text-foreground shadow-sm transition-all hover:shadow-xl hover:border-primary/20 hover:scale-[1.01] active:scale-[0.99] flex flex-col justify-center items-start text-left"
        >
          <Scale className="absolute top-1/2 -translate-y-1/2 right-12 text-muted-foreground/20 group-hover:text-foreground transition-colors" size={40} strokeWidth={3} />
          <div className="space-y-1">
            <h2 className="text-3xl md:text-4xl font-black italic uppercase tracking-tighter leading-none">Compare Coffees</h2>
            <p className="text-[10px] font-black uppercase tracking-[0.2em] text-muted-foreground/50 italic">Two of your coffees, side by side</p>
          </div>
        </Link>
      )}

      {/* Action 03: My Stats */}
      <Link
        href="/stats"
        className="group relative w-full aspect-[16/6] md:aspect-[16/4] overflow-hidden rounded-[2.5rem] bg-card border border-border p-8 text-foreground shadow-sm transition-all hover:shadow-xl hover:border-primary/20 hover:scale-[1.01] active:scale-[0.99] flex flex-col justify-center items-start text-left"
      >
        <BarChart3 className="absolute top-1/2 -translate-y-1/2 right-12 text-muted-foreground/20 group-hover:text-foreground transition-colors" size={40} strokeWidth={3} />
        <div className="space-y-1">
          <h2 className="text-3xl md:text-4xl font-black italic uppercase tracking-tighter leading-none">My Stats</h2>
        </div>
      </Link>

      {/* Action 04: AI Insights */}
      <Link
        href="/recs"
        className="group relative w-full aspect-[16/6] md:aspect-[16/4] overflow-hidden rounded-[2.5rem] bg-card border border-border p-8 text-foreground shadow-sm transition-all hover:shadow-xl hover:border-primary/20 hover:scale-[1.01] active:scale-[0.99] flex flex-col justify-center items-start text-left"
      >
        <div className="absolute top-1/2 -translate-y-1/2 right-12 flex flex-col items-end gap-2">
          <Sparkles className="text-muted-foreground/30 group-hover:text-foreground transition-colors" size={32} strokeWidth={3} />
        </div>
        <div className="space-y-1">
          <h2 className="text-3xl md:text-4xl font-black italic uppercase tracking-tighter leading-none">AI Insights & Recs</h2>
        </div>
      </Link>

      {/* Action 05: Admin Terminal (Verified Admin Only) */}
      {isAdmin && (
        <Link
          href="/admin"
          className="group relative w-full aspect-[16/6] md:aspect-[16/4] overflow-hidden rounded-[2.5rem] bg-primary p-8 text-primary-foreground shadow-2xl transition-all hover:scale-[1.01] active:scale-[0.99] flex flex-col justify-center items-start text-left"
        >
          <div className="absolute top-1/2 -translate-y-1/2 right-12 flex items-center gap-4">
            <ShieldCheck className="text-primary-foreground/20 group-hover:text-primary-foreground transition-colors" size={40} strokeWidth={3} />
          </div>
          <div className="space-y-1">
            <h2 className="text-3xl md:text-4xl font-black italic uppercase tracking-tighter leading-none">Admin Terminal</h2>
            <p className="text-[10px] font-black uppercase tracking-[0.2em] text-primary-foreground/50 italic">System Management</p>
          </div>
          <div className="absolute -right-4 -bottom-4 h-32 w-32 bg-white/5 blur-3xl rounded-full" />
        </Link>
      )}

      {isLogging && (
        <div className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-background/60 backdrop-blur-md p-4 animate-in fade-in duration-300">
          <LogEntryForm
            experienceLevel={experienceLevel}
            initialImportCode={importCode}
            onClose={() => {
              setIsLogging(false)
              setImportCode(null)
            }}
          />
        </div>
      )}
    </div>
  )
}