'use server'

import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { isAdmin } from '@/lib/access'
import { readDialInRecord, sanitizeDialInRecord, type DialInRecord } from '@/lib/dial-in-record'
import { revalidatePath } from 'next/cache'

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

async function getAdmin() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { supabase, user: null, error: 'Not signed in.' }
  const { data: profile } = await supabase
    .from('profiles')
    .select('is_admin, approved')
    .eq('id', user.id)
    .single()
  if (profile?.approved !== true || !isAdmin(profile)) return { supabase, user: null, error: 'Dial-in is only available to admins.' }
  return { supabase, user, error: null }
}

/**
 * Save a Brewers Cup dial-in session (admin only). Without an id it creates a
 * train_sessions row; with one it updates that row, which must be the
 * caller's own dial-in session. Returns errors instead of redirecting.
 */
export async function saveDialInSession(input: unknown, id?: string | null): Promise<{ ok: true; id: string } | { error: string }> {
  const { supabase, user, error: authError } = await getAdmin()
  if (!user) return { error: authError! }
  if (id !== undefined && id !== null && (typeof id !== 'string' || !UUID_RE.test(id))) return { error: "Couldn't find that session." }

  let record: DialInRecord
  try {
    record = sanitizeDialInRecord(input)
  } catch {
    return { error: 'Add the coffee details and at least one brew before finishing.' }
  }
  record.savedAt = new Date().toISOString()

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

  if (id) {
    // train_sessions has no UPDATE policy, so write with the service role,
    // scoped to this user's own dial-in row.
    const { data: rows, error } = await createAdminClient()
      .from('train_sessions')
      .update({ coffee_a_id: coffeeId, session_data: { dial_in: record } })
      .eq('id', id)
      .eq('user_id', user.id)
      .eq('scoring_mode', 'dial_in')
      .select('id')
    if (error) return { error: "Couldn't save right now. Try again." }
    if (!rows || rows.length === 0) return { error: "Couldn't find that session." }
    revalidatePath('/train')
    return { ok: true, id }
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

/** One of the caller's own dial-in sessions, for reopening it (admin only). */
export async function getDialInSession(id: string): Promise<{ id: string; createdAt: string; record: DialInRecord } | null> {
  if (typeof id !== 'string' || !UUID_RE.test(id)) return null
  const { supabase, user } = await getAdmin()
  if (!user) return null
  const { data: row } = await supabase
    .from('train_sessions')
    .select('id, created_at, session_data')
    .eq('id', id)
    .eq('user_id', user.id)
    .eq('scoring_mode', 'dial_in')
    .maybeSingle()
  if (!row) return null
  const record = readDialInRecord((row.session_data as { dial_in?: unknown } | null)?.dial_in)
  return record ? { id: row.id as string, createdAt: row.created_at as string, record } : null
}

/** The newest unfinished dial-in session, so the setup screen can offer to continue it. */
export async function getLatestInProgressDialIn(): Promise<{ id: string; name: string; savedAt: string } | null> {
  const { supabase, user } = await getAdmin()
  if (!user) return null
  const { data } = await supabase
    .from('train_sessions')
    .select('id, created_at, session_data')
    .eq('user_id', user.id)
    .eq('scoring_mode', 'dial_in')
    .order('created_at', { ascending: false })
    .limit(20)
  for (const row of data ?? []) {
    const record = readDialInRecord((row.session_data as { dial_in?: unknown } | null)?.dial_in)
    if (record?.status === 'in_progress') {
      return { id: row.id as string, name: record.coffee.name ?? '', savedAt: (record.savedAt ?? row.created_at) as string }
    }
  }
  return null
}
