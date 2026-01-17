"use server";

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'

/**
 * Handles both creating new entries and updating existing ones.
 * Using a single 'upsert' logic prevents code duplication.
 */
export async function upsertCoffeeLog(id: string | null, prevState: any, formData: FormData) {
  const supabase = await createClient()
  
  // 1. Structural Data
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

  // 2. Validation
  if (!payload.roaster_name || !payload.origin_country) {
    return { error: "Roaster and Origin are required to archive a discovery." }
  }

  // 3. Database Operation
  const query = id 
    ? supabase.from('coffee_entries').update(payload).eq('id', id)
    : supabase.from('coffee_entries').insert(payload)

  const { error } = await query

  if (error) {
    console.error('DB Error:', error.message)
    return { error: "Vault sync failed. Please check your connection." }
  }

  // 4. Cache Management
  revalidatePath('/dashboard')
  
  // Redirect only on new entries to clear the form state
  if (!id) redirect('/dashboard')
  return { success: true }
}

/**
 * Permanent removal of a discovery.
 */
export async function deleteCoffeeLog(id: string) {
  const supabase = await createClient()
  const { error } = await supabase.from('coffee_entries').delete().eq('id', id)
  
  if (error) throw new Error("Could not delete entry.")
  
  revalidatePath('/dashboard')
}

/**
 * Standard Auth Sign Out
 */
export async function logout() {
  const supabase = await createClient()
  await supabase.auth.signOut()
  redirect('/login')
}