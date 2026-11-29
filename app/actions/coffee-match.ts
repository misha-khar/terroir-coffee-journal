'use server'

import { createClient } from '@/lib/supabase/server'
import { google } from '@ai-sdk/google'
import { generateText } from 'ai'
import { canUse } from '@/lib/access'
import { extractJson, checkExtractionRateLimit } from '@/lib/coffee-extract'
import {
  buildHistory,
  buildMatchPrompt,
  cleanDescription,
  countRated,
  sanitizeMatch,
  NotACoffeeError,
  MATCH_HISTORY_LIMIT,
  MATCH_MAX_IMAGES,
  MATCH_MAX_IMAGE_CHARS,
  MATCH_MIN_RATED_ENTRIES,
  MATCH_DESCRIPTION_MAX,
  historyRefs,
  parseMatchMethod,
  type CoffeeMatchResult,
  type JournalRow,
  type MatchMethod,
  type MatchRef,
} from '@/lib/coffee-match'
import { createAdminClient } from '@/lib/supabase/admin'
import { ensurePalateProfile } from '@/lib/palate-server'
import { indexEntries, highlightIds, percentileOf, describeRelative, METHOD_BASELINE_MIN, type PalateEntry } from '@/lib/palate'
import { profileContext } from '@/lib/palate-ai'

export type CoffeeMatchResponse =
  | { result: CoffeeMatchResult; error?: undefined }
  | { error: string; result?: undefined }

const BASE64_RE = /^[A-Za-z0-9+/]+={0,2}$/

const raw0 = (input: unknown) => (typeof input === 'object' && input !== null && !Array.isArray(input) ? input : {}) as Record<string, unknown>

/** The ratings a prediction is compared against: same method if there's enough, else all. */
function scaleFor(entries: PalateEntry[], method: MatchMethod | null) {
  const rated = entries.filter(e => e.rating !== null)
  const all = rated.map(e => e.rating!)
  let same: number[] | null = null
  if (method) {
    same = rated.filter(e => method === 'cafe' ? e.setting === 'cafe' : e.family === method).map(e => e.rating!)
    if (same.length < METHOD_BASELINE_MIN) same = null
  }
  const pool = [...(same ?? all)].sort((a, b) => a - b)
  const mid = pool.length ? (pool.length % 2 ? pool[(pool.length - 1) / 2] : (pool[pool.length / 2 - 1] + pool[pool.length / 2]) / 2) : null
  return { all, method: same, typical: mid === null ? null : Math.round(mid * 10) / 10 }
}

export type CoffeeMatchInput =
  | { images: string[]; description?: undefined; method?: MatchMethod | null }
  | { description: string; images?: undefined; method?: MatchMethod | null }

/**
 * "Will I like it?" — read a coffee bag photo (or a typed description) and
 * predict, from the caller's own journal, whether they'll enjoy it. Beta
 * feature: re-checked here, the UI hiding it is not the gate. Shares the
 * photo-scan rate limit.
 */
