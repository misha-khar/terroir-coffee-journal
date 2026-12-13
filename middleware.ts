// middleware.ts
import { type NextRequest } from 'next/server'
import { updateSession } from '@/lib/supabase/middleware'

export async function middleware(request: NextRequest) {
    return await updateSession(request)
}

export const config = {
    matcher: [
        /*
         * Match all paths except:
         * - static files (_next/static, _next/image, favicon.ico)
         * - images/assets (svg, png, etc.)
         * - link-preview images and robots.txt (crawlers aren't signed in)
         */
        '/((?!_next/static|_next/image|favicon.ico|opengraph-image|twitter-image|robots.txt|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
    ],
}