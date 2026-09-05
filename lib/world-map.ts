// Server-only: resolves free-text origin_country values to map country ids. Kept
// separate from lib/world-map-geometry.ts so the (much larger) world-countries dataset
// this depends on never ends up in the client bundle for components that only need to
// render already-resolved geometry.
import worldCountries from 'world-countries'
import { WORLD_MAP_COUNTRIES } from '@/lib/world-map-geometry'

const MAP_COUNTRY_IDS = new Set(WORLD_MAP_COUNTRIES.map(c => c.id))

// The app's own "specialty region" suggestions (lib/coffee-data.ts SPECIALTY_REGIONS)
// aren't sovereign countries, so they have no distinct polygon in the map data.
// Attribute them to the territory they belong to rather than dropping them silently.
const SPECIALTY_REGION_OVERRIDES: Record<string, string> = {
  'hawaii': '840', // United States
  'galápagos islands': '218', // Ecuador
  'saint helena': '826', // United Kingdom (overseas territory)
  'réunion': '250', // France (integral overseas department)
}

// Build a lookup from every name a user might plausibly type — common name, official
// name, and world-countries' own alternate spellings — to that country's ISO numeric
// code, so free-text origin values (not just exact picks from the datalist) still match.
const NAME_TO_CCN3 = new Map<string, string>()
for (const country of worldCountries) {
  if (!country.ccn3) continue
  const aliases = [country.name.common, country.name.official, ...(country.altSpellings || [])]
  for (const alias of aliases) {
    if (alias) NAME_TO_CCN3.set(alias.trim().toLowerCase(), country.ccn3)
  }
}
for (const [name, ccn3] of Object.entries(SPECIALTY_REGION_OVERRIDES)) {
  NAME_TO_CCN3.set(name, ccn3)
}

/**
 * Resolve a free-text origin string (as stored on coffee_entries.origin_country) to the
 * matching map country's id, or null if it can't be matched to a country with a distinct
 * polygon in the map data (an unrecognized name, or a too-small territory at this
 * resolution that isn't covered by SPECIALTY_REGION_OVERRIDES).
 */
export function resolveCountryId(originName: string): string | null {
  const ccn3 = NAME_TO_CCN3.get(originName.trim().toLowerCase())
  if (!ccn3) return null
  const padded = ccn3.padStart(3, '0')
  return MAP_COUNTRY_IDS.has(padded) ? padded : null
}
