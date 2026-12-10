'use server'

import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { isAdmin } from '@/lib/access'
import { readDialInRecord, sanitizeDialInRecord, type DialInRecord } from '@/lib/dial-in-record'
import { revalidatePath } from 'next/cache'
import { waitUntil } from '@vercel/functions'
import { generateCleanCode } from '@/lib/utils'
import { fillBlankJournalFields, journalEntryFromDialIn, wantsJournalEntry, type JournalRow } from '@/lib/dial-in-journal'
import { ghostClerkNormalize } from './normalization'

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
export async function saveDialInSession(input: unknown, id?: string | null): Promise<{ ok: true; id: string; entryId: string | null } | { error: string }> {
  const { supabase, user, error: authError } = await getAdmin()
  if (!user) return { error: authError! }
  if (id !== undefined && id !== null && (typeof id !== 'string' || !UUID_RE.test(id))) return { error: "Couldn't find that session." }

  let record: DialInRecord
  try {
    record = sanitizeDialInRecord(input)
  } catch {
    return { error: 'Add the coffee details and at least one brew before finishing.' }
  }
  const now = new Date().toISOString()
  record.savedAt = now

  if (id) {
    const { data: prev } = await supabase
      .from('train_sessions')
      .select('id, coffee_a_id, session_data')
      .eq('id', id)
      .eq('user_id', user.id)
      .eq('scoring_mode', 'dial_in')
      .maybeSingle()
    if (!prev) return { error: "Couldn't find that session." }
    // Once the dial-in has made a journal entry it stays linked, and it never
    // makes a second one (even if the user deleted the first).
    const stored = (prev.session_data as { dial_in?: { journalEntryCreated?: unknown } } | null)?.dial_in
    if (stored?.journalEntryCreated === true) {
      record.journalEntryCreated = true
      if (!record.coffee.entryId && typeof prev.coffee_a_id === 'string') record.coffee.entryId = prev.coffee_a_id
    }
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

  coffeeId = await syncJournalEntry(supabase, user.id, record, coffeeId, now)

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
    return { ok: true, id, entryId: coffeeId }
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
  return { ok: true, id: row.id as string, entryId: coffeeId }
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

type Supabase = Awaited<ReturnType<typeof createClient>>

/**
 * Makes sure the coffee is in the journal. With no linked entry, creates an
 * untasted one (once per session); with the entry the dial-in made, fills any
 * details learned since. A journal failure never blocks saving the session.
 */
async function syncJournalEntry(supabase: Supabase, userId: string, record: DialInRecord, coffeeId: string | null, now: string): Promise<string | null> {
  try {
    if (!coffeeId) {
      if (record.journalEntryCreated || !wantsJournalEntry(record)) return null
      const row = journalEntryFromDialIn(record, { userId, loggedAt: now, shareCode: generateCleanCode(5), now })
      const { data: entry, error } = await supabase
        .from('coffee_entries')
        .insert(row)
        .select('id, coffee_name, roaster_name, origin_country, metadata')
        .single()
      if (error || !entry) { console.error('Dial-in journal entry failed:', error?.message); return null }
      record.coffee.entryId = entry.id
      record.journalEntryCreated = true
      waitUntil(ghostClerkNormalize(entry.id, {
        coffee_name: entry.coffee_name, roaster_name: entry.roaster_name, origin_country: entry.origin_country, metadata: entry.metadata,
      }))
      revalidatePath('/archive'); revalidatePath('/dashboard')
      return entry.id as string
    }
    if (record.journalEntryCreated) {
      const { data: entry } = await supabase
        .from('coffee_entries')
        .select('coffee_name, roaster_name, origin_country, rating, metadata')
        .eq('id', coffeeId)
        .eq('user_id', userId)
        .maybeSingle()
      const patch = entry ? fillBlankJournalFields(entry as JournalRow, record, now) : null
      if (patch) {
        const { error } = await supabase.from('coffee_entries').update(patch).eq('id', coffeeId).eq('user_id', userId)
        if (error) console.error('Dial-in journal update failed:', error.message)
        else { revalidatePath('/archive'); revalidatePath('/dashboard') }
      }
    }
  } catch (e) {
    console.error('Dial-in journal sync failed:', e instanceof Error ? e.message : e)
  }
  return coffeeId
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
