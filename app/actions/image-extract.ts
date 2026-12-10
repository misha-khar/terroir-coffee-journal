'use server'

import { createClient } from '@/lib/supabase/server'
import { google } from '@ai-sdk/google'
import { generateText } from 'ai'
import { VARIETIES, PROCESSES } from '@/lib/coffee-data'

export interface ExtractedCoffeeData {
  coffee_name:    string | null
  roaster_name:   string | null
  origin_country: string[] | null
  variety:        string[] | null
  process:        string[] | null
  flavor_notes:   string[] | null
  notes:          string | null
  // Read for the Brewers Cup dial-in helper; the log form ignores them.
  altitude:       string | null
  roast_level:    string | null
  roast_date:     string | null   // YYYY-MM-DD
}

// Runtime sanitizer — Gemini occasionally returns a string where an array is expected.
// Coerce gracefully rather than letting bad shapes corrupt form state.
function sanitize(raw: unknown): ExtractedCoffeeData {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
    throw new Error('Unexpected response shape')
  }
  const r = raw as Record<string, unknown>

  const toStr = (v: unknown): string | null => {
    if (typeof v === 'string') return v.trim() || null
    return null
  }

  const toArr = (v: unknown): string[] | null => {
    if (v === null || v === undefined) return null
    if (Array.isArray(v)) {
      const filtered = v.filter((x): x is string => typeof x === 'string' && x.trim() !== '')
      return filtered.length ? filtered : null
    }
    // Gemini sometimes returns a single string instead of a one-element array
    if (typeof v === 'string') return v.trim() ? [v.trim()] : null
    return null
  }

  const toDate = (v: unknown): string | null => {
    const s = toStr(v)
    return s && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s)) ? s : null
  }

  return {
    coffee_name:    toStr(r.coffee_name),
    roaster_name:   toStr(r.roaster_name),
    origin_country: toArr(r.origin_country),
    variety:        toArr(r.variety),
    process:        toArr(r.process),
    flavor_notes:   toArr(r.flavor_notes),
    notes:          toStr(r.notes),
    altitude:       toStr(r.altitude)?.slice(0, 60) ?? null,
    roast_level:    toStr(r.roast_level)?.slice(0, 40) ?? null,
    roast_date:     toDate(r.roast_date),
  }
}

// Extract the first {...} JSON object from a string, handling markdown fences and
// any prose Gemini may have prepended/appended.
function extractJson(text: string): string {
  // Strip markdown code fences (``` or ```json)
  const stripped = text.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim()
  // Find the outermost {...} block in case there's surrounding prose
  const start = stripped.indexOf('{')
  const end   = stripped.lastIndexOf('}')
  if (start === -1 || end === -1 || end <= start) throw new Error('No JSON object found')
  return stripped.slice(start, end + 1)
}

export async function extractCoffeeFromImage(
  images: string[]  // 1–2 raw base64 JPEG strings (no data: URI prefix)
): Promise<{ data: ExtractedCoffeeData | null; error: string | null }> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  // Fix #1: return an error instead of redirect — this action is called directly,
  // not via form action, so redirect() would surface as an unhandled exception.
  if (!user) return { data: null, error: 'Not authenticated.' }

  const { data: approvalCheck } = await supabase.from('profiles').select('approved').eq('id', user.id).single()
  if (!approvalCheck?.approved) return { data: null, error: 'Account pending approval.' }

  // Input validation
  if (!Array.isArray(images) || images.length === 0 || images.length > 2) {
    return { data: null, error: 'Provide 1 or 2 images.' }
  }
  for (const img of images) {
    if (typeof img !== 'string' || img.length > 2_800_000) {
      return { data: null, error: 'Image too large — please use a smaller photo.' }
    }
  }

  // Fix #2: Rate limiting — max 5 per minute, 30 per hour.
  // Fails closed (blocks the scan) if the image_extract_log table is missing or
  // the count query errors, rather than letting an unbounded vision call through.
  const now = Date.now()
  const [perMinResult, perHourResult] = await Promise.all([
    supabase
      .from('image_extract_log')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', user.id)
      .gte('created_at', new Date(now - 60_000).toISOString()),
    supabase
      .from('image_extract_log')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', user.id)
      .gte('created_at', new Date(now - 3_600_000).toISOString()),
  ])

  // Fail closed: if the limiter query errors, block rather than allow an
  // unbounded expensive vision call through.
  if (perMinResult.error || perHourResult.error) {
    return { data: null, error: 'Scan is temporarily unavailable — please try again shortly.' }
  }
  if ((perMinResult.count ?? 0) >= 5) {
    return { data: null, error: 'Too many scans — wait a moment and try again.' }
  }
  if ((perHourResult.count ?? 0) >= 30) {
    return { data: null, error: 'Hourly scan limit reached. Try again in a bit.' }
  }

  const prompt = `You are a coffee bag data extractor. Given one or two images of a coffee bag or info card, return ONLY a valid JSON object — no markdown, no extra text.

Fields to extract:
- coffee_name: string | null
- roaster_name: string | null
- origin_country: string[] | null  (list of country names, e.g. ["Ethiopia"])
- variety: string[] | null  — match to this list when possible: ${VARIETIES.join(', ')}
- process: string[] | null  — match to this list when possible: ${PROCESSES.join(', ')}
- flavor_notes: string[] | null  — copy the exact words printed on the bag; do NOT paraphrase or substitute synonyms
- notes: string | null  (other useful details: farm, lot, elevation, producer — not tasting copy)
- altitude: string | null  (growing altitude exactly as printed, e.g. "1,950–2,100 masl")
- roast_level: string | null  (only if printed, e.g. "Light", "Medium")
- roast_date: string | null  (roast date as YYYY-MM-DD, only if printed with a full day, month and year)

Rules:
- Return null for any field you cannot confidently read from the image.
- Never invent or guess values not visible in the image.
- For variety and process: prefer the closest term from the provided lists; use the text as-written only if no list match is close.
- For flavor_notes: transcribe each descriptor exactly as printed — preserve capitalisation, hyphens, and multi-word phrases (e.g. "sun-dried cherry", "brown butter", "jasmine tea").
- flavor_notes must be tasting/sensory descriptors only — exclude marketing phrases like "perfect balance" or "single origin".`

  try {
    const { text } = await generateText({
      model: google('gemini-3.5-flash-lite'),
      messages: [
        {
          role: 'user',
          content: [
            ...images.map(b64 => ({
              type: 'image' as const,
              image: b64,
              mimeType: 'image/jpeg' as const,
            })),
            { type: 'text', text: prompt },
          ],
        },
      ],
    })

    // Fix #3 + #4: robust JSON extraction + runtime type sanitization
    const jsonStr = extractJson(text)
    const data = sanitize(JSON.parse(jsonStr))

    // Log for rate limiting (non-fatal if table is missing)
    await supabase.from('image_extract_log').insert({ user_id: user.id })

    return { data, error: null }
  } catch {
    return { data: null, error: 'Could not read the image — try a clearer, well-lit photo.' }
  }
}
