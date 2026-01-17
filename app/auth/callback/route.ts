import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url)
  const code = searchParams.get('code')
  
  // 'next' is used to redirect the user to a specific page after login
  const next = searchParams.get('next') ?? '/dashboard'

  if (code) {
    const supabase = await createClient()
    
    // This exchanges the code for a session and sets the cookies
    const { error } = await supabase.auth.exchangeCodeForSession(code)
    
    if (!error) {
      // Successful login! Send them to the dashboard
      return NextResponse.redirect(`${origin}${next}`)
    }
    
    console.error('Auth code exchange error:', error)
  }

  // If something went wrong, send them back to login with an error
  return NextResponse.redirect(`${origin}/login?error=auth-callback-failed`)
}