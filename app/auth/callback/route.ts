import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { notifyNewUser } from '@/lib/discord'

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url)
  const code = searchParams.get('code')
  const nextParam = searchParams.get('next')

  if (code) {
    const supabase = await createClient()
    const { error } = await supabase.auth.exchangeCodeForSession(code)

    if (!error) {
      const { data: { user } } = await supabase.auth.getUser()

      // Tell Discord about new people: everyone who signs up with Google, and
      // anyone who has just confirmed their email but still needs approval
      // (the signup action already reported them as confirming).
      if (user) {
        const within = (t: string | undefined, minutes: number) => !!t && Date.now() - new Date(t).getTime() < minutes * 60_000
        const isOAuth = user.app_metadata?.provider !== 'email'
        if (isOAuth ? within(user.created_at, 5) : within(user.email_confirmed_at, 5)) {
          const { data: profile } = await supabase.from('profiles').select('approved, blocked_at').eq('id', user.id).maybeSingle()
          if (isOAuth || (!profile?.approved && !profile?.blocked_at)) {
            notifyNewUser(user.email ?? 'unknown', isOAuth ? 'Google OAuth' : 'Email', profile?.approved ? 'joined' : 'waiting')
          }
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
  return NextResponse.redirect(`${origin}/?error=${encodeURIComponent("That link didn't sign you in. If you just confirmed your email, sign in with your password. Otherwise, ask for a new link.")}`)
}