export async function predictCoffeeMatch(input: CoffeeMatchInput): Promise<CoffeeMatchResponse> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Not authenticated.' }

  const { data: profile } = await supabase
    .from('profiles')
    .select('approved, is_admin, access_tier, experience_level')
    .eq('id', user.id)
    .single()
  if (!profile?.approved) return { error: 'Account pending approval.' }
  const method = parseMatchMethod(raw0(input).method)
  if (raw0(input).method !== undefined && raw0(input).method !== null && !method) return { error: 'Unknown brew method.' }
  if (!canUse(profile, 'coffeeMatch')) return { error: "This feature isn't enabled for your account." }

  // Exactly one of: 1–2 photos, or a typed description.
  const raw = (typeof input === 'object' && input !== null ? input : {}) as Record<string, unknown>
  const hasImages = raw.images !== undefined
  const hasText = raw.description !== undefined
  if (hasImages === hasText) return { error: 'Add a photo of the bag or describe the coffee.' }

  let images: string[] = []
  let description: string | undefined
  if (hasImages) {
    if (!Array.isArray(raw.images) || raw.images.length === 0 || raw.images.length > MATCH_MAX_IMAGES) {
      return { error: 'Add one or two photos of the bag.' }
    }
    for (const img of raw.images) {
      if (typeof img !== 'string' || img.length === 0 || img.length > MATCH_MAX_IMAGE_CHARS || !BASE64_RE.test(img)) {
        return { error: 'That photo is too large or unreadable — try another.' }
      }
    }
    images = raw.images as string[]
  } else {
    const cleaned = cleanDescription(raw.description)
    if (!cleaned) return { error: `Describe the coffee in a few words (up to ${MATCH_DESCRIPTION_MAX} characters).` }
    description = cleaned
  }

  const limited = await checkExtractionRateLimit(supabase, user.id)
  if (limited) return { error: limited }

  // Prefer the saved palate profile (rebuilt if the journal changed); fall
  // back to the raw journal if the profile can't be built right now.
  const ensured = await ensurePalateProfile(supabase, createAdminClient(), user.id, profile.experience_level ?? null)
  if (!ensured.ok && ensured.reason === 'not_enough') {
    return { error: `Rate at least ${MATCH_MIN_RATED_ENTRIES} coffees first so there's something to compare against.` }
  }

  let refs: MatchRef[]
  let prompt: string
  let ratingsForScale: { all: number[]; method: number[] | null; typical: number | null } | null = null
  if (ensured.ok) {
    const { profile: palate, entries } = ensured.bundle
    const coffees = indexEntries(entries, palate.note_tags, highlightIds(entries, palate.note_tags))
    refs = coffees.map(c => ({ id: c.id, name: c.name, roaster: c.roaster, rating: c.rating }))
    prompt = buildMatchPrompt({ palate: profileContext(palate, coffees), description, method })
    ratingsForScale = scaleFor(entries, method)
  } else {
    const { data: rows, error: rowsError } = await supabase
      .from('coffee_entries')
      .select('coffee_name, roaster_name, origin_country, rating, buy_again, flavor_notes, notes, brewing_type, metadata')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
      .limit(MATCH_HISTORY_LIMIT)
    if (rowsError) return { error: 'Could not load your journal — try again.' }
    const journal = (rows ?? []) as JournalRow[]
    if (countRated(journal) < MATCH_MIN_RATED_ENTRIES) {
      return { error: `Rate at least ${MATCH_MIN_RATED_ENTRIES} coffees first so there's something to compare against.` }
    }
    const history = buildHistory(journal)
    refs = historyRefs(history)
    prompt = buildMatchPrompt({ history, description, method })
  }

  let text: string
  try {
    ;({ text } = await generateText({
      model: google('gemini-3.5-flash-lite'),
      maxRetries: 0,
      messages: [{
        role: 'user',
        content: [
          ...images.map(b64 => ({ type: 'image' as const, image: b64, mimeType: 'image/jpeg' as const })),
          { type: 'text' as const, text: prompt },
        ],
      }],
    }))
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err)
    if (msg.includes('429') || /resource.?exhausted|rate.?limit/i.test(msg)) {
      return { error: 'The AI service is busy right now — please wait a moment and try again.' }
    }
    console.error('Coffee match error:', msg)
    return { error: 'Something went wrong — please try again.' }
  }

  // Count the call against the shared budget whether or not the reply is usable.
  await supabase.from('image_extract_log').insert({ user_id: user.id })

  try {
    const result = sanitizeMatch(JSON.parse(extractJson(text)), refs, method)
    if (ratingsForScale && result.predicted_rating !== null) {
      const scale = ratingsForScale.method ?? ratingsForScale.all
      const pct = percentileOf(result.predicted_rating, scale)
      result.relative = { pct, label: describeRelative(pct), typical: ratingsForScale.typical ?? NaN, byMethod: ratingsForScale.method !== null }
    }
    return { result }
  } catch (err) {
    if (err instanceof NotACoffeeError) {
      return { error: description
        ? "Couldn't tell which coffee that is — add the roaster, origin or tasting notes."
        : "Couldn't find a coffee bag in that photo — try a clear shot of the label." }
    }
    return { error: description
      ? 'Something went wrong reading that — try rewording it.'
      : 'Could not read the bag — try a clearer, well-lit photo.' }
  }
}
