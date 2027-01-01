import Link from 'next/link'
import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import { updatePassword } from '@/app/actions'
import { AlertCircle } from 'lucide-react'
import { Button } from '@/components/ui/button'

export default async function UpdatePasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>
}) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/?error=Please+sign+in+to+reset+your+password.')

  const params = await searchParams

  return (
    <div className="min-h-svh bg-white flex items-center justify-center px-4 font-sans">
      <div className="w-full max-w-sm space-y-8">

        <div className="text-center">
          <h1 className="text-5xl font-black italic uppercase tracking-tighter text-zinc-900">Terroir</h1>
          <p className="mt-2 text-[11px] font-bold uppercase tracking-[0.25em] text-zinc-500">Set a new password</p>
        </div>

        {params?.error && (
          <div className="flex items-center gap-3 p-4 rounded-xl bg-red-50 border border-red-100 text-red-600 animate-in fade-in">
            <AlertCircle size={16} />
            <p className="text-[11px] font-black uppercase tracking-widest">{params.error}</p>
          </div>
        )}

        <form action={updatePassword} className="grid gap-4">
          {/* Tells password managers which account the new password is for. */}
          <input type="email" autoComplete="username" value={user.email ?? ''} readOnly hidden />
          <input
            name="password"
            type="password"
            autoComplete="new-password"
            placeholder="New Password"
            required
            minLength={6}
            className="placeholder:text-zinc-600 flex h-12 w-full rounded-xl border border-input bg-zinc-50 px-4 text-sm font-bold focus:ring-2 focus:ring-zinc-900 outline-none"
          />
          <input
            name="confirm_password"
            type="password"
            autoComplete="new-password"
            placeholder="Confirm New Password"
            required
            className="placeholder:text-zinc-600 flex h-12 w-full rounded-xl border border-input bg-zinc-50 px-4 text-sm font-bold focus:ring-2 focus:ring-zinc-900 outline-none"
          />
          <Button
            type="submit"
            className="w-full font-black uppercase tracking-widest text-[11px] py-6 shadow-lg"
          >
            Update Password
          </Button>
        </form>

        <div className="text-center">
          <Link
            href="/"
            className="text-[11px] font-black uppercase tracking-widest text-zinc-500 hover:text-zinc-900 transition-colors"
          >
            Back to sign in
          </Link>
        </div>

      </div>
    </div>
  )
}
