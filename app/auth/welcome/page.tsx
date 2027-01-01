import type { Metadata } from 'next'
import WelcomeSignIn from '@/components/WelcomeSignIn'

export const metadata: Metadata = { title: 'Welcome', robots: { index: false } }

/** Where the "you're approved" email lands (see emailSignInLink in app/actions.ts). */
export default function WelcomePage() {
  return (
    <main className="min-h-svh bg-white flex items-center justify-center px-6 font-sans">
      <WelcomeSignIn />
    </main>
  )
}
