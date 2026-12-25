// lib/supabase/middleware.ts
import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'

export async function updateSession(request: NextRequest) {
    let supabaseResponse = NextResponse.next({
        request,
    })

    const supabase = createServerClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
        {
            cookies: {
                getAll() {
                    return request.cookies.getAll()
                },
                setAll(cookiesToSet) {
                    cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value))
                    supabaseResponse = NextResponse.next({
                        request,
                    })
                    cookiesToSet.forEach(({ name, value, options }) =>
                        supabaseResponse.cookies.set(name, value, options)
                    )
                },
            },
        }
    )

    const { data: { user } } = await supabase.auth.getUser()
    const path = request.nextUrl.pathname

    // 1. Define all routes that should be accessible without logging in
    // Removed '/login' as it no longer exists
    const publicRoutes = [
        '/',
        '/privacy',
        '/terms',
        '/manifest.json', // Add this
        '/sw.js',        // Add this (for the PWA service worker)
        '/icon.png',     // Add this (to ensure the icon is always reachable)
        '/workbox-*.js',
    ]

    // Check if current path is public or an auth callback path
    const isPublicRoute = 
        publicRoutes.includes(path) || 
        path.startsWith('/auth') || 
        path === '/oauth/consent' ||   // sends you to sign in, then back
        path.startsWith('/join') // <--- Add this line

    // RULE: If not logged in and trying to access a non-public route (like /dashboard), 
    // redirect to the homepage
    if (!user && !isPublicRoute) {
        const url = request.nextUrl.clone()
        url.pathname = '/'
        const redirectResponse = NextResponse.redirect(url)
        // Carry over any refreshed/cleared auth cookies set during getUser() so a
        // rotated session token — or an expiry clear — isn't dropped on this request.
        // Passing the full cookie object (not just name/value) preserves
        // path/maxAge/httpOnly/etc.
        supabaseResponse.cookies.getAll().forEach(cookie =>
            redirectResponse.cookies.set(cookie)
        )
        return redirectResponse
    }

    return supabaseResponse
}