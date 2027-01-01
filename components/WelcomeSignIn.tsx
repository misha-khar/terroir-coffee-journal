'use client'

import { useEffect, useState, useSyncExternalStore } from 'react'
import Link from 'next/link'
import { Coffee } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { createClient } from '@/lib/supabase/client'
import { readWelcomeLink, type WelcomeLink } from '@/lib/welcome-link'

const noSubscribe = () => () => {}

// Read once, then removed from the address bar (below).
let link: WelcomeLink | null | undefined
function linkOnce(): WelcomeLink | null {
  if (link === undefined) link = readWelcomeLink(window.location.hash)
  return link
}

export default function WelcomeSignIn() {
  // undefined while rendering on the server, which can't see the link.
  const session = useSyncExternalStore<WelcomeLink | null | undefined>(noSubscribe, linkOnce, () => undefined)
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)

  // Don't leave a working sign-in in the address bar or history.
  useEffect(() => {
    linkOnce()
    if (window.location.hash) window.history.replaceState(null, '', window.location.pathname)
  }, [])

  // Waits for a tap, naming the account, so a link someone else made can't
  // quietly sign you in to their account.
  async function open() {
    if (!session || busy) return
    setBusy(true)
    try {
      const { error } = await createClient().auth.setSession({
        access_token: session.accessToken, refresh_token: session.refreshToken,
      })
      if (!error) {
        // A full load, so the theme and everything else picks up the new sign-in.
        // eslint-disable-next-line @next/next/no-location-assign-relative-destination
        window.location.assign('/dashboard')
        return
      }
    } catch { /* shown below */ }
    setFailed(true)
    setBusy(false)
  }

  const unusable = session === null || failed
  return (
    <div className="max-w-sm w-full space-y-8 text-center">
      <div className="mx-auto h-16 w-16 rounded-2xl bg-zinc-900 flex items-center justify-center shadow-lg">
        <Coffee size={28} className="text-white" aria-hidden="true" />
      </div>
      <div className="space-y-4">
        <h1 className="text-3xl font-black italic uppercase tracking-tighter text-zinc-900">
          {unusable ? 'This link has expired' : "You're in."}
        </h1>
        <p role={unusable ? 'alert' : undefined} className="text-sm font-medium text-zinc-500 leading-relaxed break-words">
          {unusable
            ? 'Sign-in links work once, for a short time. You can still sign in as usual, with Google or your password.'
            : session?.email ? `Your account is approved. You'll be signed in as ${session.email}.` : 'Your account is approved.'}
        </p>
      </div>
      {unusable ? (
        <Button asChild className="w-full py-6 font-black uppercase tracking-widest text-[11px]"><Link href="/">Go to sign in</Link></Button>
      ) : (
        <Button onClick={open} disabled={!session || busy} className="w-full py-6 font-black uppercase tracking-widest text-[11px]">
          {busy ? 'Opening…' : 'Open my journal'}
        </Button>
      )}
    </div>
  )
}
