'use server'

import { createClient } from '@/lib/supabase/server'
import { canUse } from '@/lib/access'
import { redirect } from 'next/navigation'
import { revalidatePath } from 'next/cache'

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export async function saveFlavorSession(params: {
  coffeeId: string | null
  brewNotes: string
  flavors: string[]
}): Promise<{ id: string | null; error: string | null }> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/')

  const { data: profile } = await supabase
    .from('profiles')
    .select('access_tier, is_admin, approved')
    .eq('id', user.id)
    .single()

  if (profile?.approved !== true) redirect('/pending')
  if (!canUse(profile, 'train')) redirect('/dashboard?error=Access+Restricted')

  // Validate and verify ownership of coffeeId
  let validCoffeeId: string | null = null
  if (params.coffeeId) {
    if (!UUID_RE.test(params.coffeeId)) {
      return { id: null, error: 'Invalid coffee reference.' }
    }
    const { data: entry } = await supabase
      .from('coffee_entries')
      .select('id')
      .eq('id', params.coffeeId)
      .eq('user_id', user.id)
      .maybeSingle()
    if (!entry) {
      return { id: null, error: 'Coffee entry not found.' }
    }
    validCoffeeId = params.coffeeId
  }

  const brew_notes = params.brewNotes.slice(0, 1000).trim() || null
  const flavors = params.flavors
    .filter(f => typeof f === 'string' && f.trim().length > 0)
    .slice(0, 200)
    .map(f => f.slice(0, 100))

  const { data, error } = await supabase
    .from('flavor_training_sessions')
    .insert({
      user_id: user.id,
      coffee_id: validCoffeeId,
      brew_notes,
      flavors,
    })
    .select('id')
    .single()

  if (error) return { id: null, error: error.message }

  revalidatePath('/train')
  revalidatePath('/dashboard')

  return { id: data.id, error: null }
}
