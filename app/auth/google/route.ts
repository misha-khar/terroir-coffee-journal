import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { safeNextPath } from '@/lib/safe-next-path'

/** "Continue with Google" (components/GoogleButton.tsx) posts here. */
export async function POST(request: Request) {
  const site = process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000'
  const form = await request.formData().catch(() => null)
  const next = safeNextPath(form?.get('next'))

  const supabase = await createClient()
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: {
      redirectTo: `${site}/auth/callback?next=${encodeURIComponent(next)}`,
      queryParams: { access_type: 'offline', prompt: 'consent' },
    },
  })

  // 303, so the browser opens Google as a normal page.
  if (data?.url) return NextResponse.redirect(data.url, 303)
  console.error('Google sign-in could not start:', error?.message)
  return NextResponse.redirect(`${site}/?error=${encodeURIComponent("Couldn't open Google. Please try again.")}`, 303)
}
