// Access levels. Stored as profiles.access_tier (0–2); admins (profiles.is_admin)
// get every feature regardless of tier.
//
// Tier numbers are internal. Users only ever see the labels below.

export const ACCESS_TIER = {
  GLOBAL: 0,     // basic logging, past entries, stats, settings
  ADVANCED: 1,   // + AI insights & recs, the Train section
  BETA: 2,       // + features being tested first (voice logging, comparisons, bag match)
} as const

export type AccessTier = (typeof ACCESS_TIER)[keyof typeof ACCESS_TIER]

export const ACCESS_TIERS: readonly AccessTier[] = [ACCESS_TIER.GLOBAL, ACCESS_TIER.ADVANCED, ACCESS_TIER.BETA]

export const ACCESS_TIER_LABEL: Record<AccessTier, string> = {
  0: 'Standard',
  1: 'AI & Advanced Logging',
  2: 'Beta Tester',
}

/**
 * Minimum tier per gated feature. To put a new feature in beta, add it here
 * with ACCESS_TIER.BETA and check canUse(profile, 'thatFeature') on the server.
 */
export const FEATURE_TIER = {
  aiInsights: ACCESS_TIER.ADVANCED,
  train: ACCESS_TIER.ADVANCED,
  comparison: ACCESS_TIER.BETA,
  voiceLogging: ACCESS_TIER.BETA,
  linkLogging: ACCESS_TIER.BETA,    // fill in the log form from a roaster's link
  brewLog: ACCESS_TIER.BETA,        // brew history on each coffee
  coffeeMatch: ACCESS_TIER.BETA,
  brewBuddy: ACCESS_TIER.BETA,      // recipe suggestions from your gear (/brew)   // "Will I like it?" (/match), its own dashboard tile
} as const satisfies Record<string, AccessTier>

/** Coffees a Standard user must log before they can request AI access. */
export const AI_ACCESS_MIN_ENTRIES = 5

export type Feature = keyof typeof FEATURE_TIER

export interface AccessProfile {
  access_tier?: unknown
  is_admin?: unknown
}

/** Coerce a stored or submitted value to a valid tier; anything else is Standard. */
export function toAccessTier(value: unknown): AccessTier {
  const n = typeof value === 'number' ? value : typeof value === 'string' && /^\d$/.test(value) ? Number(value) : NaN
  return (ACCESS_TIERS as readonly number[]).includes(n) ? (n as AccessTier) : ACCESS_TIER.GLOBAL
}

/** Strict parse for admin input: returns null for anything that isn't exactly a tier. */
export function parseAccessTier(value: unknown): AccessTier | null {
  if (typeof value !== 'string' || !/^\d$/.test(value)) return null
  const n = Number(value)
  return (ACCESS_TIERS as readonly number[]).includes(n) ? (n as AccessTier) : null
}

export function isAdmin(profile: AccessProfile | null | undefined): boolean {
  return profile?.is_admin === true
}

/** The Claude connector (/api/mcp) is for admins only while it's being tried out. */
export const canConnectClaude = isAdmin

export function canUse(profile: AccessProfile | null | undefined, feature: Feature): boolean {
  if (!profile) return false
  if (isAdmin(profile)) return true
  return toAccessTier(profile.access_tier) >= FEATURE_TIER[feature]
}
