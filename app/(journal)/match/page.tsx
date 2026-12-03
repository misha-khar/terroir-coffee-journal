import { createClient } from '@/lib/supabase/server'
import { canUse } from '@/lib/access'
import { redirect } from 'next/navigation'
import Link from 'next/link'
import { ArrowLeft, ScanSearch } from 'lucide-react'
import CoffeeMatch from '@/components/CoffeeMatch'

// "Will I like it?" — Beta Tester and up. predictCoffeeMatch re-checks the
// same rule on every request; this redirect only keeps the page tidy.

// The first request after new coffees are logged rebuilds the palate profile
// (a few AI calls), so allow more than the default time.
export const maxDuration = 60

export default async function MatchPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/')

  const { data: profile } = await supabase
    .from('profiles')
    .select('approved, access_tier, is_admin')
    .eq('id', user.id)
    .single()

  if (profile?.approved !== true) redirect('/pending')
  if (!canUse(profile, 'coffeeMatch')) redirect('/dashboard?error=Access+Restricted')

  return (
    <div className="min-h-screen bg-[#FAFAFA] text-zinc-900 font-sans pb-20">
      <nav className="sticky top-0 z-40 bg-white/80 backdrop-blur-xl border-b border-zinc-100 px-6 py-5">
        <div className="mx-auto max-w-2xl flex items-center justify-between">
          <Link href="/dashboard" className="group flex items-center gap-3 bg-white border border-zinc-200 px-5 py-2.5 rounded-2xl hover:bg-zinc-900 transition-all shadow-sm">
            <ArrowLeft size={18} strokeWidth={3} className="text-zinc-400 group-hover:text-white" />
            <span className="text-[10px] font-black uppercase tracking-[0.2em] text-zinc-900 group-hover:text-white transition-colors">Home</span>
          </Link>
          <div className="flex items-center gap-2 text-zinc-300">
            <ScanSearch size={14} />
            <span className="text-[10px] font-black uppercase tracking-[0.3em] italic">Bag Check</span>
          </div>
        </div>
      </nav>

      <main className="mx-auto max-w-2xl px-6 py-12 md:py-24 space-y-12">
        <header className="space-y-4">
          <h1 className="text-6xl md:text-8xl font-black italic uppercase tracking-tighter leading-[0.85]">Will I<br />Like It?</h1>
          <p className="text-zinc-400 text-[10px] font-black uppercase tracking-[0.4em] italic">Before you buy</p>
        </header>

        <CoffeeMatch />
      </main>
    </div>
  )
}
