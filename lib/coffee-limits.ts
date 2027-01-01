// The most a journal entry can hold. Keep in step with the coffee_entries size
// checks in supabase/migrations/20261230190000_require_approval_and_usage_limits.sql.

export const NOTES_MAX = 10_000

const TEXT_LIMITS = [
  ['coffee_name', 'coffee name', 200],
  ['roaster_name', 'roaster name', 200],
  ['cafe_name', 'café name', 200],
  ['origin_country', 'list of origins', 1_000],
  ['notes', 'notes', NOTES_MAX],
  ['canonical_slug', 'coffee details', 5_000],
] as const

const JSON_LIMITS = [
  ['flavor_notes', 'list of tasting notes'],
  ['metadata', 'list of processes and varieties'],
] as const
// Below the database's 20,000, which counts a few more spaces.
const JSON_MAX_BYTES = 15_000

/** A message naming the first field that is too long, or null if all fit. */
export function coffeeTooLong(entry: Record<string, unknown>): string | null {
  for (const [field, label, max] of TEXT_LIMITS) {
    const v = entry[field]
    if (typeof v === 'string' && v.length > max) {
      return field === 'canonical_slug'
        ? 'There are too many coffee details to save. Shorten a few and try again.'
        : `Your ${label} can be up to ${max.toLocaleString('en-US')} characters. Shorten it and save again.`
    }
  }
  for (const [field, label] of JSON_LIMITS) {
    if (new TextEncoder().encode(JSON.stringify(entry[field] ?? null)).length > JSON_MAX_BYTES) {
      return `Your ${label} is too long. Remove a few and save again.`
    }
  }
  return null
}

/**
 * What to tell someone who has reached a storage limit, or null for any other
 * error. The limits are in supabase/migrations/20270101160000_open_signups.sql.
 */
export function storageLimitMessage(error: { message?: string } | null | undefined): string | null {
  const m = error?.message ?? ''
  if (m.includes('storage_limit_day')) return "You've added a lot of coffees today, which is the daily limit. Your entry wasn't saved. Try again tomorrow."
  if (m.includes('storage_limit_total') || m.includes('storage_limit_size')) return 'Your journal is full. Delete some old entries, then save again.'
  return null
}
