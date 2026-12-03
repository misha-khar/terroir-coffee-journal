// Home-screen features: one list, used by the dashboard, the "View more" page
// and Settings → Pinned features. To add a feature, add one entry to FEATURES.
// Pure (no React, no database) so it can be unit-tested.
//
// Fixed tiles (not in this list, never pinnable):
//   - "Log a Coffee": always the top tile.
//   - "Admin Terminal": admins only, always the bottom tile, below "View more".

import { canUse, isAdmin, type AccessProfile, type Feature } from '@/lib/access'

export type FeatureIcon = 'archive' | 'stats' | 'sparkles' | 'scale' | 'scan' | 'coffee' | 'flask' | 'shield'

/**
 * Who sees a tile:
 * - everyone: all approved users
 * - teaser:   all users; without access it shows as locked (the page itself
 *             explains how to unlock). Used to encourage logging.
 * - access:   only users with that feature (hidden from everyone else)
 * (Admin-only tools aren't pinnable: see ADMIN_TILE.)
 */
export type Visibility =
  | { kind: 'everyone' }
  | { kind: 'teaser'; feature: Feature }
  | { kind: 'access'; feature: Feature }

export interface FeatureDef {
  /** Stable id stored in profiles.pinned_features. Never rename; add a new one instead. */
  id: string
  label: string
  subtitle?: string
  /** Subtitle shown instead when the tile is a locked teaser. */
  lockedSubtitle?: string
  href: string
  icon: FeatureIcon
  tone: 'primary' | 'card'
  badge?: string
  visibility: Visibility
}

/** Display order for "View more" and Settings. */
export const FEATURES: readonly FeatureDef[] = [
  { id: 'archive', label: 'View Past Entries', href: '/archive', icon: 'archive', tone: 'card', visibility: { kind: 'everyone' } },
  { id: 'stats', label: 'My Stats', href: '/stats', icon: 'stats', tone: 'card', visibility: { kind: 'everyone' } },
  {
    id: 'insights', label: 'AI Insights & Recs', href: '/recs', icon: 'sparkles', tone: 'card',
    lockedSubtitle: 'Log 5 coffees to unlock', visibility: { kind: 'teaser', feature: 'aiInsights' },
  },
  { id: 'compare', label: 'Compare Coffees', subtitle: 'Two of your coffees, side by side', href: '/dashboard/comparison', icon: 'scale', tone: 'card', visibility: { kind: 'access', feature: 'comparison' } },
  { id: 'match', label: 'Will I Like It?', subtitle: 'Check a bag before you buy', href: '/match', icon: 'scan', tone: 'card', badge: 'Beta', visibility: { kind: 'access', feature: 'coffeeMatch' } },
  { id: 'brew', label: 'Brew Buddy', subtitle: 'A recipe for your gear', href: '/brew', icon: 'coffee', tone: 'card', badge: 'Beta', visibility: { kind: 'access', feature: 'brewBuddy' } },
  { id: 'train', label: 'Train', subtitle: 'Brewers Cup Training Sessions', href: '/train', icon: 'flask', tone: 'primary', badge: 'Tester', visibility: { kind: 'access', feature: 'train' } },
]

export const MAX_PINS = 3
/** Pins for anyone who has never chosen (profiles.pinned_features is null). */
export const DEFAULT_PINS: readonly string[] = ['archive', 'stats', 'insights']
export const FEATURE_ID_RE = /^[a-z0-9-]{1,40}$/

/** A tile as the UI needs it (serialisable). */
export interface TileData {
  id: string
  label: string
  subtitle: string | null
  href: string
  icon: FeatureIcon
  tone: 'primary' | 'card'
  badge: string | null
  locked: boolean
}

/** Admins only; always the last tile on the home screen, below "View more". */
export const ADMIN_TILE: TileData = {
  id: 'admin', label: 'Admin Terminal', subtitle: 'System Management', href: '/admin',
  icon: 'shield', tone: 'primary', badge: null, locked: false,
}

export function adminTile(profile: AccessProfile | null | undefined): TileData | null {
  return isAdmin(profile) ? ADMIN_TILE : null
}

/** Features this user can see, in display order, with whether each is a locked teaser. */
export function visibleFeatures(profile: AccessProfile | null | undefined): TileData[] {
  const out: TileData[] = []
  for (const f of FEATURES) {
    const v = f.visibility
    let show = false
    let locked = false
    if (v.kind === 'everyone') show = true
    else if (v.kind === 'access') show = canUse(profile, v.feature)
    else { show = true; locked = !canUse(profile, v.feature) }
    if (!show) continue
    out.push({
      id: f.id, label: f.label,
      subtitle: (locked ? f.lockedSubtitle : f.subtitle) ?? null,
      href: f.href, icon: f.icon, tone: f.tone,
      badge: locked ? 'Locked' : f.badge ?? null,
      locked,
    })
  }
  return out
}

/**
 * The ids to show as pinned, in the user's order. null/undefined (never
 * chosen) → the defaults. Unknown ids (removed features) and features the
 * user can't see (e.g. lost access) are skipped, so stored pins never break
 * the page and come back if access returns.
 */
export function resolvePins(stored: unknown, visible: TileData[]): string[] {
  const visibleIds = new Set(visible.map(v => v.id))
  const source = stored === null || stored === undefined ? DEFAULT_PINS : Array.isArray(stored) ? stored : []
  const out: string[] = []
  for (const id of source) {
    if (typeof id === 'string' && visibleIds.has(id) && !out.includes(id)) out.push(id)
    if (out.length >= MAX_PINS) break
  }
  return out
}

/** Split visible features into pinned (in pin order) and the rest (display order). */
export function splitTiles(visible: TileData[], pins: string[]) {
  const byId = new Map(visible.map(v => [v.id, v]))
  return {
    pinned: pins.map(id => byId.get(id)).filter((t): t is TileData => !!t),
    more: visible.filter(v => !pins.includes(v.id)),
  }
}

/**
 * Validate pins sent by the browser. null = reset to defaults. Otherwise an
 * array of at most MAX_PINS distinct ids, each a feature this user can see.
 * Returns the cleaned value, or an error message.
 */
export function validatePinsInput(input: unknown, visible: TileData[]): { ok: true; value: string[] | null } | { ok: false; error: string } {
  if (input === null) return { ok: true, value: null }
  if (!Array.isArray(input)) return { ok: false, error: 'Invalid pins.' }
  if (input.length > MAX_PINS) return { ok: false, error: `You can pin up to ${MAX_PINS} features.` }
  const visibleIds = new Set(visible.map(v => v.id))
  const out: string[] = []
  for (const id of input) {
    if (typeof id !== 'string' || !FEATURE_ID_RE.test(id) || !visibleIds.has(id)) return { ok: false, error: "That feature isn't available." }
    if (out.includes(id)) return { ok: false, error: 'Each feature can only be pinned once.' }
    out.push(id)
  }
  return { ok: true, value: out }
}
