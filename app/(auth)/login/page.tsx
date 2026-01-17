import { login, signup, signInWithGoogle } from '@/app/actions'
import { SubmitButton } from '@/components/AuthButtons'
import Link from 'next/link'

export default async function LoginPage(props: {
  searchParams: Promise<{ message?: string; error?: string }>
}) {
  const searchParams = await props.searchParams;

  return (
    <div className="flex min-h-screen items-center justify-center bg-zinc-50 px-4 py-12 font-sans">
      <div className="w-full max-w-md space-y-8 rounded-[2.5rem] border border-zinc-200 bg-white p-10 shadow-xl">
        <div className="text-center">
          <h2 className="text-3xl font-black tracking-tight text-zinc-900 italic uppercase">Terroir</h2>
          <p className="mt-2 text-[10px] font-black uppercase tracking-[0.2em] text-zinc-400">Archive Protocol</p>
        </div>

        <div className="mt-8 space-y-6">
          {/* GOOGLE FORM */}
          <form action={signInWithGoogle}>
            <SubmitButton
              label="Continue with Google"
              pendingLabel="Connecting..."
              className="group relative flex w-full items-center justify-center rounded-2xl border border-zinc-200 bg-white px-4 py-3.5 text-sm font-bold text-zinc-700 transition-all hover:bg-zinc-50 active:scale-[0.98] disabled:opacity-50"
            />
          </form>

          <div className="relative">
            <div className="absolute inset-0 flex items-center"><div className="w-full border-t border-zinc-100" /></div>
            <div className="relative flex justify-center text-[10px] font-black uppercase tracking-[0.2em] text-zinc-300">
              <span className="bg-white px-4">Registry</span>
            </div>
          </div>

          {/* EMAIL FORM - Login */}
          <form action={login} className="space-y-4">
            <div className="space-y-4">
              <input name="email" type="email" placeholder="Email" required className="block w-full rounded-2xl border border-zinc-100 bg-zinc-50 px-4 py-3 text-sm font-bold outline-none focus:ring-1 focus:ring-zinc-900 transition-all" />
              <input name="password" type="password" placeholder="Password" required className="block w-full rounded-2xl border border-zinc-100 bg-zinc-50 px-4 py-3 text-sm font-bold outline-none focus:ring-1 focus:ring-zinc-900 transition-all" />
            </div>

            {searchParams.error && (
              <div className="rounded-xl bg-red-50 p-3 text-xs font-bold text-red-600 text-center animate-pulse">
                {searchParams.error}
              </div>
            )}

            <SubmitButton
              label="Enter Archive"
              pendingLabel="Authorizing..."
              className="flex w-full justify-center rounded-2xl bg-zinc-900 px-4 py-4 text-sm font-black text-white transition-all hover:bg-zinc-800 active:scale-[0.98] shadow-lg shadow-zinc-200"
            />
          </form>

          {/* Separate Signup Action */}
          <form action={signup}>
            <button type="submit" className="w-full text-center text-xs font-bold text-zinc-400 hover:text-zinc-900 transition-colors uppercase tracking-widest">
              Create New Account
            </button>
          </form>
        </div>
      </div>
      <footer className="mt-12 flex justify-center gap-8 border-t border-zinc-100 pt-8">
        <Link
          href="/privacy"
          className="text-[10px] font-black uppercase tracking-[0.2em] text-zinc-300 hover:text-zinc-900 transition-colors"
        >
          Privacy Policy
        </Link>
        <Link
          href="/terms"
          className="text-[10px] font-black uppercase tracking-[0.2em] text-zinc-300 hover:text-zinc-900 transition-colors"
        >
          Terms of Service
        </Link>
      </footer>
    </div>
  )
}