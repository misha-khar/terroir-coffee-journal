import { createClient } from '@/lib/supabase/server'
import ArchiveFeed from '@/components/ArchiveFeed'
import { ArrowLeft, Library } from 'lucide-react'
import Link from 'next/link'

export default async function ArchivePage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  // Ensure the user is authenticated
  if (!user) return null;

  const { data: logs } = await supabase
    .from('coffee_entries')
    .select('*')
    .eq('user_id', user.id) // This is the missing link
    .order('logged_at', { ascending: false })

  const experienceLevel = user?.user_metadata?.experience_level || 'Beginner'

  return (
    <div className="min-h-screen bg-[#FAFAFA] text-zinc-900 font-sans pb-20 selection:bg-zinc-900 selection:text-white">
      {/* Editorial Navigation */}
      <nav className="sticky top-0 z-40 bg-white/80 backdrop-blur-xl border-b border-zinc-100 px-6 py-5">
        <div className="mx-auto max-w-4xl flex items-center justify-between">
          
          {/* Prominent Back Button: Audited for high-contrast mobile touch */}
          <Link 
            href="/dashboard" 
            className="group flex items-center gap-3 bg-white border border-zinc-200 px-5 py-2.5 rounded-2xl hover:bg-zinc-900 hover:border-zinc-900 transition-all shadow-sm active:scale-95"
          >
            <ArrowLeft 
              size={18} 
              strokeWidth={3} 
              className="text-zinc-400 group-hover:text-white transition-colors" 
            />
            <span className="text-[10px] font-black uppercase tracking-[0.2em] text-zinc-900 group-hover:text-white transition-colors">
              Return to Hub
            </span>
          </Link>

          <div className="flex items-center gap-2 text-zinc-300">
            <Library size={14} />
            <span className="text-[10px] font-black uppercase tracking-[0.3em] italic">Archive Feed</span>
          </div>
        </div>
      </nav>

      <main className="mx-auto max-w-4xl px-6 py-12 md:py-20">
        <header className="mb-16 space-y-2">
          <p className="text-[10px] font-black uppercase tracking-[0.4em] text-zinc-300">History Log</p>
          <h1 className="text-5xl md:text-7xl font-black italic uppercase tracking-tighter leading-none">
            The<br />Shelf
          </h1>
        </header>

        <ArchiveFeed initialLogs={logs || []} experienceLevel={experienceLevel} />
      </main>
    </div>
  )
}