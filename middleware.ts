import { type NextRequest } from 'next/server'
import { updateSession } from '@/lib/supabase/middleware'

export async function middleware(request: NextRequest) {
  const { nextUrl } = request
  
  // 1. Define your public routes that don't require login
  const publicRoutes = ['/login', '/auth', '/privacy', '/terms']
  
  // 2. Check if the current path is public
  const isPublicRoute = publicRoutes.some(route => 
    nextUrl.pathname.startsWith(route)
  )

  // 3. Update the session (this refreshes the cookie)
  const response = await updateSession(request)

  // 4. Logic: If not public and no session, you can redirect here 
  // (or handle inside updateSession if following the standard Supabase pattern)
  
  return response
}

export const config = {
  matcher: [
    /*
     * Match all request paths except for the ones starting with:
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico (favicon file)
     * Feel free to modify this pattern to include more paths.
     */
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
}