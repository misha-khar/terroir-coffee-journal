'use server'

import { createClient } from '@/lib/supabase/server'
import { isAdmin } from '@/lib/access'
import { sanitizeDialInRecord } from '@/lib/dial-in-record'
import { revalidatePath } from 'next/cache'

/**
 * Save a Brewers Cup dial-in session (admin only) as a train_sessions row.
 * Called directly from the client, so it returns errors instead of redirecting.
 */
export async function saveDialInSession(input: unknown): Promise<{ ok: true; id: string } | { error: string }> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Not signed in.' }

  const { data: profile } = await supabase
    .from('profiles')
    .select('is_admin, approved')
    .eq('id', user.id)
    .single()
  if (profile?.approved !== true || !isAdmin(profile)) return { error: 'Dial-in is only available to admins.' }

  let record
  try {
    record = sanitizeDialInRecord(input)
  } catch {
    return { error: 'Add the coffee details and at least one brew before saving.' }
  }

  // Only link a journal coffee that belongs to this user.
  let coffeeId: string | null = null
  if (record.coffee.entryId) {
    const { data: entry } = await supabase
      .from('coffee_entries')
      .select('id')
      .eq('id', record.coffee.entryId)
      .eq('user_id', user.id)
      .maybeSingle()
    if (entry) coffeeId = entry.id
    else record.coffee.entryId = null
  }

  const { data: row, error } = await supabase
    .from('train_sessions')
    .insert({
      user_id: user.id,
      entry_mode: 'single',
      multi_type: null,
      scoring_mode: 'dial_in',
      coffee_a_id: coffeeId,
      coffee_b_id: null,
      session_data: { dial_in: record },
    })
    .select('id')
    .single()

  if (error || !row) return { error: "Couldn't save right now. Try again." }
  revalidatePath('/train')
  return { ok: true, id: row.id as string }
}
