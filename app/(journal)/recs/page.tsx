import { createClient } from '@/lib/supabase/server'
import { canUse } from '@/lib/access'
import Link from 'next/link'
import { ArrowLeft, Wand2 } from 'lucide-react'
import RecommendationEngine from '@/components/RecommendationEngine'


// The first request after new coffees are logged rebuilds the palate profile
// (a few AI calls), so allow more than the default time.
export const maxDuration = 60

export default async function RecsPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) return null;

  const [{ data: insightRows }, { data: profile }, { count: entryCount }] = await Promise.all([
    supabase
      .from('ai_insights')
      .select('content, generated_at, request_type')
      .eq('user_id', user.id),
    supabase
      .from('profiles')
      .select('access_tier, is_admin, ai_access_requested_at')
      .eq('id', user.id)
      .single(),
    supabase
      .from('coffee_entries')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', user.id),
  ])

  // Build a per-mode map so the component can pre-populate each tab
  const initialInsights: Record<string, { content: string; generated_at: string }> = {}
  for (const row of insightRows ?? []) {
    if (row.request_type && row.content && row.generated_at) {
      initialInsights[row.request_type] = {
        content: row.content,
        generated_at: row.generated_at,
      }
    }
  }

  return (
    <div className="min-h-screen bg-[#FAFAFA] text-zinc-900 font-sans pb-20">
      <nav className="sticky top-0 z-40 bg-white/80 backdrop-blur-xl border-b border-zinc-100 px-6 py-5">
        <div className="mx-auto max-w-2xl flex items-center justify-between">
          <Link href="/dashboard" className="group flex items-center gap-3 bg-white border border-zinc-200 px-5 py-2.5 rounded-2xl hover:bg-zinc-900 transition-all shadow-sm">
            <ArrowLeft size={18} strokeWidth={3} className="text-zinc-400 group-hover:text-white" />
            <span className="text-[10px] font-black uppercase tracking-[0.2em] text-zinc-900 group-hover:text-white transition-colors">Home</span>
          </Link>
          <div className="flex items-center gap-2 text-zinc-300">
            <Wand2 size={14} />
            <span className="text-[10px] font-black uppercase tracking-[0.3em] italic">AI Engine</span>
          </div>
        </div>
      </nav>

      <main className="mx-auto max-w-2xl px-6 py-12 md:py-24 space-y-12">
        <header className="space-y-4">
          <h1 className="text-6xl md:text-8xl font-black italic uppercase tracking-tighter leading-[0.85]">Personal<br />Curations</h1>
          <p className="text-zinc-400 text-[10px] font-black uppercase tracking-[0.4em] italic">Retail and Ordering Guide</p>
        </header>

        <RecommendationEngine
          canUseAI={canUse(profile, 'aiInsights')}
          entryCount={entryCount ?? 0}
          requestedAt={(profile?.ai_access_requested_at as string | null) ?? null}
          initialInsights={initialInsights}
        />
      </main>
    </div>
  )
}
