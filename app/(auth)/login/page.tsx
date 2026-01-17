import { login, signup, signInWithGoogle } from '@/app/actions'
import Link from 'next/link'

export default async function LoginPage(props: {
  searchParams: Promise<{ message?: string; error?: string }>
}) {
  const searchParams = await props.searchParams;

  return (
    <div className="flex min-h-screen items-center justify-center bg-zinc-50 px-4 py-12 font-sans">
      <div className="w-full max-w-md space-y-8 rounded-[2.5rem] border border-zinc-200 bg-white p-10 shadow-xl">
        <div className="text-center">
          <h2 className="text-3xl font-black tracking-tight text-zinc-900 italic">
            Terroir
          </h2>
          <p className="mt-2 text-sm font-medium text-zinc-500 uppercase tracking-widest">
            Discovery Journal
          </p>
        </div>

        <div className="mt-8 space-y-6">
          {/* Form 1: Google Login (Independent) */}
          <form action={signInWithGoogle}>
            <button
              type="submit"
              className="group relative flex w-full items-center justify-center rounded-2xl border border-zinc-200 bg-white px-4 py-3.5 text-sm font-bold text-zinc-700 transition-all hover:bg-zinc-50 active:scale-[0.98]"
            >
              <span className="absolute left-4">
                <img src="https://www.google.com/favicon.ico" alt="Google" className="h-5 w-5 opacity-80" />
              </span>
              Continue with Google
            </button>
          </form>

          <div className="relative">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-zinc-100" />
            </div>
            <div className="relative flex justify-center text-[10px] font-black uppercase tracking-[0.2em] text-zinc-300">
              <span className="bg-white px-4">Registry Access</span>
            </div>
          </div>

          {/* Form 2: Email Login (Independent) */}
          <form className="space-y-6">
            <div className="space-y-4">
              <div className="space-y-1.5">
                <label className="ml-1 block text-[10px] font-bold uppercase tracking-widest text-zinc-400">Email address</label>
                <input name="email" type="email" required className="block w-full rounded-2xl border border-zinc-100 bg-zinc-50 px-4 py-3 text-sm font-bold outline-none focus:ring-1 focus:ring-zinc-900 transition-all" />
              </div>
              <div className="space-y-1.5">
                <label className="ml-1 block text-[10px] font-bold uppercase tracking-widest text-zinc-400">Password</label>
                <input name="password" type="password" required className="block w-full rounded-2xl border border-zinc-100 bg-zinc-50 px-4 py-3 text-sm font-bold outline-none focus:ring-1 focus:ring-zinc-900 transition-all" />
              </div>
            </div>

            {/* Message Handling */}
            {(searchParams.message || searchParams.error) && (
              <div className={`rounded-xl p-3 text-xs font-bold text-center ${searchParams.error ? 'bg-red-50 text-red-600' : 'bg-green-50 text-green-600'}`}>
                {searchParams.error || searchParams.message}
              </div>
            )}

            <div className="flex flex-col gap-3">
              <button
                formAction={login}
                type="submit"
                className="flex w-full justify-center rounded-2xl bg-zinc-900 px-4 py-4 text-sm font-black text-white transition-all hover:bg-zinc-800 active:scale-[0.98] shadow-lg shadow-zinc-200"
              >
                Enter Archive
              </button>
              <button
                formAction={signup}
                type="submit"
                className="text-center text-xs font-bold text-zinc-400 hover:text-zinc-900 transition-colors"
              >
                Register New Account
              </button>
            </div>
          </form>
        </div>

        {/* Public Footer */}
        <footer className="mt-8 flex justify-center gap-6 border-t border-zinc-50 pt-8">
          <Link href="/privacy" className="text-[10px] font-black uppercase tracking-widest text-zinc-300 hover:text-zinc-900 transition-colors">Privacy Policy</Link>
          <Link href="/terms" className="text-[10px] font-black uppercase tracking-widest text-zinc-300 hover:text-zinc-900 transition-colors">Terms of Service</Link>
        </footer>
      </div>
    </div>
  )
}