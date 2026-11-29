'use server'

import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { ensurePalateProfile } from '@/lib/palate-server'

export interface BackfillResult {
  built: number
  upToDate: number
  notEnough: number
  failed: number
  remaining: number
  error?: string
}

/** Most profiles (re)built per call, so one request stays well under the time limit. */
const BUILDS_PER_CALL = 2

/**
 * Admin only: build palate profiles for approved users who have enough rated
 * coffees and no up-to-date profile. Call repeatedly until remaining is 0.
 */
export async function backfillPalateProfiles(): Promise<BackfillResult> {
  const empty = { built: 0, upToDate: 0, notEnough: 0, failed: 0, remaining: 0 }
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { ...empty, error: 'Not signed in.' }
  const { data: me } = await supabase.from('profiles').select('is_admin').eq('id', user.id).single()
  if (me?.is_admin !== true) return { ...empty, error: 'Admins only.' }

  const admin = createAdminClient()
  const { data: users, error } = await admin.from('profiles')
    .select('id, experience_level').eq('approved', true).order('id')
  if (error) return { ...empty, error: 'Could not load users.' }

  const result: BackfillResult = { ...empty }
  const list = users ?? []
  for (let i = 0; i < list.length; i++) {
    if (result.built + result.failed >= BUILDS_PER_CALL) {
      result.remaining = list.length - i
      break
    }
    const u = list[i]
    const r = await ensurePalateProfile(admin, admin, u.id, u.experience_level ?? null)
    if (!r.ok) {
      if (r.reason === 'not_enough') result.notEnough++
      else result.failed++
    } else if (r.bundle.rebuilt) result.built++
    else if (r.bundle.stale) result.failed++
    else result.upToDate++
  }
  return result
}
