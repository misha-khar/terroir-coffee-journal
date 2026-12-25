'use server'

import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { canUse } from '@/lib/access'
import { isDay, type Brew } from '@/lib/brews'
import { addBrew, changeBrew, readBrews, removeBrew, type Result } from '@/lib/brews-server'

/** Signed in, approved, and allowed brew history (Beta Tester or admin). */
async function getBrewLogUser(): Promise<{ userId: string; error?: undefined } | { error: string }> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Please sign in again.' }
  const { data: profile } = await supabase.from('profiles').select('approved, is_admin, access_tier').eq('id', user.id).single()
  if (!profile?.approved) return { error: 'Account pending approval.' }
  if (!canUse(profile, 'brewLog')) return { error: "Brew history isn't enabled for your account." }
  return { userId: user.id }
}

export async function getBrews(entryId: string): Promise<Result<{ brews: Brew[] }>> {
  const who = await getBrewLogUser()
  if (who.error !== undefined) return who
  return readBrews(createAdminClient(), who.userId, entryId)
}

export async function saveBrew(entryId: string, brewId: string | null, fields: unknown): Promise<Result<{ brew: Brew }>> {
  const who = await getBrewLogUser()
  if (who.error !== undefined) return who
  if (brewId !== null) return changeBrew(createAdminClient(), who.userId, brewId, fields)
  // The browser sends its own date: "today" on the server can be a day off.
  if (!isDay((fields as { brewed_on?: unknown } | null)?.brewed_on)) return { error: 'Add the date you brewed it.' }
  return addBrew(createAdminClient(), who.userId, entryId, fields, { source: 'app', today: '' })
}

export async function deleteBrew(brewId: string): Promise<Result<{ ok: true }>> {
  const who = await getBrewLogUser()
  if (who.error !== undefined) return who
  return removeBrew(createAdminClient(), who.userId, brewId)
}
