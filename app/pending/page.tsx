import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import { signOut } from '@/app/actions'
import { Coffee, LogOut } from 'lucide-react'

export default async function PendingPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) redirect('/')

  const { data: profile } = await supabase
    .from('profiles')
    .select('approved')
    .eq('id', user.id)
    .single()

  if (profile?.approved === true) redirect('/dashboard')

  return (
    <div className="min-h-screen bg-[#FDFDFC] flex flex-col items-center justify-center px-6 font-sans">
      <div className="max-w-sm w-full space-y-10 text-center">
        <div className="flex justify-center">
          <div className="h-16 w-16 rounded-2xl bg-zinc-900 flex items-center justify-center shadow-lg">
            <Coffee size={28} className="text-white" />
          </div>
        </div>

        <div className="space-y-4">
          <h1 className="text-3xl font-black italic uppercase tracking-tighter text-zinc-900">
            You&apos;re on the list.
          </h1>
          <p className="text-sm font-medium text-zinc-400 leading-relaxed">
            Your account is pending approval. You&apos;ll receive a sign-in link by email once you&apos;re approved.
          </p>
        </div>

        <div className="pt-2">
          <p className="text-[10px] font-black uppercase tracking-[0.2em] text-zinc-300 mb-6">
            Signed in as {user.email}
          </p>
          <form action={signOut}>
            <button
              type="submit"
              className="flex items-center gap-2 mx-auto text-[10px] font-black uppercase tracking-widest text-zinc-400 hover:text-zinc-900 transition-colors"
            >
              <LogOut size={12} />
              Sign Out
            </button>
          </form>
        </div>
      </div>
    </div>
  )
}
