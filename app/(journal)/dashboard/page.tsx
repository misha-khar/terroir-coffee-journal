import { createClient } from '@/lib/supabase/server'
import { signOut } from '@/app/actions'
import DashboardHub from '@/components/DashboardHub'
import { Settings, LogOut } from 'lucide-react'
import Link from 'next/link'

export interface CoffeeLog {
  id: string
  coffee_name: string | null
  roaster_name: string
  origin_country: string
  entry_type: 'Cafe' | 'At Home'
  cafe_name: string | null
  brewing_type: string | null
  buy_again: 'Yes' | 'No' | 'Maybe' | null
  logged_at: string
  rating: number
  flavor_notes: string[]
  notes: string
  metadata: {
    variety?: string
    elevation?: string
    process?: string
  }
}

export default async function DashboardPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  const { data: logs } = await supabase
    .from('coffee_entries')
    .select('roaster_name, cafe_name')

  const displayName = user?.user_metadata?.screen_name || 'Explorer'
  const experienceLevel = user?.user_metadata?.experience_level || 'Beginner'
  
  const roasterList = Array.from(new Set(logs?.map(l => l.roaster_name) || [])).sort()
  const cafeList = Array.from(new Set(logs?.map(l => l.cafe_name).filter(Boolean) || [])).sort()

  return (
    <div className="min-h-screen bg-[#FAFAFA] text-zinc-900 font-sans selection:bg-zinc-900 selection:text-white">
      <nav className="sticky top-0 z-40 bg-white/80 backdrop-blur-xl border-b border-zinc-100 px-6 py-4">
        <div className="mx-auto max-w-2xl flex items-center justify-between">
          <div className="flex items-center gap-3">
            <span className="text-xs font-black uppercase tracking-[0.3em] italic">Welcome, {displayName}</span><br />
            <span className="text-xs font-gray uppercase tracking-[0.3em] italic">Current Level: {experienceLevel}</span>
          </div>
          <div className="flex items-center gap-2">
            <Link href="/settings" className="p-3 text-zinc-400 hover:text-zinc-900 transition-colors rounded-xl hover:bg-zinc-50"><Settings size={20} /></Link>
            <form action={signOut}><button className="p-3 text-zinc-400 hover:text-red-500 transition-colors rounded-xl hover:bg-red-50"><LogOut size={20} /></button></form>
          </div>
        </div>
      </nav>

      <main className="mx-auto max-w-2xl px-6 py-12 md:py-24">
        <header className="mb-16 space-y-4">
          <h1 className="text-6xl md:text-8xl font-black italic uppercase tracking-tighter leading-[0.85]">
            Vault<br />Access
          </h1>
        </header>

        <DashboardHub roasterList={roasterList} experienceLevel={experienceLevel} cafeList={cafeList as string[]} />
      </main>
    </div>
  )
}