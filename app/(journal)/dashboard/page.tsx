// app/(journal)/dashboard/page.tsx
import { createClient } from '@/lib/supabase/server'
import { signOut } from '@/app/actions'
import LogController from '@/components/LogController'

export interface CoffeeLog {
  id: string
  roaster_name: string
  origin_country: string
  entry_type: 'cafe' | 'bag'
  rating: number
  flavor_notes: string[]
  notes: string
  metadata: {
    variety?: string
    elevation?: string
    process?: string
    price?: string
  }
  created_at: string
}

export default async function DashboardPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  const { data: logs } = await supabase
    .from('coffee_entries')
    .select('*')
    .order('created_at', { ascending: false }) as { data: CoffeeLog[] | null }

  const firstName = user?.user_metadata?.full_name?.split(' ')[0] || 'Explorer'

  return (
    <div className="min-h-screen bg-[#FDFDFC] pb-32">
      <nav className="sticky top-0 z-30 border-b border-zinc-100 bg-white/70 backdrop-blur-lg px-4 md:px-6 py-4">
        <div className="mx-auto flex max-w-2xl items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="h-8 w-8 rounded-lg bg-zinc-900 flex items-center justify-center text-white text-[10px] font-black tracking-tighter">
              TR
            </div>
            <span className="font-bold tracking-tight text-zinc-900">Terroir</span>
          </div>
          <form action={signOut}>
            <button className="text-[10px] font-bold uppercase tracking-widest text-zinc-400 hover:text-red-500 transition-colors p-2">
              Sign Out
            </button>
          </form>
        </div>
      </nav>

      <main className="mx-auto max-w-2xl px-4 md:px-6 py-8 md:py-12">
        <header className="mb-8 md:mb-12">
          <h2 className="text-4xl md:text-5xl font-black tracking-tighter text-zinc-900 italic">
            The Shelf
          </h2>
          <p className="mt-2 md:mt-3 text-sm md:text-base text-zinc-400 font-medium leading-relaxed">
            Welcome, {firstName}. You have archived {logs?.length || 0} specialty discoveries.
          </p>
        </header>

        <LogController initialLogs={logs || []} />
      </main>
    </div>
  )
}