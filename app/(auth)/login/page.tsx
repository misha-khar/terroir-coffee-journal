import { login, signup, signInWithGoogle } from '@/app/actions'
import Link from 'next/link'

export default async function LoginPage(props: {
  searchParams: Promise<{ message?: string; error?: string }>
}) {
  const searchParams = await props.searchParams;

  return (
    <div className="flex min-h-screen items-center justify-center bg-zinc-50 px-4 py-12 font-sans">
      <div className="w-full max-w-md space-y-8 rounded-[3rem] border border-zinc-200 bg-white p-10 shadow-xl">
        
        {/* Branding Header */}
        <div className="text-center">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-zinc-900 text-white text-xl font-black italic tracking-tighter shadow-lg shadow-zinc-200">
            T
          </div>
          <h2 className="text-3xl font-black tracking-tight text-zinc-900 italic uppercase">
            Terroir
          </h2>
          <p className="mt-2 text-[10px] font-black uppercase tracking-[0.3em] text-zinc-400">
            Discovery Journal Archive
          </p>
        </div>

        <div className="mt-10 space-y-8">
          
          {/* ACTION 1: Google OAuth */}
          <form action={signInWithGoogle}>
            <button
              type="submit"
              className="group relative flex w-full items-center justify-center rounded-2xl border border-zinc-200 bg-white px-4 py-4 text-sm font-bold text-zinc-700 transition-all hover:bg-zinc-50 hover:border-zinc-300 active:scale-[0.98] shadow-sm"
            >
              <span className="absolute left-6">
                <img
                  src="https://www.google.com/favicon.ico"
                  alt="Google"
                  className="h-5 w-5 opacity-80"
                />
              </span>
              Continue with Google
            </button>
          </form>

          {/* Divider */}
          <div className="relative">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-zinc-100" />
            </div>
            <div className="relative flex justify-center text-[10px] font-black uppercase tracking-[0.25em] text-zinc-300">
              <span className="bg-white px-4 italic">Registry Access</span>
            </div>
          </div>

          {/* ACTION 2: Email & Password */}
          <form className="space-y-6">
            <div className="space-y-4">
              <div className="space-y-1.5">
                <label className="ml-2 block text-[10px] font-black uppercase tracking-widest text-zinc-400">
                  Credential Email
                </label>
                <input
                  name="email"
                  type="email"
                  autoComplete="email"
                  required
                  className="block w-full rounded-2xl border border-zinc-100 bg-zinc-50 px-5 py-4 text-sm font-bold text-zinc-900 placeholder-zinc-300 focus:border-zinc-900 focus:outline-none focus:ring-1 focus:ring-zinc-900 transition-all shadow-inner"
                  placeholder="name@example.com"
                />
              </div>
              <div className="space-y-1.5">
                <label className="ml-2 block text-[10px] font-black uppercase tracking-widest text-zinc-400">
                  Secret Key
                </label>
                <input
                  name="password"
                  type="password"
                  autoComplete="current-password"
                  required
                  className="block w-full rounded-2xl border border-zinc-100 bg-zinc-50 px-5 py-4 text-sm font-bold text-zinc-900 placeholder-zinc-300 focus:border-zinc-900 focus:outline-none focus:ring-1 focus:ring-zinc-900 transition-all shadow-inner"
                  placeholder="••••••••"
                />
              </div>
            </div>

            {/* Error Feedback */}
            {(searchParams.message || searchParams.error) && (
              <div className={`rounded-xl p-4 text-[11px] font-black uppercase tracking-widest text-center animate-in fade-in slide-in-from-top-2 ${
                searchParams.error ? 'bg-red-50 text-red-600' : 'bg-green-50 text-green-600'
              }`}>
                {searchParams.error || searchParams.message}
              </div>
            )}

            {/* Submission Logic */}
            <div className="flex flex-col gap-4">
              <button
                formAction={login}
                type="submit"
                className="flex w-full justify-center rounded-2xl bg-zinc-900 px-4 py-5 text-xs font-black uppercase tracking-[0.3em] text-white transition-all hover:bg-zinc-800 active:scale-[0.98] shadow-xl shadow-zinc-200"
              >
                Enter Archive
              </button>
              
              <button
                formAction={signup}
                type="submit"
                className="text-center text-[10px] font-black uppercase tracking-[0.2em] text-zinc-300 hover:text-zinc-900 transition-colors"
              >
                Register New Identity
              </button>
            </div>
          </form>
        </div>

        {/* Global Public Links */}
        <footer className="mt-12 flex justify-center gap-8 border-t border-zinc-50 pt-10">
          <Link 
            href="/privacy" 
            className="text-[10px] font-black uppercase tracking-[0.2em] text-zinc-300 hover:text-zinc-900 transition-colors"
          >
            Privacy Protocol
          </Link>
          <Link 
            href="/terms" 
            className="text-[10px] font-black uppercase tracking-[0.2em] text-zinc-300 hover:text-zinc-900 transition-colors"
          >
            Terms of Access
          </Link>
        </footer>
      </div>
    </div>
  )
}