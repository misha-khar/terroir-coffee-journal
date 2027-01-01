// Limits on features that cost money or send messages. Server only.
//
// Every attempt is counted BEFORE the work starts, so failed attempts and
// requests sent at the same moment count too. The check and the count happen
// together in the database (claim_usage).

import { createAdminClient } from '@/lib/supabase/admin'

/** AI calls in any 24 hours, by everyone together. Real use is under 30 a day. */
export const AI_CALLS_PER_DAY_EVERYONE = 150
/** AI calls in any 24 hours, per person and bucket (below). A full palate rebuild can take 11. */
export const AI_CALLS_PER_DAY = 30
/** The same for Standard accounts, which anyone can open. */
export const AI_CALLS_PER_DAY_STANDARD = 10
/** All Standard accounts together, so they can't use up everyone's allowance. */
export const AI_CALLS_PER_DAY_ALL_STANDARD = 60

const BUCKETS = {
  // Everything a person asks the AI for shares one allowance.
  ai: { perMinute: 5, perHour: 30 },
  // Roaster-name clean-up runs by itself after saving a coffee, so it has its
  // own allowance: logging many coffees mustn't use up the scans.
  roaster: { perMinute: 30, perHour: 30 },
  support: { perMinute: 2, perHour: 5 },
} as const

const FEATURES = {
  scan: 'ai', voice: 'ai', link: 'ai', match: 'ai', brew: 'ai', recommendation: 'ai', profile: 'ai',
  roaster: 'roaster',
  support: 'support',
} as const satisfies Record<string, keyof typeof BUCKETS>

const MESSAGES: Record<string, string> = {
  minute: 'Too many requests — wait a moment and try again.',
  hour: 'Hourly limit reached. Try again in a bit.',
  day: "You've reached today's AI limit. Try again tomorrow.",
  standard: "Today's free AI allowance for all Standard accounts is used up. You can still fill things in by hand, or try again tomorrow.",
  everyone: "The journal has reached today's AI limit. Try again tomorrow.",
}
const UNAVAILABLE = 'Temporarily unavailable — please try again shortly.'

/**
 * Count one attempt. Returns null when it may go ahead, or the message to show.
 * Refuses if the count can't be recorded.
 *
 * @param aiCalls the most AI calls this attempt can make
 */
export async function claimUsage(userId: string, feature: keyof typeof FEATURES, aiCalls = 1): Promise<string | null> {
  try {
    const bucket = FEATURES[feature]
    const { data, error } = await createAdminClient().rpc('claim_usage', {
      p_user: userId, p_bucket: bucket, p_kind: feature, p_ai_calls: aiCalls,
      p_per_minute: BUCKETS[bucket].perMinute, p_per_hour: BUCKETS[bucket].perHour,
      p_ai_calls_per_day: AI_CALLS_PER_DAY, p_ai_calls_per_day_everyone: AI_CALLS_PER_DAY_EVERYONE,
      p_ai_calls_per_day_standard: AI_CALLS_PER_DAY_STANDARD, p_ai_calls_per_day_all_standard: AI_CALLS_PER_DAY_ALL_STANDARD,
    })
    if (error) throw new Error(error.message)
    if (data === 'ok') return null
    if (data === 'standard') console.error('Daily AI limit for Standard accounts reached.')
    if (data === 'everyone') console.error('Daily AI limit for everyone reached.')
    return MESSAGES[String(data)] ?? UNAVAILABLE
  } catch (err) {
    console.error('Usage limit check failed:', err instanceof Error ? err.message : err)
    return UNAVAILABLE
  }
}
