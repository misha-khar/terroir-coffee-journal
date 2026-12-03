import { createClient } from '@/lib/supabase/server'
import { canUse } from '@/lib/access'
import { redirect } from 'next/navigation'
import Link from 'next/link'
import { ArrowLeft, Coffee } from 'lucide-react'
import BrewBuddy, { type JournalOption } from '@/components/BrewBuddy'
import { toRatingNum } from '@/lib/palate'
import { toHistory, BREW_HISTORY_MAX } from '@/lib/brew-history'
import { toSaved, SAVED_TOTAL_MAX } from '@/lib/saved-recipes'

// Recipe generation is one AI call, sometimes with photos.
export const maxDuration = 60

// Brew Buddy — Beta Tester and up. suggestBrewRecipe re-checks the same rule
// on every request; this redirect only keeps the page tidy.
export default async function BrewPage({ searchParams }: { searchParams: Promise<{ saved?: string }> }) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/')

  const { data: profile } = await supabase
    .from('profiles')
    .select('approved, access_tier, is_admin, brew_equipment, experience_level')
    .eq('id', user.id)
    .single()

  if (profile?.approved !== true) redirect('/pending')
  if (!canUse(profile, 'brewBuddy')) redirect('/dashboard?error=Access+Restricted')

  const { data: recent } = await supabase
    .from('brew_recipes')
    .select('id, created_at, conditions, recipe')
    .eq('user_id', user.id)
    .order('created_at', { ascending: false })
    .limit(BREW_HISTORY_MAX)
  const history = toHistory(recent ?? [])

  const { data: savedRows } = await supabase
    .from('saved_recipes')
    .select('id, entry_id, created_at, note, conditions, coffee_name, roaster_name, recipe')
    .eq('user_id', user.id)
    .order('created_at', { ascending: false })
    .limit(SAVED_TOTAL_MAX)
  const saved = toSaved(savedRows ?? [])
  const { saved: openSaved } = await searchParams
  const openSavedId = typeof openSaved === 'string' && saved.some(s => s.id === openSaved) ? openSaved : null

  const { data: rows } = await supabase
    .from('coffee_entries')
    .select('id, coffee_name, roaster_name, brewing_type, rating, logged_at, created_at')
    .eq('user_id', user.id)
    .order('created_at', { ascending: false })
    .limit(300)

  // One option per coffee (roaster + name), newest first.
  const seen = new Set<string>()
  const entries: JournalOption[] = []
  for (const r of rows ?? []) {
    const k = `${(r.roaster_name ?? '').trim().toLowerCase()}|${(r.coffee_name ?? '').trim().toLowerCase()}`
    if (seen.has(k)) continue
    seen.add(k)
    entries.push({
      id: r.id, name: r.coffee_name ?? null, roaster: r.roaster_name ?? null, method: r.brewing_type ?? null,
      rating: toRatingNum(r.rating), date: String(r.logged_at ?? r.created_at ?? '').slice(0, 10) || null,
    })
  }

  return (
    <div className="min-h-screen bg-[#FAFAFA] text-zinc-900 font-sans pb-20">
      <nav className="sticky top-0 z-40 bg-white/80 backdrop-blur-xl border-b border-zinc-100 px-6 py-5">
        <div className="mx-auto max-w-2xl flex items-center justify-between">
          <Link href="/dashboard" className="group flex items-center gap-3 bg-white border border-zinc-200 px-5 py-2.5 rounded-2xl hover:bg-zinc-900 transition-all shadow-sm">
            <ArrowLeft size={18} strokeWidth={3} className="text-zinc-400 group-hover:text-white" />
            <span className="text-[11px] font-black uppercase tracking-[0.2em] text-zinc-900 group-hover:text-white transition-colors">Home</span>
          </Link>
          <div className="flex items-center gap-2 text-zinc-500">
            <Coffee size={14} />
            <span className="text-[11px] font-black uppercase tracking-[0.3em] italic">Brew Buddy</span>
          </div>
        </div>
      </nav>

      <main className="mx-auto max-w-2xl px-6 py-12 md:py-24 space-y-12">
        <header className="space-y-4">
          <h1 className="text-6xl md:text-8xl font-black italic uppercase tracking-tighter leading-[0.85]">Brew<br />Buddy</h1>
          <p className="text-zinc-500 text-[11px] font-black uppercase tracking-[0.4em] italic">A recipe for your coffee and your gear</p>
        </header>

        <BrewBuddy equipment={(profile.brew_equipment as string | null) ?? null} entries={entries} initialHistory={history} initialSaved={saved} openSavedId={openSavedId} experienceLevel={(profile.experience_level as string | null) ?? 'Beginner'} />
      </main>
    </div>
  )
}
