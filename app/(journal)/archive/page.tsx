import { createClient } from '@/lib/supabase/server'
import ArchiveFeed from '@/components/ArchiveFeed'
import { redirect } from 'next/navigation'
import Link from 'next/link'
import { ChevronLeft } from 'lucide-react'

export const dynamic = 'force-dynamic'
export const revalidate = 0

export default async function ArchivePage() {
  const supabase = await createClient()

  // 1. Get the authenticated user
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  // 2. Parallel fetch, but FILTER the logs by the current user's ID
  const [profileResponse, logsResponse] = await Promise.all([
    supabase
      .from('profiles')
      .select('experience_level, is_public_archive')
      .eq('id', user.id) // Only get MY profile
      .single(),
    supabase
      .from('coffee_entries')
      .select('*')
      .eq('user_id', user.id) // <--- CRITICAL: Filter by logged-in user
      .order('logged_at', { ascending: false })
  ])

  const profile = profileResponse.data
  const logs = logsResponse.data

  return (
    <main className="max-w-7xl mx-auto px-6 py-12 md:py-20">

      {/* Back to Hub Navigation */}
      <nav className="mb-8">
        <Link 
          href="/dashboard" 
          className="group inline-flex items-center gap-2 text-[10px] font-black uppercase tracking-[0.3em] text-muted-foreground/40 hover:text-primary transition-colors italic"
        >
          <div className="flex h-6 w-6 items-center justify-center rounded-full border border-border group-hover:border-primary/30 group-hover:bg-primary/10 transition-all">
            <ChevronLeft size={12} />
          </div>
          Back to Home
        </Link>
      </nav>

      <ArchiveFeed
        initialLogs={logs || []}
        experienceLevel={String(profile?.experience_level || 'Beginner')}
        isPublic={!!profile?.is_public_archive}
      />
    </main>
  )
}