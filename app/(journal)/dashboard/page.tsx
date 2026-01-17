import { createClient } from '@/lib/supabase/server'
import { logout } from '@/app/actions'
import LogController from '@/components/LogController'
import { Star, MapPin, Coffee, Calendar } from 'lucide-react'

export default async function DashboardPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  const { data: logs } = await supabase.from('coffee_entries').select('*').order('created_at', { ascending: false })

  return (
    <div className="min-h-screen bg-[#FDFDFC] pb-32">
      <nav className="sticky top-0 z-30 border-b border-zinc-100 bg-white/70 backdrop-blur-lg px-6 py-4 flex justify-between items-center">
        <span className="font-bold tracking-tighter text-xl">Terroir</span>
        <form action={logout}><button className="text-[10px] font-bold uppercase tracking-widest text-zinc-400">Sign Out</button></form>
      </nav>

      <main className="mx-auto max-w-2xl px-6 py-12">
        <header className="mb-12">
          <h2 className="text-4xl font-black italic tracking-tight">The Shelf</h2>
          <p className="text-zinc-400 font-medium">Logged discoveries: {logs?.length || 0}</p>
        </header>

        {/* We pass logs to the LogController to enable the "Edit" clicks */}
        <LogController initialLogs={logs || []} />
      </main>
    </div>
  )
}