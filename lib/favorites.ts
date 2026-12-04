// Personal favourites: a coffee gets a heart when its score is in the top 10%
// of that person's own scores, so the bar adjusts to how each person rates.
// Pure functions only, so the journal and tests share the exact same rule.

/** Scores at or above this share of the person's scores are favourites. */
export const FAVORITE_PERCENTILE = 0.9
/** Below this many rated coffees there isn't enough to judge "top 10%". */
export const FAVORITE_MIN_RATED = 8
/** Until then, a coffee is a favourite when it scored at least this. */
export const FAVORITE_FALLBACK = 9

function toScore(v: unknown): number | null {
  if (v === null || v === undefined || v === '') return null
  const n = typeof v === 'number' ? v : Number(v)
  return Number.isFinite(n) && n >= 0 && n <= 10 ? n : null
}

/**
 * The score a coffee needs to reach to be a favourite: the 90th percentile of
 * the person's scores (interpolated, as Postgres percentile_cont does), or
 * the fixed fallback while they have fewer than FAVORITE_MIN_RATED scores.
 * Unrated ("haven't tasted yet") entries are ignored.
 */
export function favoriteLine(ratings: readonly unknown[]): number {
  const scores = ratings.map(toScore).filter((n): n is number => n !== null).sort((a, b) => a - b)
  if (scores.length < FAVORITE_MIN_RATED) return FAVORITE_FALLBACK
  const pos = (scores.length - 1) * FAVORITE_PERCENTILE
  const lo = Math.floor(pos), hi = Math.ceil(pos)
  return scores[lo] + (scores[hi] - scores[lo]) * (pos - lo)
}

/** True when this score reaches the person's favourite line. Ties count. */
export function isFavorite(rating: unknown, line: number): boolean {
  const score = toScore(rating)
  // Small tolerance so an interpolated line like 8.000000001 still counts an 8.
  return score !== null && score >= line - 1e-9
}
