// app/actions.ts
"use server";

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import BadWordsNext from 'bad-words-next'
import en from 'bad-words-next/lib/en'

// Initialize profanity filter
const badwords = new BadWordsNext({ data: en });

/**
 * AUTHENTICATION ACTIONS
 */

// app/actions.ts

export async function login(formData: FormData) {
  const supabase = await createClient()
  const email = formData.get('email') as string
  const password = formData.get('password') as string

  const { error } = await supabase.auth.signInWithPassword({
    email,
    password,
  })

  if (error) {
    // Redirect back to home with error
    redirect('/?error=Invalid credentials')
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
    // Redirect back to home with error
    redirect(`/?error=${encodeURIComponent(error.message)}`)
  }

  // Redirect back to home with success message
  redirect('/?message=Check your email to confirm your account')
}

/**
 * GOOGLE OAUTH
 * This function handles the redirection to Google's authentication servers.
 */
export async function signInWithGoogle() {
  const supabase = await createClient()

  // Use the origin (localhost or production domain)
  const origin = process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000'

  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: {
      redirectTo: `${origin}/auth/callback`,
    },
  })

  if (data?.url) redirect(data.url)
}

export async function signOut() {
  const supabase = await createClient()
  await supabase.auth.signOut()
  revalidatePath('/', 'layout')
  redirect('/')
}

/**
 * USER PROFILE MANAGEMENT
 */

export async function updateProfile(prevState: any, formData: FormData) {
  const supabase = await createClient()

  const screenName = formData.get('screen_name') as string
  const experienceLevel = formData.get('experience_level') as string

  // Check for profanity in screen name
  if (badwords.check(screenName)) {
    return { error: "Please choose a more appropriate screen name." }
  }

  const { error } = await supabase.auth.updateUser({
    data: {
      screen_name: screenName,
      experience_level: experienceLevel
    }
  })

  if (error) {
    return { error: error.message }
  }

  revalidatePath('/settings')
  revalidatePath('/dashboard')
  return { success: true }
}

export async function deleteUserAccount() {
  const supabase = await createClient()

  // Calls the custom PostgreSQL function (RPC) created in Supabase
  const { error } = await supabase.rpc('delete_user_account')

  if (error) {
    console.error("Error deleting account:", error.message)
    redirect("/settings?error=Failed to delete account")
  }

  await supabase.auth.signOut()
  revalidatePath("/", "layout")
  redirect("/")
}

/**
 * COFFEE LOG LOGIC
 */

export async function upsertCoffeeLog(id: string | null, prevState: any, formData: FormData) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: "Unauthorized" }

  const payload = {
    user_id: user.id,
    coffee_name: (formData.get('coffee_name') as string) || null,
    roaster_name: formData.get('roaster_name') as string,
    origin_country: formData.get('origin_country') as string,
    entry_type: formData.get('entry_type') as string,
    cafe_name: (formData.get('cafe_name') as string) || null,
    brewing_type: (formData.get('brewing_type') as string) || null,
    logged_at: (formData.get('logged_at') as string) || new Date().toISOString().split('T')[0],
    buy_again: (formData.get('buy_again') as string) || null,
    rating: parseFloat(formData.get('rating') as string),
    flavor_notes: formData.getAll('flavor_notes') as string[],
    notes: formData.get('notes') as string,
    metadata: {
      variety: formData.get('variety'),
      elevation: formData.get('elevation'),
      process: formData.get('process'),
    }
  }

  const query = id
    ? supabase.from('coffee_entries').update(payload).eq('id', id).eq('user_id', user.id)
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