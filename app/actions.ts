// app/actions.ts
"use server";

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'

/**
 * EMAIL/PASSWORD AUTHENTICATION
 */

export async function login(formData: FormData) {
  const supabase = await createClient()
  const email = formData.get('email') as string
  const password = formData.get('password') as string

  const { error } = await supabase.auth.signInWithPassword({
    email,
    password,
  })

  if (error) {
    redirect('/login?error=Invalid credentials')
  }

  revalidatePath('/', 'layout')
  redirect('/dashboard')
}

export async function signup(formData: FormData) {
  const supabase = await createClient()
  const email = formData.get('email') as string
  const password = formData.get('password') as string

  const { error } = await supabase.auth.signUp({
    email,
    password,
  })

  if (error) {
    redirect('/login?error=Could not create account')
  }

  redirect('/login?message=Check your email to confirm your account')
}

/**
 * GOOGLE OAUTH & SESSION
 */

export async function signInWithGoogle() {
  const supabase = await createClient()
  
  // Use the origin (localhost or production domain)
  const origin = process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000'

  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: {
      // Direct callback to your app's auth handler
      redirectTo: `${origin}/auth/callback`,
    },
  })

  if (data?.url) redirect(data.url)
}

// Renamed from logout to signOut to resolve the component error
export async function signOut() {
  const supabase = await createClient()
  await supabase.auth.signOut()
  
  // Clear the cache and send user to the public homepage
  revalidatePath('/', 'layout')
  redirect('/')
}

/**
 * COFFEE LOG LOGIC
 */

export async function upsertCoffeeLog(id: string | null, prevState: any, formData: FormData) {
  const supabase = await createClient()

  const payload = {
    roaster_name: formData.get('roaster_name') as string,
    origin_country: formData.get('origin_country') as string,
    entry_type: formData.get('entry_type') as string,
    rating: parseFloat(formData.get('rating') as string),
    flavor_notes: formData.getAll('flavor_notes') as string[],
    notes: formData.get('notes') as string,
    metadata: {
      variety: formData.get('variety'),
      elevation: formData.get('elevation'),
      process: formData.get('process'),
      price: formData.get('price'),
    }
  }

  const query = id
    ? supabase.from('coffee_entries').update(payload).eq('id', id)
    : supabase.from('coffee_entries').insert(payload)

  const { error } = await query

  if (error) return { error: error.message }

  revalidatePath('/dashboard')
  if (!id) redirect('/dashboard')
  return { success: true }
}

export async function deleteCoffeeLog(id: string) {
  const supabase = await createClient()
  const { error } = await supabase.from('coffee_entries').delete().eq('id', id)
  if (error) throw new Error(error.message)
  revalidatePath('/dashboard')
}