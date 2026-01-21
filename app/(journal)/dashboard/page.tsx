// app/(journal)/dashboard/page.tsx
import { createClient } from '@/lib/supabase/server'
import { signOut } from '@/app/actions'
import DashboardHub from '@/components/DashboardHub'
import { Settings, LogOut } from 'lucide-react'
import Link from 'next/link'
import SupportModal from '@/components/SupportModal'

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
    <div className="min-h-screen bg-[#FAFAFA] text-zinc-900 font-sans selection:bg-zinc-900 selection:text-white flex flex-col">
      {/* Navigation */}
      <nav className="sticky top-0 z-40 bg-white/80 backdrop-blur-xl border-b border-zinc-100 px-6 py-4">
        <div className="mx-auto max-w-2xl flex items-center justify-between">
          <div className="flex flex-col">
            <span className="text-[10px] font-black uppercase tracking-[0.3em] italic text-zinc-900">Welcome, {displayName}</span>
            <span className="text-[9px] font-bold uppercase tracking-[0.2em] text-zinc-400 italic">Level: {experienceLevel}</span>
          </div>
          <div className="flex items-center gap-2">
            <Link 
              href="/settings" 
              className="p-3 text-zinc-400 hover:text-zinc-900 transition-colors rounded-xl hover:bg-zinc-50"
            >
              <Settings size={20} />
            </Link>
            <form action={signOut}>
              <button 
                className="p-3 text-zinc-400 hover:text-red-500 transition-colors rounded-xl hover:bg-red-50"
              >
                <LogOut size={20} />
              </button>
            </form>
          </div>
        </div>
      </nav>

      {/* Main Content Area */}
      <main className="flex-1 mx-auto max-w-2xl w-full px-6 py-12 md:py-24">
        <header className="mb-16 space-y-4">
          <h1 className="text-6xl md:text-8xl font-black italic uppercase tracking-tighter leading-[0.85]">
            Vault<br />Access
          </h1>
        </header>

        {/* FIX: Added the 'user' prop here */}
        <DashboardHub 
          user={user}
          roasterList={roasterList} 
          experienceLevel={experienceLevel} 
          cafeList={cafeList as string[]} 
        />
      </main>

      {/* Centered Feedback Footer */}
      <footer className="mx-auto max-w-2xl w-full px-6 py-12 flex justify-center border-t border-zinc-50">
        <SupportModal />
      </footer>
    </div>
  )
}