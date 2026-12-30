'use server'

import { createClient } from '@/lib/supabase/server'
import { google } from '@ai-sdk/google'
import { generateText } from 'ai'
import { canUse } from '@/lib/access'
import { extractJson } from '@/lib/coffee-extract'
import { buildLinkPrompt, NO_COFFEE_FOUND, PAGE_ERROR_TEXT, sanitizeLinkExtraction, type LinkExtraction } from '@/lib/link-extract'
import { pageToText, parseLink } from '@/lib/link-page'
import { fetchPublicPage, PageError } from '@/lib/safe-fetch'
import { claimUsage } from '@/lib/usage-limit'

export type LinkExtractResponse = { result: LinkExtraction; error?: undefined } | { error: string; result?: undefined }

// A beta feature (Beta Tester tier and admins). Every entry point re-checks on
// the server; hiding the box in the form is not the gate.
async function getLinkUser() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { supabase, user: null, error: 'Not authenticated.' }

  const { data: profile } = await supabase
    .from('profiles')
    .select('approved, is_admin, access_tier')
    .eq('id', user.id)
    .single()

  if (!profile?.approved) return { supabase, user: null, error: 'Account pending approval.' }
  if (!canUse(profile, 'linkLogging')) return { supabase, user: null, error: 'Filling in from a link is not available yet.' }
  return { supabase, user, error: null }
}

/** Lets the form decide whether to show the link box. Not a security check. */
export async function getLinkLogAccess(): Promise<boolean> {
  const { user } = await getLinkUser()
  return user !== null
}

/** Read a roaster's product page and return the coffee's details. Nothing is saved. */
export async function extractCoffeeFromLink(input: string): Promise<LinkExtractResponse> {
  const { user, error } = await getLinkUser()
  if (!user) return { error }

  const url = parseLink(input)
  if (!url) return { error: 'Paste the link to the coffee’s page.' }

  // Counted before fetching, so a failing link can't be used to make unlimited
  // requests to other sites.
  const limited = await claimUsage(user.id, 'link')
  if (limited) return { error: limited }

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
