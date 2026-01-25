// app/(journal)/dashboard/page.tsx
import { createClient } from '@/lib/supabase/server'
import { signOut } from '@/app/actions'
import DashboardHub from '@/components/DashboardHub'
import { Settings, LogOut } from 'lucide-react'
import Link from 'next/link'
import UpdatesSplash from '@/components/UpdatesSplash' 

export default async function DashboardPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  // Get total logs for the entryCount logic
  const { data: logs, count } = await supabase
    .from('coffee_entries')
    .select('id', { count: 'exact' })

  const displayName = user?.user_metadata?.screen_name || 'Taster'
  const experienceLevel = user?.user_metadata?.experience_level || 'Casual'

  return (
    <div className="min-h-screen bg-[#FAFAFA] text-zinc-900 font-sans selection:bg-zinc-900 selection:text-white flex flex-col">
      <nav className="sticky top-0 z-40 bg-white/80 backdrop-blur-xl border-b border-zinc-100 px-6 py-4">
        <div className="mx-auto max-w-2xl flex items-center justify-between">
          <div className="flex flex-col">
            <span className="text-[10px] font-black uppercase tracking-[0.3em] italic text-zinc-900">Welcome, {displayName}</span>
            <span className="text-[9px] font-bold uppercase tracking-[0.2em] text-zinc-400 italic">Palate: {experienceLevel}</span>
          </div>
          <div className="flex items-center gap-2">
            <Link href="/settings" className="p-3 text-zinc-400 hover:text-zinc-900 transition-colors rounded-xl">
              <Settings size={20} />
            </Link>
            <form action={signOut}>
              <button className="p-3 text-zinc-400 hover:text-red-500 transition-colors rounded-xl">
                <LogOut size={20} />
              </button>
            </form>
          </div>
        </div>
      </nav>

      <main className="flex-1 mx-auto max-w-2xl w-full px-6 py-12 md:py-24">
        <UpdatesSplash />
        <header className="mb-16 space-y-4">
          <h1 className="text-6xl md:text-8xl font-black italic uppercase tracking-tighter leading-[0.85]">
            The<br />Journal
          </h1>
        </header>

        <DashboardHub 
          user={user}
          experienceLevel={experienceLevel} 
        />
      </main>
    </div>
  )
}