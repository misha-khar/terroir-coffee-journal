// app/(journal)/dashboard/page.tsx
import { createClient } from '@/lib/supabase/server'
import { visibleFeatures, resolvePins, splitTiles, adminTile } from '@/lib/features'
import { signOut } from '@/app/actions'
import DashboardHub from '@/components/DashboardHub'
import { Settings, LogOut } from 'lucide-react'
import Link from 'next/link'
import { redirect } from 'next/navigation' // Added for session handling
import WelcomeDialog from '@/components/WelcomeDialog'
import { noticeFrom } from '@/lib/notices'

export default async function DashboardPage({ searchParams }: { searchParams: Promise<{ error?: string | string[]; message?: string | string[]; import?: string | string[]; log?: string | string[] }> }) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  // Guard: Ensure identity is present
  if (!user) redirect('/')

  // SECURE FETCH: Get identity and permission data from the profile record
  // This resolves the Supabase warning by avoiding client-editable user_metadata
  const [{ data: profile }, { count: entryCount }] = await Promise.all([
    supabase
      .from('profiles')
      .select('screen_name, experience_level, is_admin, access_tier, pinned_features')
      .eq('id', user.id)
      .single(),
    supabase
      .from('coffee_entries')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', user.id),
  ])
  const params = await searchParams
  const notice = noticeFrom(params)

  // Fallback to defaults if profile sync is pending
  const displayName = profile?.screen_name || 'Taster'
  const experienceLevel = profile?.experience_level || 'Casual'
  // Home screen: Log a Coffee, then the user's pins, then View more, then Admin.
  const visible = visibleFeatures(profile)
  const { pinned, more } = splitTiles(visible, resolvePins(profile?.pinned_features, visible))
  const admin = adminTile(profile)
  return (
    <div className="min-h-svh bg-zinc-50 text-zinc-900 font-sans selection:bg-zinc-900 selection:text-white flex flex-col">
      <nav className="sticky top-0 z-40 bg-white/80 backdrop-blur-xl border-b border-zinc-100 px-6 py-4">
        <div className="mx-auto max-w-2xl flex items-center justify-between">
          <div className="flex flex-col">
            <span className="text-[11px] font-black uppercase tracking-[0.3em] italic text-zinc-900">
              Welcome, {displayName}
            </span>
            <span className="text-[11px] font-bold uppercase tracking-[0.2em] text-zinc-500 italic">
              Palate: {experienceLevel}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <Link href="/settings" aria-label="Settings" title="Settings" className="p-3 text-zinc-500 hover:text-zinc-900 transition-colors rounded-xl">
              <Settings size={20} />
            </Link>
            <form action={signOut}>
              <button aria-label="Sign out" title="Sign out" className="p-3 text-zinc-500 hover:text-red-500 transition-colors rounded-xl">
                <LogOut size={20} />
              </button>
            </form>
          </div>
        </div>
      </nav>

      <main className="flex-1 mx-auto max-w-2xl w-full px-6 py-12 md:py-24">
        {/* New users only. Waits if they came to add a friend's coffee. */}
        {entryCount === 0 && <WelcomeDialog hold={!!(params.import || params.log)} />}
        <header className="mb-16 space-y-4">
          <h1 className="text-6xl md:text-8xl font-black italic uppercase tracking-tighter leading-[0.85]">
            The<br />Journal
          </h1>
        </header>

        {/* Tiles are filtered to what this user can see, on the server */}
        <DashboardHub
          user={user}
          experienceLevel={experienceLevel}
          pinned={pinned}
          moreCount={more.length}
          admin={admin}
          entryCount={entryCount ?? 0}
          notice={notice}
        />
      </main>
    </div>
  )
}