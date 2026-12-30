// Server-side palate profile: load, decide whether to rebuild, rebuild, save.
// Callers must have already checked who the user is and what they can use.

import { createHash } from 'crypto'
import type { SupabaseClient } from '@supabase/supabase-js'
import { google } from '@ai-sdk/google'
import { generateText } from 'ai'
import { extractJson } from '@/lib/coffee-extract'
import { claimUsage } from '@/lib/usage-limit'
import {
  type PalateRow, type PalateEntry, type PalateStats, type NoteTags,
  PALATE_MAX_ENTRIES, PALATE_MIN_RATED,
  toPalateEntries, fingerprintSource, entriesToTag, carryTags, computeStats, indexEntries, highlightIds,
} from '@/lib/palate'
import {
  type PalateProfileData, TAG_BATCH,
  buildTagPrompt, sanitizeTags, buildProfilePrompt, sanitizeProfile, summaryHeader, unsupportedTerms,
  worthRevisiting, revisitSection,
} from '@/lib/palate-ai'

export const PALATE_MODEL = 'gemini-3.5-flash-lite'

const PARTIAL = ':partial'
/** How long a profile with unread notes is reused before trying again. */
const PARTIAL_RETRY_MS = 60 * 60 * 1000

export const PALATE_ENTRY_COLUMNS =
  'id, coffee_name, roaster_name, origin_country, rating, entry_type, brewing_type, flavor_notes, notes, metadata, created_at, logged_at'

export interface SavedProfile {
  summary: string
  profile: PalateProfileData
  stats: PalateStats
  note_tags: NoteTags
  fingerprint: string
  entry_count: number
  generated_at: string
}

export interface PalateBundle {
  profile: SavedProfile
  entries: PalateEntry[]
  /** True when the saved profile was rebuilt during this call. */
  rebuilt: boolean
  /** True when a rebuild failed and an older profile is being used. */
  stale: boolean
}

export type EnsureResult =
  | { ok: true; bundle: PalateBundle }
  | { ok: false; reason: 'not_enough' | 'error'; message: string; rated?: number }

const LEVEL_SLUG = (level: string) => `level-${level.toLowerCase().replace(' ', '-')}`

async function ai(prompt: string): Promise<unknown> {
  const { text } = await generateText({ model: google(PALATE_MODEL), prompt, maxRetries: 0 })
  return JSON.parse(extractJson(text))
}

/**
 * Return the user's palate profile, rebuilding it only when their journal (or
 * experience level) has changed since it was saved.
 *
 * @param db    client used to read this user's entries/profile/prompts (the
 *              user's own session, or the service role for admin backfill)
 * @param admin service-role client, the only writer of palate_profiles
 */
