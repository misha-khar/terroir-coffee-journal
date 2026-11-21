// Shared, non-server helpers for AI extraction (voice logging).
// Kept out of 'use server' files because those may only export async functions.

import type { SupabaseClient } from '@supabase/supabase-js'

export const VOICE_TRANSCRIPT_MAX_CHARS = 2_000
export const VOICE_AUDIO_MAX_SECONDS = 45
// ~45 s of 32 kbps Opus is ~180 KB, ~240 KB as base64. Leave headroom for
// browsers that ignore the bitrate hint, but stay under Next's 1 MB
// server-action body limit.
export const VOICE_AUDIO_MAX_BASE64_CHARS = 900_000
export const VOICE_AUDIO_MEDIA_TYPES = [
  'audio/ogg', 'audio/webm', 'audio/mp4', 'audio/aac', 'audio/mpeg', 'audio/wav',
] as const

export type EntryType = 'Cafe' | 'At Home'
export type BuyAgain = 'Yes' | 'No' | 'Maybe'

export interface VoiceExtractedData {
  coffee_name:    string | null
  roaster_name:   string | null
  origin_country: string[] | null
  variety:        string[] | null
  process:        string[] | null
  flavor_notes:   string[] | null
  notes:          string | null
  rating:         number | null
  brewing_type:   string | null
  entry_type:     EntryType | null
  cafe_name:      string | null
  buy_again:      BuyAgain | null
  // Only set for the recorded-audio fallback, so the user can see what was heard.
  transcript:     string | null
}

/**
 * Join recognition results into one transcript. Chrome on Android returns
 * cumulative results in continuous mode ("hello", "hello world"), so a result
 * that extends the previous one replaces it instead of being appended.
 */
export function assembleTranscript(results: ArrayLike<{ 0?: { transcript?: string } }>): string {
  const parts: string[] = []
  for (const r of Array.from(results)) {
    const text = (r[0]?.transcript ?? '').trim()
    if (!text) continue
    const prev = parts[parts.length - 1]
    if (prev && text.toLowerCase().startsWith(prev.toLowerCase())) parts[parts.length - 1] = text
    else parts.push(text)
  }
  return parts.join(' ').replace(/\s+/g, ' ').trim()
}

/** Pull the first {...} object out of a model reply, tolerating fences and prose. */
export function extractJson(text: string): string {
  const stripped = text.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim()
  const start = stripped.indexOf('{')
  const end = stripped.lastIndexOf('}')
  if (start === -1 || end === -1 || end <= start) throw new Error('No JSON object found')
  return stripped.slice(start, end + 1)
}

const MAX_SHORT = 120
const MAX_NOTES = 1_000
const MAX_ITEMS = 10
const MAX_ITEM = 60

function toStr(v: unknown, max = MAX_SHORT): string | null {
  if (typeof v !== 'string') return null
  const s = v.trim()
  return s ? s.slice(0, max) : null
}

function toArr(v: unknown): string[] | null {
  if (v === null || v === undefined) return null
  const items = Array.isArray(v) ? v : typeof v === 'string' ? [v] : []
  const out: string[] = []
  for (const x of items) {
    if (typeof x !== 'string') continue
    const s = x.trim().slice(0, MAX_ITEM)
    if (s && !out.includes(s)) out.push(s)
    if (out.length >= MAX_ITEMS) break
  }
  return out.length ? out : null
}

/** Ratings are 1–10 in half steps, matching the form's own rounding. */
export function toRating(v: unknown): number | null {
  const n = typeof v === 'number' ? v : typeof v === 'string' ? parseFloat(v) : NaN
  if (!Number.isFinite(n)) return null
  const clamped = Math.min(10, Math.max(1, n))
  return Math.round(clamped * 2) / 2
}

function toEntryType(v: unknown): EntryType | null {
  if (typeof v !== 'string') return null
  const s = v.trim().toLowerCase()
  if (['cafe', 'café', 'coffee shop', 'shop'].includes(s)) return 'Cafe'
  if (['at home', 'home'].includes(s)) return 'At Home'
  return null
}

function toBuyAgain(v: unknown): BuyAgain | null {
  if (typeof v === 'boolean') return v ? 'Yes' : 'No'
  if (typeof v !== 'string') return null
  const s = v.trim().toLowerCase()
  if (s === 'yes') return 'Yes'
  if (s === 'no') return 'No'
  if (s === 'maybe') return 'Maybe'
  return null
}

/** Coerce an untrusted model reply into the exact shape the form accepts. */
export function sanitizeVoiceExtraction(raw: unknown): VoiceExtractedData {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
    throw new Error('Unexpected response shape')
  }
  const r = raw as Record<string, unknown>
  const entryType = toEntryType(r.entry_type)
  return {
    coffee_name:    toStr(r.coffee_name),
    roaster_name:   toStr(r.roaster_name),
    origin_country: toArr(r.origin_country),
    variety:        toArr(r.variety),
    process:        toArr(r.process),
    flavor_notes:   toArr(r.flavor_notes),
    notes:          toStr(r.notes, MAX_NOTES),
    rating:         toRating(r.rating),
    brewing_type:   toStr(r.brewing_type),
    entry_type:     entryType,
    // A café name only makes sense for café entries.
    cafe_name:      entryType === 'At Home' ? null : toStr(r.cafe_name),
    buy_again:      toBuyAgain(r.buy_again),
    transcript:     toStr(r.transcript, VOICE_TRANSCRIPT_MAX_CHARS),
  }
}

/**
 * Shared AI-extraction rate limit: 5 per minute, 30 per hour, counted in
 * image_extract_log (photo scans and voice logs share one budget).
 * Fails closed if the count query errors.
 */
export async function checkExtractionRateLimit(
  supabase: SupabaseClient,
  userId: string,
): Promise<string | null> {
  const now = Date.now()
  const [perMin, perHour] = await Promise.all([
    supabase.from('image_extract_log').select('id', { count: 'exact', head: true })
      .eq('user_id', userId).gte('created_at', new Date(now - 60_000).toISOString()),
    supabase.from('image_extract_log').select('id', { count: 'exact', head: true })
      .eq('user_id', userId).gte('created_at', new Date(now - 3_600_000).toISOString()),
  ])
  if (perMin.error || perHour.error) return 'Temporarily unavailable — please try again shortly.'
  if ((perMin.count ?? 0) >= 5) return 'Too many requests — wait a moment and try again.'
  if ((perHour.count ?? 0) >= 30) return 'Hourly limit reached. Try again in a bit.'
  return null
}
