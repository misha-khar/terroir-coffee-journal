import { createClient } from '@/lib/supabase/server'
import { logout } from '@/app/actions'
import { Coffee, MapPin, Star, Calendar } from 'lucide-react' // Using Lucide for clean icons

interface CoffeeLog {
  id: string;
  roaster_name: string;
  origin_country: string;
  entry_type: 'cafe' | 'bag';
  rating: number;
  created_at: string;
}

export default async function DashboardPage() {
  const supabase = await createClient()
  
  // 1. Get User
  const { data: { user } } = await supabase.auth.getUser()

  // 2. Fetch Logs (RLS handles the filtering by user_id)
  const { data: logs, error } = await supabase
    .from('coffee_entries')
    .select('*')
    .order('created_at', { ascending: false })

  return (
    <div className="min-h-screen bg-zinc-50 pb-20">
      {/* Top Navigation */}
      <nav className="sticky top-0 z-10 border-b bg-white/80 backdrop-blur-md px-6 py-4">
        <div className="mx-auto flex max-w-2xl items-center justify-between">
          <h1 className="text-xl font-bold tracking-tight text-zinc-900">The Shelf</h1>
          <form action={logout}>
            <button className="text-sm font-medium text-zinc-500 hover:text-red-600 transition-colors">
              Sign Out
            </button>
          </form>
        </div>
      </nav>

      <main className="mx-auto max-w-2xl px-6 py-10">
        {/* Welcome Header */}
        <div className="mb-10">
          <h2 className="text-3xl font-bold text-zinc-900">
            Hey, {user?.user_metadata?.full_name?.split(' ')[0] || 'Explorer'}
          </h2>
          <p className="text-zinc-500">You've discovered {logs?.length || 0} coffees so far.</p>
        </div>

        {/* The Log List */}
        <div className="space-y-4">
          {logs && logs.length > 0 ? (
            logs.map((log) => (
              <div 
                key={log.id} 
                className="group relative flex items-center justify-between rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm transition-all hover:shadow-md"
              >
                <div className="flex items-center gap-4">
                  {/* Visual indicator for Cafe vs Bag */}
                  <div className={`flex h-12 w-12 items-center justify-center rounded-full ${
                    log.entry_type === 'cafe' ? 'bg-orange-50 text-orange-600' : 'bg-blue-50 text-blue-600'
                  }`}>
                    {log.entry_type === 'cafe' ? <MapPin size={20} /> : <Coffee size={20} />}
                  </div>
                  
                  <div>
                    <h3 className="font-bold text-zinc-900">{log.roaster_name}</h3>
                    <p className="text-sm text-zinc-500">{log.origin_country}</p>
                  </div>
                </div>

                <div className="flex flex-col items-end gap-1">
                  <div className="flex items-center gap-1 font-bold text-zinc-900">
                    <span>{log.rating}</span>
                    <Star size={14} className="fill-yellow-400 text-yellow-400" />
                  </div>
                  <div className="flex items-center gap-1 text-[10px] uppercase tracking-wider text-zinc-400">
                    <Calendar size={10} />
                    {new Date(log.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                  </div>
                </div>
              </div>
            ))
          ) : (
            /* Empty State */
            <div className="flex flex-col items-center justify-center rounded-3xl border-2 border-dashed border-zinc-200 py-20 text-center">
              <div className="mb-4 text-4xl opacity-20">☕</div>
              <p className="text-zinc-500">No logs yet. Your coffee journey is a blank slate.</p>
            </div>
          )}
        </div>
      </main>

      {/* Floating Action Button (FAB) for adding new logs */}
      <div className="fixed bottom-8 left-1/2 -translate-x-1/2">
        <button className="flex items-center gap-2 rounded-full bg-zinc-900 px-6 py-4 font-bold text-white shadow-xl transition-all hover:scale-105 active:scale-95">
          <span>+ Log a Coffee</span>
        </button>
      </div>
    </div>
  )
}