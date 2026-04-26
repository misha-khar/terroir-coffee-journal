import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url)
  const code = searchParams.get('code')
  
  // 1. Capture the 'next' parameter from the URL
  const next = searchParams.get('next') ?? '/dashboard'

  if (code) {
    const supabase = await createClient()
    const { error } = await supabase.auth.exchangeCodeForSession(code)

    if (!error) {
      const decoded = decodeURIComponent(next)
      const safePath = decoded.startsWith('/') && !decoded.startsWith('//') ? decoded : '/dashboard'
      return NextResponse.redirect(`${origin}${safePath}`)
    }
  }

  // Return the user to an error page with instructions
  return NextResponse.redirect(`${origin}/?error=${encodeURIComponent('That link has expired or is invalid. Please try again.')}`)
}