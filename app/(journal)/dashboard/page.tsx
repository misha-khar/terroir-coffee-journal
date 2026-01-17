import { createClient } from '@/lib/supabase/server'
import { logout } from '@/app/(auth)/actions'
import Image from 'next/image'

export default async function DashboardPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  // Google OAuth metadata
  const fullName = user?.user_metadata?.full_name || 'Coffee Explorer'
  const avatarUrl = user?.user_metadata?.avatar_url

  return (
    <div className="min-h-screen bg-zinc-50">
      {/* Navigation Bar */}
      <nav className="border-b bg-white px-6 py-4">
        <div className="mx-auto flex max-w-5xl items-center justify-between">
          <div className="flex items-center gap-3">
            {avatarUrl && (
              <img 
                src={avatarUrl} 
                alt="Profile" 
                className="h-8 w-8 rounded-full border" 
              />
            )}
            <span className="font-bold text-zinc-900">Terroir</span>
          </div>
          
          <form action={logout}>
            <button className="text-sm font-medium text-zinc-500 hover:text-red-600 transition-colors">
              Sign Out
            </button>
          </form>
        </div>
      </nav>

      {/* Main Content */}
      <main className="mx-auto max-w-5xl p-6 sm:p-10">
        <header className="mb-8">
          <h1 className="text-3xl font-bold text-zinc-900">Welcome, {fullName}</h1>
          <p className="text-zinc-500">Your coffee discovery archive starts here.</p>
        </header>

        {/* Dashboard Grid Placeholder */}
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          <div className="flex aspect-video flex-col items-center justify-center rounded-2xl border-2 border-dashed border-zinc-200 bg-white p-6 text-center transition-all hover:border-zinc-400">
            <div className="mb-2 text-2xl">☕</div>
            <p className="text-sm font-medium text-zinc-900">Log a Cafe Visit</p>
            <p className="text-xs text-zinc-500">Record a cup on the go</p>
          </div>

          <div className="flex aspect-video flex-col items-center justify-center rounded-2xl border-2 border-dashed border-zinc-200 bg-white p-6 text-center transition-all hover:border-zinc-400">
            <div className="mb-2 text-2xl">🛍️</div>
            <p className="text-sm font-medium text-zinc-900">Archive a Bag</p>
            <p className="text-xs text-zinc-500">Log detailed bag metadata</p>
          </div>
        </div>
      </main>
    </div>
  )
}