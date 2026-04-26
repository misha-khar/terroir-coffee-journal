import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { notifyNewUserPendingApproval } from '@/lib/discord'

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url)
  const code = searchParams.get('code')
  const nextParam = searchParams.get('next')

  if (code) {
    const supabase = await createClient()
    const { error } = await supabase.auth.exchangeCodeForSession(code)

    if (!error) {
      const { data: { user } } = await supabase.auth.getUser()

      // Notify Discord when a new OAuth user signs up.
      // `isOAuth` excludes email/password users (handled in the signup action) and
      // password-reset flows (those have provider='email'). The !nextParam guard is
      // intentionally removed so deep-link arrivals (e.g. /join/CODE → Google OAuth)
      // are also captured.
      if (user) {
        const ageMs = Date.now() - new Date(user.created_at).getTime()
        const isNewUser = ageMs < 5 * 60 * 1000
        const isOAuth = user.app_metadata?.provider !== 'email'
        if (isNewUser && isOAuth) {
          notifyNewUserPendingApproval(user.email ?? 'unknown', 'Google OAuth')
        }
      }

      // If next was explicitly provided, validate and use it.
      if (nextParam) {
        const decoded = decodeURIComponent(nextParam)
        const safePath = decoded.startsWith('/') && !decoded.startsWith('//') ? decoded : '/dashboard'
        return NextResponse.redirect(`${origin}${safePath}`)
      }

      // No explicit next — detect recovery sessions so the user reaches update-password.
      // Supabase sets recovery_sent_at when a reset email is sent; it stays set until
      // the password is actually changed, so its presence means this is a recovery flow.
      if (user?.recovery_sent_at) {
        return NextResponse.redirect(`${origin}/auth/update-password`)
      }

      return NextResponse.redirect(`${origin}/dashboard`)
    }
  }

  // Return the user to an error page with instructions
  return NextResponse.redirect(`${origin}/?error=${encodeURIComponent('That link has expired or is invalid. Please try again.')}`)
}