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
  
  // Get all selected flavor notes from the checkboxes
  const flavor_notes = formData.getAll('flavor_notes') as string[]

  if (!roaster || !origin || !rating) {
    return { error: 'Required fields are missing.' }
  }

  const { error } = await supabase.from('coffee_entries').insert({
    roaster_name: roaster,
    origin_country: origin,
    entry_type: entry_type,
    rating: rating,
    flavor_notes: flavor_notes, // Saved as a JSON array
  })

  if (error) return { error: 'Failed to save.' }

  revalidatePath('/dashboard')
  redirect('/dashboard')
}