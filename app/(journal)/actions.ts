"use server";

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'

export async function createCoffeeLog(prevState: any, formData: FormData) {
  const supabase = await createClient()
  
  // Extract data
  const roaster = formData.get('roaster_name') as string
  const origin = formData.get('origin_country') as string
  const entry_type = formData.get('entry_type') as 'cafe' | 'bag'
  const rating = parseInt(formData.get('rating') as string)

  // Simple Validation
  if (!roaster || !origin || !rating) {
    return { error: 'Please fill in all required fields.' }
  }

  const { error } = await supabase.from('coffee_entries').insert({
    roaster_name: roaster,
    origin_country: origin,
    entry_type: entry_type,
    rating: rating,
  })

  if (error) {
    return { error: 'Failed to save log. Try again.' }
  }

  // Refresh the dashboard and close the form
  revalidatePath('/dashboard')
  redirect('/dashboard')
}