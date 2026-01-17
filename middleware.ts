import { type NextRequest } from 'next/server'
import { updateSession } from '@/lib/supabase/middleware'

export async function middleware(request: NextRequest) {
  const { nextUrl } = request
  
  // Explicitly allow these paths to bypass the auth check
  const publicPaths = ['/login', '/auth', '/privacy', '/terms']
  
  const isPublicPath = publicPaths.some(path => 
    nextUrl.pathname.startsWith(path)
  )

  // If it's a public path, just update the session and let them through
  if (isPublicPath) {
    return await updateSession(request)
  }

  // For all other paths (like /dashboard), the updateSession logic 
  // inside your middleware should handle the redirect to /login
  return await updateSession(request)
}

export const config = {
  matcher: [
    /*
     * Match all request paths except for the ones starting with:
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico (favicon file)
     * - Public assets (svg, png, etc)
     */
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
}