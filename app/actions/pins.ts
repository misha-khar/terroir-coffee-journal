'use server'

import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { visibleFeatures, validatePinsInput, resolvePins } from '@/lib/features'

/**
 * Save the user's pinned home-screen features (ordered, at most 3), or null
 * to go back to the defaults. Only features this user can see are accepted.
 */
export async function setPinnedFeatures(input: unknown): Promise<{ ok: true; pins: string[] } | { error: string }> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Not signed in.' }
  const { data: profile } = await supabase.from('profiles')
    .select('approved, access_tier, is_admin').eq('id', user.id).single()
  if (!profile?.approved) return { error: 'Account pending approval.' }

  const visible = visibleFeatures(profile)
  const checked = validatePinsInput(input, visible)
  if (!checked.ok) return { error: checked.error }

  // profiles.pinned_features is read-only to users; write it with the service role.
  const { error } = await createAdminClient().from('profiles')
    .update({ pinned_features: checked.value }).eq('id', user.id)
  if (error) return { error: "Couldn't save your pins. Please try again." }

  revalidatePath('/dashboard'); revalidatePath('/dashboard/more'); revalidatePath('/settings')
  return { ok: true, pins: resolvePins(checked.value, visible) }
}
