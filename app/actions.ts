"use server";

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'

export async function signInWithGoogle() {
  const supabase = await createClient()
  
  // Explicitly use the site URL for Codespaces/Production
  const origin = process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000'

  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: {
      redirectTo: `${origin}/auth/callback`,
    },
  })

  if (error) {
    console.error('OAuth Error:', error)
    redirect('/login?error=Google login failed')
  }

  if (data?.url) {
    redirect(data.url)
  }
}

export async function login(formData: FormData) {
  const supabase = await createClient()
  const data = Object.fromEntries(formData)

  const { error } = await supabase.auth.signInWithPassword({
    email: data.email as string,
    password: data.password as string,
  })

  if (error) {
    redirect('/login?error=Invalid email or password')
  }

  revalidatePath('/', 'layout')
  redirect('/dashboard')
}

export async function signup(formData: FormData) {
  const supabase = await createClient()
  const data = Object.fromEntries(formData)

  const { error } = await supabase.auth.signUp({
    email: data.email as string,
    password: data.password as string,
  })

  if (error) {
    redirect('/login?error=Could not create account')
  }

  redirect('/login?message=Check your email to confirm your account')
}

export async function logout() {
  const supabase = await createClient()
  
  // 1. Sign out from Supabase (clears the session cookie)
  const { error } = await supabase.auth.signOut()

  if (error) {
    console.error('Logout error:', error)
    redirect('/dashboard?error=logout-failed')
  }

  // 2. Clear the cache for all pages to ensure no stale user data
  revalidatePath('/', 'layout')
  
  // 3. Send the user back to the login screen
  redirect('/login')
}
