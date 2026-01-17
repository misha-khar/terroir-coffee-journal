// src/lib/supabase/middleware.ts
import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'

export async function updateSession(request: NextRequest) {
    let supabaseResponse = NextResponse.next({ request })

    const supabase = createServerClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
        {
            cookies: {
                getAll() { return request.cookies.getAll() },
                setAll(cookiesToSet) {
                    cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value))
                    supabaseResponse = NextResponse.next({ request })
                    cookiesToSet.forEach(({ name, value, options }) =>
                        supabaseResponse.cookies.set(name, value, options)
                    )
                },
            },
        }
    )

    const { data: { user } } = await supabase.auth.getUser()
    const path = request.nextUrl.pathname

    // 1. Define your Public Routes
    // Add any new public pages to this list
    const publicRoutes = [
        '/',
        '/login',
        '/auth',
        '/privacy-policy',
        '/terms-of-service',
    ]

    // Check if the current path is in the public list or starts with an auth path
    const isPublicRoute = publicRoutes.some(route => 
        path === route || path.startsWith('/auth')
    )

    const isAuthPage = path.startsWith('/login')

    // RULE A: If NOT logged in and trying to access a PROTECTED route
    if (!user && !isPublicRoute) {
        const url = request.nextUrl.clone()
        url.pathname = '/login'
        return NextResponse.redirect(url)
    }

    // RULE B: If LOGGED in and trying to access the Login page
    // (We allow them to stay on Privacy/Terms even if logged in)
    if (user && isAuthPage) {
        const url = request.nextUrl.clone()
        url.pathname = '/' 
        return NextResponse.redirect(url)
    }

    return supabaseResponse
}