// app/(journal)/admin/page.tsx
import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import Link from 'next/link'
import { ArrowLeft, Users, Zap, Search, Activity, ArrowRight, Clock, X } from 'lucide-react'
import {
  getAdminUserStats,
  getRecentRoasters,
  getGlobalCatalog,
  getNormalizationFeed,
  undoNormalization,
  approveUser,
  dismissWaitlistUser,
} from '@/app/actions'
import RoasterManager from '@/components/RoasterManager'
import AdminCatalogFilter from '@/components/AdminCatalogFilter'
import AdminViewSelector from '@/components/AdminViewSelector'

const VALID_VIEWS = new Set(['requests', 'users', 'ai', 'roasters', 'catalog'])

export default async function AdminPage({
  searchParams,
}: {
  searchParams: Promise<{ view?: string; q?: string; sort?: string }>
}) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) redirect('/')
  const { data: profile } = await supabase
    .from('profiles')
    .select('is_admin')
    .eq('id', user.id)
    .single()

  if (profile?.is_admin !== true) redirect('/dashboard')

  const params = await searchParams
  const view = VALID_VIEWS.has(params.view ?? '') ? (params.view as string) : 'requests'
  const query = params.q || ''
  const sort = (params.sort as 'total_logs' | 'avg_rating') || 'total_logs'

  // Only fetch what the active view needs
  const needsUsers   = view === 'requests' || view === 'users'
  const userStats    = needsUsers ? await getAdminUserStats() : []
  const pendingUsers = userStats.filter(u => !u.approved && !u.waitlistIgnored)
  const activeUsers  = userStats.filter(u =>  u.approved)

  const recentRoasters = view === 'roasters' ? await getRecentRoasters() : []
  const catalog        = view === 'catalog'  ? await getGlobalCatalog(query, sort) : []
  const aiFeed         = view === 'ai'       ? await getNormalizationFeed() : []

  return (
    <div className="min-h-screen bg-[#FDFDFC] pb-20 font-sans selection:bg-zinc-900 selection:text-white">
      <nav className="sticky top-0 z-30 border-b border-zinc-100 bg-white/70 backdrop-blur-lg px-4 py-4">
        <div className="mx-auto max-w-xl flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Link href="/dashboard" className="text-zinc-400 hover:text-zinc-900 transition-colors">
              <ArrowLeft size={20} />
            </Link>
            <span className="font-bold tracking-tight text-zinc-900 italic uppercase hidden sm:block">Admin</span>
          </div>
          <AdminViewSelector currentView={view} pendingCount={pendingUsers.length} />
          <div className="h-2 w-2 rounded-full bg-green-500 animate-pulse" />
        </div>
      </nav>

      <main className="mx-auto max-w-xl px-4 py-12">

        {/* ACCESS REQUESTS */}
        {view === 'requests' && (
          <section className="space-y-6">
            <header className="flex items-center justify-between px-2">
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-xl bg-amber-500 flex items-center justify-center text-white shadow-lg shadow-amber-100">
                  <Clock size={20} />
                </div>
                <h2 className="text-xs font-black uppercase tracking-[0.2em] text-zinc-900 italic">Access Requests</h2>
              </div>
              {pendingUsers.length > 0 && (
                <span className="text-[10px] font-black text-amber-500 uppercase tracking-widest">{pendingUsers.length} Pending</span>
              )}
            </header>
            <div className="rounded-[2.5rem] border border-zinc-100 bg-white overflow-hidden shadow-sm">
              {pendingUsers.length > 0 ? (
                pendingUsers.map((u) => (
                  <div key={u.id} className="px-8 py-6 border-b border-zinc-50 last:border-0 flex items-center gap-4 hover:bg-zinc-50/50 transition-colors">
                    <div className="space-y-1 min-w-0 flex-1">
                      <span className="text-sm font-black uppercase italic tracking-tight text-zinc-900 block truncate">{u.name}</span>
                      <p className="text-[10px] font-bold text-zinc-400 font-mono truncate">{u.email}</p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      {/* Dismiss */}
                      <form action={async (formData) => {
                        'use server'
                        await dismissWaitlistUser(formData)
                      }}>
                        <input type="hidden" name="user_id" value={u.id} />
                        <button
                          type="submit"
                          title="Dismiss"
                          className="h-9 w-9 flex items-center justify-center rounded-xl bg-zinc-100 text-zinc-400 hover:bg-zinc-200 hover:text-zinc-700 active:scale-95 transition-all"
                        >
                          <X size={14} />
                        </button>
                      </form>
                      {/* Approve */}
                      <form action={async (formData) => {
                        'use server'
                        await approveUser(formData)
                      }}>
                        <input type="hidden" name="user_id" value={u.id} />
                        <button
                          type="submit"
                          className="px-5 py-2.5 rounded-xl bg-zinc-900 text-white text-[9px] font-black uppercase tracking-widest hover:bg-zinc-700 active:scale-95 transition-all shadow-md"
                        >
                          Approve
                        </button>
                      </form>
                    </div>
                  </div>
                ))
              ) : (
                <div className="p-16 text-center text-[10px] font-black uppercase tracking-widest text-zinc-300 italic">No pending requests.</div>
              )}
            </div>
          </section>
        )}

        {/* ACTIVE DISCOVERERS */}
        {view === 'users' && (
          <section className="space-y-6">
            <header className="flex items-center justify-between px-2">
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-xl bg-zinc-900 flex items-center justify-center text-white shadow-lg shadow-zinc-200">
                  <Users size={20} />
                </div>
                <h2 className="text-xs font-black uppercase tracking-[0.2em] text-zinc-900 italic">Active Discoverers</h2>
              </div>
              <span className="text-[10px] font-black text-zinc-300 uppercase tracking-widest">{activeUsers.length} Total</span>
            </header>
            <div className="rounded-[2.5rem] border border-zinc-100 bg-white overflow-hidden shadow-sm">
              {activeUsers.length > 0 ? (
                activeUsers.map((u) => (
                  <div key={u.id} className="px-8 py-6 border-b border-zinc-50 last:border-0 flex justify-between items-center hover:bg-zinc-50/50 transition-colors">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-black uppercase italic tracking-tight text-zinc-900">{u.name}</span>
                        {u.isTester && <span className="bg-zinc-900 text-white text-[7px] font-black px-2 py-0.5 rounded-full uppercase tracking-[0.1em]">Tester</span>}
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
                <div className="p-16 text-center text-[10px] font-black uppercase tracking-widest text-zinc-300 italic">Telemetry silent.</div>
              )}
            </div>
          </section>
        )}

        {/* NEURAL RECONCILIATION */}
        {view === 'ai' && (
          <section className="space-y-6">
            <header className="flex items-center gap-3 px-2">
              <div className="h-10 w-10 rounded-xl bg-indigo-600 flex items-center justify-center text-white shadow-lg shadow-indigo-100">
                <Activity size={20} />
              </div>
              <h2 className="text-xs font-black uppercase tracking-[0.2em] text-zinc-900 italic">Neural Reconciliation</h2>
            </header>
            <div className="rounded-[2.5rem] border border-zinc-100 bg-white overflow-hidden shadow-sm divide-y divide-zinc-50">
              {aiFeed.length > 0 ? (
                aiFeed.map((log) => (
                  <div key={log.id} className="px-8 py-6 hover:bg-zinc-50/50 transition-colors">
                    <div className="flex justify-between items-center gap-4">
                      <div className="space-y-1 min-w-0">
                        <p className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest">
                          {new Date(log.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </p>
                        <div className="flex items-center gap-2 truncate">
                          <span className="text-[11px] font-bold text-zinc-400 line-through decoration-zinc-200">{log.original_name}</span>
                          <ArrowRight size={10} className="text-zinc-300 shrink-0" />
                          <span className="text-[11px] font-black text-indigo-600 uppercase italic truncate">{log.normalized_name}</span>
                        </div>
                      </div>
                      {log.was_changed && (
                        <div className="flex items-center gap-2">
                          <span className="hidden md:block bg-indigo-50 text-indigo-600 text-[8px] font-black px-2 py-0.5 rounded-full uppercase tracking-tighter">Merged</span>
                          <form action={async () => {
                            'use server'
                            await undoNormalization(log.id)
                          }}>
                            <button className="h-9 px-4 rounded-xl bg-zinc-900 text-white text-[9px] font-black uppercase tracking-widest hover:bg-zinc-800 active:scale-95 transition-all shadow-md">
                              Revert
                            </button>
                          </form>
                        </div>
                      )}
                    </div>
                  </div>
                ))
              ) : (
                <div className="p-12 text-center text-[10px] font-black uppercase tracking-widest text-zinc-300 italic">AI Clerk idle.</div>
              )}
            </div>
          </section>
        )}

        {/* ROASTER MANAGEMENT */}
        {view === 'roasters' && <RoasterManager initialRoasters={recentRoasters} />}

        {/* GLOBAL TRENDS */}
        {view === 'catalog' && (
          <section className="space-y-6">
            <header className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between px-2">
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-xl bg-zinc-900 flex items-center justify-center text-white shadow-lg shadow-zinc-200">
                  <Search size={20} />
                </div>
                <h2 className="text-xs font-black uppercase tracking-[0.2em] text-zinc-900 italic">Global Trends</h2>
              </div>
              <AdminCatalogFilter initialQuery={query} initialSort={sort} />
            </header>
            <div className="rounded-[2.5rem] border border-zinc-100 bg-white overflow-hidden shadow-sm">
              {catalog.length > 0 ? (
                catalog.map((coffee) => (
                  <div key={coffee.canonical_slug} className="px-8 py-6 border-b border-zinc-50 last:border-0 flex justify-between items-center hover:bg-zinc-50/50 transition-colors animate-in fade-in">
                    <div className="space-y-1">
                      <span className="text-sm font-black uppercase italic tracking-tight text-zinc-900">{coffee.coffee_name}</span>
                      <p className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest">
                        {coffee.roaster} • {coffee.avg_rating} ★
                      </p>
                    </div>
                    <div className="text-right">
                      <span className="text-2xl font-black italic tracking-tighter text-zinc-900">{coffee.total_logs}</span>
                      <p className="text-[8px] font-black uppercase tracking-widest text-zinc-300">Global Logs</p>
                    </div>
                  </div>
                ))
              ) : (
                <div className="p-16 text-center text-[10px] font-black uppercase tracking-widest text-zinc-300 italic">No matches in catalog.</div>
              )}
            </div>
          </section>
        )}

        {/* FOOTER */}
        <div className="pt-12 border-t border-zinc-100 flex items-center gap-2 px-2">
          <Zap size={12} className="text-zinc-300" />
          <p className="text-[9px] font-black uppercase tracking-[0.3em] text-zinc-300">
            System Version: 1.5.5 // Vaulted Intelligence: Verified
          </p>
        </div>
      </main>
    </div>
  )
}
