import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import Link from 'next/link'
import { ArrowLeft, ShieldAlert, Users, Factory, Zap, Search } from 'lucide-react'
import { getAdminUserStats, getRecentRoasters } from '@/app/actions'

export default async function AdminPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  // 1. Strict Server-Side Security
  if (user?.user_metadata?.is_admin !== true) {
    redirect('/dashboard')
  }

  // 2. Fetch Administration Data
  const userStats = await getAdminUserStats()
  const recentRoasters = await getRecentRoasters()

  return (
    <div className="min-h-screen bg-[#FDFDFC] pb-20 font-sans selection:bg-zinc-900 selection:text-white">
      {/* Navigation */}
      <nav className="sticky top-0 z-30 border-b border-zinc-100 bg-white/70 backdrop-blur-lg px-4 py-4">
        <div className="mx-auto max-w-xl flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Link href="/dashboard" className="text-zinc-400 hover:text-zinc-900 transition-colors">
              <ArrowLeft size={20} />
            </Link>
            <span className="font-bold tracking-tight text-zinc-900 italic uppercase">Admin Terminal</span>
          </div>
          <div className="h-2 w-2 rounded-full bg-green-500 animate-pulse" />
        </div>
      </nav>

      <main className="mx-auto max-w-xl px-4 py-12 space-y-12">
        
        {/* SECTION 01: ACTIVE DISCOVERERS */}
        <section className="space-y-6">
          <header className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-xl bg-zinc-900 flex items-center justify-center text-white shadow-lg shadow-zinc-200">
                <Users size={20} />
              </div>
              <h2 className="text-xs font-black uppercase tracking-[0.2em] text-zinc-900 italic">Active Discoverers</h2>
            </div>
            <span className="text-[10px] font-black text-zinc-300 uppercase tracking-widest">{userStats.length} Total</span>
          </header>
          
          <div className="rounded-[2.5rem] border border-zinc-100 bg-white overflow-hidden shadow-sm">
            {userStats.length > 0 ? (
              userStats.map((u) => (
                <div key={u.id} className="px-8 py-6 border-b border-zinc-50 last:border-0 flex justify-between items-center group hover:bg-zinc-50/50 transition-colors">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-black uppercase italic tracking-tight text-zinc-900">{u.name}</span>
                      {u.isTester && (
                        <span className="bg-zinc-900 text-white text-[7px] font-black px-2 py-0.5 rounded-full uppercase tracking-[0.1em]">Tester</span>
                      )}
                    </div>
                    <p className="text-[10px] font-bold text-zinc-400 font-mono">{u.email}</p>
                  </div>
                  <div className="text-right">
                    <span className="text-2xl font-black italic tracking-tighter text-zinc-900">{u.entryCount}</span>
                    <p className="text-[8px] font-black uppercase tracking-widest text-zinc-300">Entries</p>
                  </div>
                </div>
              ))
            ) : (
              <div className="p-16 text-center">
                <p className="text-[10px] font-black uppercase tracking-widest text-zinc-300 italic">No telemetry detected.</p>
              </div>
            )}
          </div>
        </section>

        {/* SECTION 02: RECENT GLOBAL ROASTERS */}
        <section className="space-y-6">
          <header className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-zinc-900 flex items-center justify-center text-white shadow-lg shadow-zinc-200">
              <Factory size={20} />
            </div>
            <h2 className="text-xs font-black uppercase tracking-[0.2em] text-zinc-900 italic">Global Roaster Intake</h2>
          </header>
          
          <div className="rounded-[2.5rem] border border-zinc-100 bg-white overflow-hidden shadow-sm">
            {recentRoasters.length > 0 ? (
              recentRoasters.map((roaster, i) => (
                <div key={i} className="px-8 py-5 border-b border-zinc-50 last:border-0 flex justify-between items-center hover:bg-zinc-50/50 transition-colors">
                  <span className="text-sm font-black uppercase italic tracking-tight text-zinc-900">{roaster.name}</span>
                  <div className="flex flex-col items-end">
                    <span className="text-[9px] font-black text-zinc-300 uppercase italic">
                      {new Date(roaster.created_at).toLocaleDateString()}
                    </span>
                  </div>
                </div>
              ))
            ) : (
              <div className="p-12 text-center">
                <p className="text-[10px] font-black uppercase tracking-widest text-zinc-300 italic">Global list is empty.</p>
              </div>
            )}
          </div>
        </section>

        {/* SECTION 03: SYSTEM LOGS (STATIC) */}
        <section className="pt-8 border-t border-zinc-100">
            <div className="flex items-center gap-2 px-8">
                <Zap size={12} className="text-zinc-300" />
                <p className="text-[9px] font-black uppercase tracking-[0.3em] text-zinc-300">
                    System Version: 1.0.4 // Cohort Gating: Active
                </p>
            </div>
        </section>
      </main>
    </div>
  )
}