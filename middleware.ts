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
         * - the Claude connector and its public details (they check tokens, not cookies)
         * - link-preview images and robots.txt (crawlers aren't signed in)
         */
        '/((?!_next/static|_next/image|favicon.ico|opengraph-image|twitter-image|robots.txt|api/mcp$|\\.well-known/|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
    ],
}