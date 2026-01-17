import { createClient } from '@/lib/supabase/server'
import { logout } from '@/app/actions'
import LogController from '@/components/LogController'
import { Coffee, MapPin, Star, Calendar, Bookmark } from 'lucide-react'

// Define the shape of our coffee logs for TypeScript
interface CoffeeLog {
  id: string
  roaster_name: string
  origin_country: string
  entry_type: 'cafe' | 'bag'
  rating: number
  flavor_notes: string[]
  created_at: string
}

export default async function DashboardPage() {
  const supabase = await createClient()
  
  // 1. Get current authenticated user
  const { data: { user } } = await supabase.auth.getUser()

  // 2. Fetch logs from Supabase (RLS ensures privacy)
  const { data: logs } = await supabase
    .from('coffee_entries')
    .select('*')
    .order('created_at', { ascending: false }) as { data: CoffeeLog[] | null }

  const firstName = user?.user_metadata?.full_name?.split(' ')[0] || 'Explorer'

  return (
    <div className="min-h-screen bg-[#FDFDFC] pb-32">
      {/* Navigation */}
      <nav className="sticky top-0 z-30 border-b border-zinc-100 bg-white/70 backdrop-blur-lg px-6 py-4">
        <div className="mx-auto flex max-w-2xl items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="h-8 w-8 rounded-lg bg-zinc-900 flex items-center justify-center text-white text-xs font-bold">
              T
            </div>
            <span className="font-bold tracking-tight text-zinc-900">Terroir</span>
          </div>
          <form action={logout}>
            <button className="text-xs font-bold uppercase tracking-widest text-zinc-400 hover:text-red-500 transition-colors">
              Sign Out
            </button>
          </form>
        </div>
      </nav>

      <main className="mx-auto max-w-2xl px-6 py-12">
        {/* Header Section */}
        <header className="mb-12">
          <h2 className="text-4xl font-black tracking-tight text-zinc-900 italic">
            The Shelf
          </h2>
          <p className="mt-2 text-zinc-500 font-medium">
            Welcome back, {firstName}. You have archived {logs?.length || 0} discoveries.
          </p>
        </header>

        {/* Log List */}
        <div className="space-y-6">
          {logs && logs.length > 0 ? (
            logs.map((log) => (
              <div 
                key={log.id} 
                className="group relative flex flex-col gap-4 rounded-3xl border border-zinc-100 bg-white p-6 shadow-sm transition-all hover:shadow-md hover:border-zinc-200"
              >
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-4">
                    <div className={`flex h-12 w-12 items-center justify-center rounded-2xl ${
                      log.entry_type === 'cafe' ? 'bg-orange-50 text-orange-600' : 'bg-zinc-100 text-zinc-600'
                    }`}>
                      {log.entry_type === 'cafe' ? <MapPin size={22} /> : <Coffee size={22} />}
                    </div>
                    
                    <div>
                      <h3 className="text-lg font-bold text-zinc-900 leading-tight">
                        {log.roaster_name}
                      </h3>
                      <p className="text-sm font-medium text-zinc-500">
                        {log.origin_country}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1 rounded-full bg-zinc-900 px-3 py-1 text-sm font-black text-white">
                    <span>{log.rating}</span>
                    <Star size={12} className="fill-yellow-400 text-yellow-400 border-none" />
                  </div>
                </div>

                {/* Flavor Tags */}
                {log.flavor_notes && log.flavor_notes.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 border-t border-zinc-50 pt-4">
                    {log.flavor_notes.map((note) => (
                      <span 
                        key={note} 
                        className="rounded-full bg-zinc-50 px-2.5 py-1 text-[10px] font-bold uppercase tracking-tight text-zinc-500"
                      >
                        {note}
                      </span>
                    ))}
                  </div>
                )}

                <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-widest text-zinc-300 mt-1">
                  <Calendar size={12} />
                  {new Date(log.created_at).toLocaleDateString('en-US', { 
                    month: 'long', 
                    day: 'numeric', 
                    year: 'numeric' 
                  })}
                </div>
              </div>
            ))
          ) : (
            /* Empty State */
            <div className="flex flex-col items-center justify-center rounded-[2.5rem] border-2 border-dashed border-zinc-100 py-24 text-center bg-white">
              <div className="mb-6 flex h-20 w-20 items-center justify-center rounded-full bg-zinc-50">
                <Bookmark className="text-zinc-200" size={32} />
              </div>
              <h3 className="text-xl font-bold text-zinc-900">Your shelf is empty</h3>
              <p className="mt-2 text-sm text-zinc-400 max-w-[240px]">
                Start your journey by logging your first specialty coffee discovery.
              </p>
            </div>
          )}
        </div>
      </main>

      {/* Floating Log Controller (Handles State & Form) */}
      <LogController />
    </div>
  )
}