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
  type CoffeeMatchResult,
  type JournalRow,
} from '@/lib/coffee-match'

export type CoffeeMatchResponse =
  | { result: CoffeeMatchResult; error?: undefined }
  | { error: string; result?: undefined }

const BASE64_RE = /^[A-Za-z0-9+/]+={0,2}$/

export type CoffeeMatchInput =
  | { images: string[]; description?: undefined }
  | { description: string; images?: undefined }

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
    .select('approved, is_admin, access_tier')
    .eq('id', user.id)
    .single()
  if (!profile?.approved) return { error: 'Account pending approval.' }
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

  let text: string
  try {
    ;({ text } = await generateText({
      model: google('gemini-3.5-flash-lite'),
      maxRetries: 0,
      messages: [{
        role: 'user',
        content: [
          ...images.map(b64 => ({ type: 'image' as const, image: b64, mimeType: 'image/jpeg' as const })),
          { type: 'text' as const, text: buildMatchPrompt(history, description) },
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
    return { result: sanitizeMatch(JSON.parse(extractJson(text)), history) }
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
