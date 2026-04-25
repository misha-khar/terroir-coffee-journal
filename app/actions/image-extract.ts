'use server'

import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import { google } from '@ai-sdk/google'
import { generateText } from 'ai'
import { VARIETIES, PROCESSES, LEXICON_NOTES } from '@/lib/coffee-data'

export interface ExtractedCoffeeData {
  coffee_name:    string | null
  roaster_name:   string | null
  origin_country: string[] | null
  variety:        string[] | null
  process:        string[] | null
  flavor_notes:   string[] | null
  notes:          string | null
}

export async function extractCoffeeFromImage(
  images: string[]  // 1–2 raw base64 JPEG strings (no data: prefix)
): Promise<{ data: ExtractedCoffeeData | null; error: string | null }> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/')

  if (!images.length || images.length > 2) {
    return { data: null, error: 'Provide 1 or 2 images.' }
  }
  for (const img of images) {
    if (typeof img !== 'string' || img.length > 2_800_000) {
      return { data: null, error: 'Image too large — please use a smaller photo.' }
    }
  }

  const prompt = `You are a coffee bag data extractor. Given one or two images of a coffee bag or info card, return ONLY a valid JSON object — no markdown, no extra text.

Fields to extract:
- coffee_name: string | null
- roaster_name: string | null
- origin_country: string[] | null  (list of country names, e.g. ["Ethiopia"])
- variety: string[] | null  — match to this list when possible: ${VARIETIES.join(', ')}
- process: string[] | null  — match to this list when possible: ${PROCESSES.join(', ')}
- flavor_notes: string[] | null  — match to this list when possible: ${LEXICON_NOTES.join(', ')}
- notes: string | null  (other useful details: farm, lot, elevation, producer — not tasting copy)

Rules:
- Return null for any field you cannot confidently read from the image.
- Never invent or guess values not visible in the image.
- For variety, process, and flavor_notes: prefer the closest term from the provided lists; use the text as-written only if no list match is close.
- flavor_notes must be tasting/sensory descriptors only — exclude marketing phrases.`

  try {
    const { text } = await generateText({
      model: google('gemini-2.0-flash-lite'),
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

    const cleaned = text.replace(/^```json\s*/i, '').replace(/\s*```$/i, '').trim()
    const parsed = JSON.parse(cleaned) as ExtractedCoffeeData
    return { data: parsed, error: null }
  } catch {
    return { data: null, error: 'Could not read the image — try a clearer, well-lit photo.' }
  }
}
