'use client'

import { useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'

/**
 * An ordinary form, not a server action. Once an action has sent the page to
 * another site, Next.js sends any further tap to that site too, and it fails.
 */
export default function GoogleButton({ next }: { next: string }) {
  const [opening, setOpening] = useState(false)

  // Ready again if they come back from Google, or if it never opened.
  useEffect(() => {
    if (!opening) return
    const ready = () => setOpening(false)
    const timer = setTimeout(ready, 10_000)
    window.addEventListener('pageshow', ready)
    return () => { clearTimeout(timer); window.removeEventListener('pageshow', ready) }
  }, [opening])

  return (
    <form action="/auth/google" method="post" onSubmit={() => setOpening(true)}>
      <input type="hidden" name="next" value={next} />
      <Button variant="outline" type="submit" disabled={opening} className="w-full font-bold uppercase tracking-wide min-[350px]:tracking-widest gap-2 py-6">
        {/* Built in rather than loaded from google.com, so visitors aren't sent to Google before they choose to sign in */}
        <svg viewBox="0 0 48 48" aria-hidden="true" className="h-4 w-4">
          <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
          <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
          <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z" />
          <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
        </svg>
        {opening ? 'Opening Google…' : 'Continue with Google'}
      </Button>
    </form>
  )
}
