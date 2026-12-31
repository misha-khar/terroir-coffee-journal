// middleware.ts
import { NextResponse, type NextRequest } from 'next/server'
import { updateSession } from '@/lib/supabase/middleware'

// Sign-in cookies belong to one address, so signing in only works if everyone
// uses the same one. Previews have their own addresses and aren't forwarded.
const OLD_HOST = 'terroir-coffee-journal.vercel.app'
const SITE_HOST = 'www.the-coffee-journal.com'

/** Where to send a page opened on the old address, or null to carry on as normal. */
function forwardFromOldAddress(request: NextRequest): URL | null {
    if (request.headers.get('host')?.toLowerCase() !== OLD_HOST) return null
    // Pages only: a form sent from a tab that was already open can't follow a move to another site.
    if (request.method !== 'GET' && request.method !== 'HEAD') return null
    // Changing the host on the parsed address keeps the path and query, and never lets the path pick the site.
    const url = new URL(request.url)
    url.protocol = 'https:'
    url.host = SITE_HOST
    url.port = ''
    return url
}

export async function middleware(request: NextRequest) {
    const forwardTo = forwardFromOldAddress(request)
    // Temporary (307), so browsers don't remember it and it can be undone.
    if (forwardTo) return NextResponse.redirect(forwardTo, 307)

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