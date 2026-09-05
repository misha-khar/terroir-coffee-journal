import worldMapData from '@/lib/data/world-map.json'

export interface WorldMapCountry {
  id: string // ISO 3166-1 numeric code, zero-padded to 3 digits
  name: string
  d: string // precomputed SVG path (Natural Earth projection, fit to the viewBox below)
}

export const WORLD_MAP_VIEWBOX = { width: worldMapData.width, height: worldMapData.height }
export const WORLD_MAP_COUNTRIES: WorldMapCountry[] = worldMapData.countries
