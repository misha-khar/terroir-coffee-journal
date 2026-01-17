import { login, signup, signInWithGoogle } from '../../actions'

export default async function LoginPage(props: {
  searchParams: Promise<{ message?: string; error?: string }>
}) {
  const searchParams = await props.searchParams;

  return (
    <div className="flex min-h-screen items-center justify-center bg-zinc-50 px-4 py-12">
      <div className="w-full max-w-md space-y-8 rounded-2xl border border-zinc-200 bg-white p-10 shadow-xl">
        <div className="text-center">
          <h2 className="mt-2 text-3xl font-extrabold tracking-tight text-zinc-900">
            Terroir
          </h2>
          <p className="mt-2 text-sm text-zinc-600">
            Your specialty coffee discovery journal
          </p>
        </div>

        <div className="mt-8 space-y-6">
          {/* Google Login Section */}
          <form>
            <button
              formAction={signInWithGoogle}
              type="submit"
              className="group relative flex w-full justify-center rounded-lg border border-zinc-300 bg-white px-4 py-3 text-sm font-medium text-zinc-700 transition-all hover:bg-zinc-50 focus:outline-none focus:ring-2 focus:ring-zinc-500 focus:ring-offset-2"
            >
              <span className="absolute inset-y-0 left-0 flex items-center pl-3">
                <img
                  src="https://www.google.com/favicon.ico"
                  alt="Google"
                  className="h-5 w-5 opacity-75 group-hover:opacity-100"
                />
              </span>
              Continue with Google
            </button>
          </form>

          <div className="relative">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-zinc-300" />
            </div>
            <div className="relative flex justify-center text-sm">
              <span className="bg-white px-2 text-zinc-500 uppercase tracking-widest text-[10px] font-bold">
                Or email
              </span>
            </div>
          </div>

          {/* Email/Password Section */}
          <form className="mt-8 space-y-4">
            <div className="space-y-4 rounded-md shadow-sm">
              <div>
                <label className="block text-xs font-semibold uppercase text-zinc-500 mb-1">
                  Email address
                </label>
                <input
                  name="email"
                  type="email"
                  autoComplete="email"
                  required
                  className="relative block w-full appearance-none rounded-lg border border-zinc-300 px-3 py-3 text-zinc-900 placeholder-zinc-500 focus:z-10 focus:border-zinc-500 focus:outline-none focus:ring-zinc-500 sm:text-sm"
                  placeholder="name@example.com"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold uppercase text-zinc-500 mb-1">
                  Password
                </label>
                <input
                  name="password"
                  type="password"
                  autoComplete="current-password"
                  required
                  className="relative block w-full appearance-none rounded-lg border border-zinc-300 px-3 py-3 text-zinc-900 placeholder-zinc-500 focus:z-10 focus:border-zinc-500 focus:outline-none focus:ring-zinc-500 sm:text-sm"
                  placeholder="••••••••"
                />
              </div>
            </div>

            {/* Error/Message Handling */}
            {(searchParams.message || searchParams.error) && (
              <div className={`rounded-lg p-3 text-sm text-center ${
                searchParams.error ? 'bg-red-50 text-red-600' : 'bg-green-50 text-green-600'
              }`}>
                {searchParams.error || searchParams.message}
              </div>
            )}

            <div className="flex flex-col gap-3">
              <button
                formAction={login}
                type="submit"
                className="group relative flex w-full justify-center rounded-lg border border-transparent bg-zinc-900 px-4 py-3 text-sm font-medium text-white transition-all hover:bg-zinc-800 focus:outline-none focus:ring-2 focus:ring-zinc-500 focus:ring-offset-2"
              >
                Sign in
              </button>
              <button
                formAction={signup}
                type="submit"
                className="text-center text-sm text-zinc-600 hover:text-zinc-900 hover:underline"
              >
                Create a new account
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  )
}