export async function ensurePalateProfile(
  db: SupabaseClient, admin: SupabaseClient, userId: string, experienceLevel: string | null,
): Promise<EnsureResult> {
  const level = experienceLevel || 'Beginner'

  const [{ data: rows, error: rowsErr }, { data: saved }] = await Promise.all([
    db.from('coffee_entries').select(PALATE_ENTRY_COLUMNS).eq('user_id', userId)
      .order('created_at', { ascending: false }).limit(PALATE_MAX_ENTRIES),
    db.from('palate_profiles').select('summary, profile, stats, note_tags, fingerprint, entry_count, generated_at')
      .eq('user_id', userId).maybeSingle(),
  ])
  if (rowsErr) return { ok: false, reason: 'error', message: 'Could not load your journal — try again.' }

  const palateRows = (rows ?? []) as PalateRow[]
  const entries = toPalateEntries(palateRows)
  const rated = entries.filter(e => e.rating !== null).length
  if (rated < PALATE_MIN_RATED) {
    return { ok: false, reason: 'not_enough', rated, message: `Rate at least ${PALATE_MIN_RATED} coffees to build your palate profile.` }
  }

  const fingerprint = createHash('sha256').update(fingerprintSource(palateRows, level)).digest('hex')
  const prev = saved as SavedProfile | null
  if (prev && prev.fingerprint === fingerprint) {
    return { ok: true, bundle: { profile: prev, entries, rebuilt: false, stale: false } }
  }
  // Built from this same journal but some notes couldn't be read: reuse it for
  // a while instead of paying for a rebuild on every request.
  if (prev && prev.fingerprint === `${fingerprint}${PARTIAL}` &&
      Date.now() - Date.parse(prev.generated_at) < PARTIAL_RETRY_MS) {
    return { ok: true, bundle: { profile: prev, entries, rebuilt: false, stale: false } }
  }

  try {
    // 1. Recipe tags: reuse cached ones that still match; tag only new/edited notes.
    const tags = carryTags(entries, prev?.note_tags ?? {})
    const todo = entriesToTag(entries, tags)
    const batches: PalateEntry[][] = []
    for (let i = 0; i < todo.length; i += TAG_BATCH) batches.push(todo.slice(i, i + TAG_BATCH))
    // Count the most calls this rebuild can make: the notes, then the profile
    // and one retry.
    const limited = await claimUsage(userId, 'profile', batches.length + 2)
    if (limited) {
      if (prev) return { ok: true, bundle: { profile: prev, entries, rebuilt: false, stale: true } }
      return { ok: false, reason: 'error', message: limited }
    }
    const tagged = await Promise.allSettled(batches.map(async b => sanitizeTags(await ai(buildTagPrompt(b)), b)))
    let tagsComplete = true
    for (const r of tagged) {
      if (r.status === 'fulfilled') Object.assign(tags, r.value)
      else {
        // Untagged notes just count at full weight; they're retried later.
        tagsComplete = false
        console.error('Palate tagging failed:', r.reason instanceof Error ? r.reason.message : r.reason)
      }
    }

    // 2. Numbers, in code.
    const stats = computeStats(entries, tags)

    // 3. Written profile, from the numbers and a selection of coffees.
    const { data: promptRows } = await db.from('prompts').select('slug, content')
      .in('slug', ['general-instructions', LEVEL_SLUG(level)])
    const promptMap = Object.fromEntries((promptRows ?? []).map(p => [p.slug, p.content as string]))
    const highlights = indexEntries(entries, tags, highlightIds(entries, tags)).filter(e => e.flavors !== undefined)
    const profilePrompt = buildProfilePrompt({
      general: promptMap['general-instructions'] ?? '',
      voice: promptMap[LEVEL_SLUG(level)] ?? '',
      stats,
      highlights,
    })
    // One retry if the reply is unusable (bad JSON or a summary with no
    // sections) or uses descriptors the data doesn't support (e.g. altitude).
    // An unusable reply twice → the catch below keeps the old profile; a usable
    // one that still has an unsupported word is accepted rather than lost.
    const allNotes = entries.map(e => e.notes ?? '').join('\n')
    let built: ReturnType<typeof sanitizeProfile> | null = null
    let fallback: ReturnType<typeof sanitizeProfile> | null = null
    let lastErr: unknown = null
    for (let attempt = 0; attempt < 2 && !built; attempt++) {
      try {
        const candidate = sanitizeProfile(await ai(profilePrompt), highlights, { lowData: stats.lowData })
        if (unsupportedTerms(candidate.summary, allNotes).length === 0) built = candidate
        else fallback = candidate
      } catch (err) {
        lastErr = err
        const msg = err instanceof Error ? err.message : String(err)
        if (msg.includes('429') || /resource.?exhausted|rate.?limit/i.test(msg)) break
      }
    }
    built ??= fallback
    if (!built) throw lastErr ?? new Error('Profile build failed')
    const { summary, data } = built
    data.worth_revisiting = worthRevisiting(entries, tags, stats.baseline.median)
    const revisit = revisitSection(data.worth_revisiting)

    const profile: SavedProfile = {
      summary: [summaryHeader(stats), summary, revisit].filter(Boolean).join('\n\n'),
      profile: data,
      stats,
      note_tags: tags,
      // If some notes couldn't be tagged, don't mark this as up to date, so the
      // next request tries again.
      fingerprint: tagsComplete ? fingerprint : `${fingerprint}${PARTIAL}`,
      entry_count: entries.length,
      generated_at: new Date().toISOString(),
    }
    const { error: saveErr } = await admin.from('palate_profiles').upsert({
      user_id: userId, ...profile, experience_level: level,
    }, { onConflict: 'user_id' })
    if (saveErr) console.error('Palate profile save failed:', saveErr.message)

    return { ok: true, bundle: { profile, entries, rebuilt: true, stale: false } }
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err)
    console.error('Palate profile build failed:', msg)
    if (prev) return { ok: true, bundle: { profile: prev, entries, rebuilt: false, stale: true } }
    if (msg.includes('429') || /resource.?exhausted|rate.?limit/i.test(msg)) {
      return { ok: false, reason: 'error', message: 'The AI service is busy right now — please wait a moment and try again.' }
    }
    return { ok: false, reason: 'error', message: 'Could not build your palate profile — please try again.' }
  }
}
