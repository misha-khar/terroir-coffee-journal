'use client'

import { useState } from 'react'
import { WORLD_MAP_COUNTRIES, WORLD_MAP_VIEWBOX } from '@/lib/world-map-geometry'

interface Props {
  // Map country id -> number of logs from that country. Only countries present here
  // are filled in; everything else renders as the neutral base color.
  countryCounts: Record<string, number>
}

export default function WorldMap({ countryCounts }: Props) {
  const [selectedId, setSelectedId] = useState<string | null>(null)

  const loggedCount = Object.keys(countryCounts).length
  const selected = selectedId ? WORLD_MAP_COUNTRIES.find(c => c.id === selectedId) : null

  return (
    <div className="space-y-6">
      <svg
        viewBox={`0 0 ${WORLD_MAP_VIEWBOX.width} ${WORLD_MAP_VIEWBOX.height}`}
        className="w-full h-auto"
        role="img"
        aria-label="World map highlighting the countries you've logged coffee from"
      >
        {WORLD_MAP_COUNTRIES.map(country => {
          const isLogged = country.id in countryCounts
          const isSelected = country.id === selectedId
          return (
            <path
              key={country.id}
              d={country.d}
              onClick={() => setSelectedId(prev => (prev === country.id ? null : country.id))}
              className={`cursor-pointer transition-opacity duration-150 ${
                isLogged ? 'fill-primary hover:opacity-70' : 'fill-muted hover:fill-muted-foreground/20'
              }`}
              stroke={isSelected ? 'var(--foreground)' : 'var(--background)'}
              strokeWidth={isSelected ? 1.25 : 0.5}
            >
              <title>{country.name}{isLogged ? ` — ${countryCounts[country.id]} log${countryCounts[country.id] === 1 ? '' : 's'}` : ''}</title>
            </path>
          )
        })}
      </svg>

      <div className="flex items-center justify-between gap-4 px-2">
        <div className="min-w-0">
          {selected ? (
            <>
              <p className="text-lg font-black italic uppercase tracking-tight text-foreground truncate">{selected.name}</p>
              <p className="text-[9px] font-black uppercase tracking-widest text-muted-foreground/60">
                {selectedId && countryCounts[selectedId]
                  ? `${countryCounts[selectedId]} log${countryCounts[selectedId] === 1 ? '' : 's'}`
                  : 'No logs from here yet'}
              </p>
            </>
          ) : (
            <p className="text-[9px] font-black uppercase tracking-widest text-muted-foreground/40 italic">
              Tap a highlighted country to see details
            </p>
          )}
        </div>
        <span className="shrink-0 text-[9px] font-black uppercase tracking-widest text-muted-foreground/40 tabular-nums">
          {loggedCount} {loggedCount === 1 ? 'country' : 'countries'} explored
        </span>
      </div>
    </div>
  )
}
