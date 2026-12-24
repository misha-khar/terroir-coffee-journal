'use server'

import { createClient } from '@/lib/supabase/server'
import { google } from '@ai-sdk/google'
import { generateText } from 'ai'
import { checkExtractionRateLimit, extractJson } from '@/lib/coffee-extract'
import { buildLinkPrompt, NO_COFFEE_FOUND, PAGE_ERROR_TEXT, sanitizeLinkExtraction, type LinkExtraction } from '@/lib/link-extract'
import { pageToText, parseLink } from '@/lib/link-page'
import { fetchPublicPage, PageError } from '@/lib/safe-fetch'

export type LinkExtractResponse = { result: LinkExtraction; error?: undefined } | { error: string; result?: undefined }

/** Read a roaster's product page and return the coffee's details. Nothing is saved. */
export async function extractCoffeeFromLink(input: string): Promise<LinkExtractResponse> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Not authenticated.' }

  const { data: profile } = await supabase.from('profiles').select('approved').eq('id', user.id).single()
  if (!profile?.approved) return { error: 'Account pending approval.' }

  const url = parseLink(input)
  if (!url) return { error: 'Paste the link to the coffee’s page.' }

  const limited = await checkExtractionRateLimit(supabase, user.id)
  if (limited) return { error: limited }
  // Count the attempt before fetching, so a failing link can't be used to make
  // unlimited requests to other sites. Fail closed if it can't be recorded.
  const { error: logError } = await supabase.from('image_extract_log').insert({ user_id: user.id })
  if (logError) return { error: 'Temporarily unavailable — please try again shortly.' }

  let page: string
  try {
    page = pageToText(await fetchPublicPage(url))
  } catch (err) {
    return { error: PAGE_ERROR_TEXT[err instanceof PageError ? err.code : 'unreachable'] }
  }
  if (!page) return { error: NO_COFFEE_FOUND }

  try {
    const { text } = await generateText({
      model: google('gemini-3.5-flash-lite'),
      system: buildLinkPrompt(url.hostname),
      prompt: page,
    })
    const result = sanitizeLinkExtraction(JSON.parse(extractJson(text)))
    return result ? { result } : { error: NO_COFFEE_FOUND }
  } catch {
    return { error: 'Couldn’t read that page. Try again, or scan the bag instead.' }
  }
}
