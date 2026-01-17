import { logout } from '@/app/actions' // Adjust path if actions.ts is elsewhere
import { createClient } from '@/lib/supabase/server'

export default async function DashboardPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  return (
    <div className="min-h-screen bg-zinc-50 p-8">
      <div className="mx-auto max-w-4xl flex justify-between items-center bg-white p-6 rounded-xl border border-zinc-200 shadow-sm">
        <div>
          <h1 className="text-xl font-bold">Terroir Journal</h1>
          <p className="text-sm text-zinc-500">{user?.email}</p>
        </div>

        {/* The Logout Button */}
        <form action={logout}>
          <button 
            type="submit"
            className="text-sm font-medium text-zinc-600 hover:text-red-600 transition-colors py-2 px-4 rounded-lg hover:bg-red-50"
          >
            Sign Out
          </button>
        </form>
      </div>

      <main className="mt-12 text-center">
        <h2 className="text-2xl font-semibold text-zinc-800">Your Coffee Archive</h2>
        <p className="text-zinc-500 mt-2 text-sm">No entries found. Start by logging your first cup.</p>
      </main>
    </div>
  )
}