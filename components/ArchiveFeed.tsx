'use client'

import { useState, useMemo, useCallback } from 'react'
import ArchiveFilters, { FilterCriteria } from './ArchiveFilters'
import CoffeeViewCard from './CoffeeViewCard'
import { coffeeKey, type SavedRecipe } from '@/lib/saved-recipes'
import LogEntryForm from './LogEntryForm'
import type { ExtractedCoffeeData } from '@/app/actions/image-extract'
import {
  Globe, MapPin, Heart, ChevronRight,
  AlignJustify, LayoutGrid, Maximize2, Filter as FilterIcon,
} from 'lucide-react'
import { fuzzyMatch } from '@/lib/utils'
import { favoriteLine, isFavorite } from '@/lib/favorites'
import Link from 'next/link'

// --- Interfaces ---
export interface CoffeeLog {
  id: string;
  coffee_name: string | null;
  roaster_name: string;
  origin_country: string;
  entry_type: string;
  cafe_name: string | null;
  brewing_type: string | null;
  logged_at: string;
  buy_again: string | null;
  rating: number | null;
  flavor_notes: string[];
  notes: string;
  share_code?: string; 
  metadata: {
    variety: string | null;
    elevation: string | null;
    process: string | null;
    caffeine: string;
  };
}

type DetailLevel = 'low' | 'medium' | 'high'

function getBrewLabel(brewingType: string | null): string | null {
  if (!brewingType) return null
  const t = brewingType.toLowerCase().replace(/[^a-z0-9+]/g, '')
  if (t === 'espresso+milk' || t === 'espressomilk' || t === 'espressowmilk') return 'Espresso+Milk'
  if (t === 'espresso') return 'Espresso'
  if (t === 'drip') return 'Drip'
  if (t === 'pourover' || t === 'pour' || t.includes('v60') || t.includes('chemex') || t.includes('kalita') || t.includes('origami') || t.includes('hario') || t.includes('gooseneck')) return 'Pourover'
  if (t === 'instant') return 'Instant'
  return null
}

// Updated Interface to include isPublic
/** A row as it comes from the database (some fields may be missing or null). */
type RawLog = Omit<CoffeeLog, 'flavor_notes' | 'notes' | 'metadata'> & {
  flavor_notes?: unknown
  notes?: string | null
  metadata?: { variety?: string | null; elevation?: string | null; process?: string | null; caffeine?: string | null } | null
}

interface ArchiveFeedProps {
  initialLogs: RawLog[]
  experienceLevel: string
  isPublic: boolean // <--- The Sovereignty Flag
  savedRecipes?: SavedRecipe[]
  showBrews?: boolean
}

export default function ArchiveFeed({ 
  initialLogs: rawLogs = [], 
  experienceLevel,
  isPublic, // Receive the prop here
  savedRecipes = [],
  showBrews = false,
}: ArchiveFeedProps) {
  const [viewingLog, setViewingLog] = useState<CoffeeLog | null>(null)
  const [editingLog, setEditingLog] = useState<CoffeeLog | null>(null)
  // Details read from a bag photo, merged into the entry being edited.
  const [mergeData, setMergeData] = useState<ExtractedCoffeeData | null>(null)
  const [relogLog, setRelogLog] = useState<CoffeeLog | null>(null)
  const [filters, setFilters] = useState<FilterCriteria | null>(null)
  // Bumped by "Clear filters" to remount ArchiveFilters with empty inputs.
  const [filterKey, setFilterKey] = useState(0)

  // 1. Data Sanitization and Memoization
  const initialLogs = useMemo<CoffeeLog[]>(() => {
    return rawLogs.map(log => ({
      ...log,
      flavor_notes: Array.isArray(log.flavor_notes) ? log.flavor_notes : [],
      notes: log.notes || '',
      metadata: {
        variety: log.metadata?.variety || null,
        elevation: log.metadata?.elevation || null,
        process: log.metadata?.process || null,
        caffeine: log.metadata?.caffeine || '4', 
      }
    }))
  }, [rawLogs])

  // 2. Default Density based on Proficiency
  const getDefaultDetail = (): DetailLevel => {
    if (experienceLevel === 'Barista') return 'high'
    if (experienceLevel === 'Home Pro') return 'medium'
    return 'low'
  }

  const [detailLevel, setDetailLevel] = useState<DetailLevel>(getDefaultDetail())

  // Hearts: the top 10% of this person's own scores (see lib/favorites).
  const favLine = useMemo(() => favoriteLine(initialLogs.map(l => l.rating)), [initialLogs])
  const favoriteIds = useMemo(() => new Set(initialLogs.filter(l => isFavorite(l.rating, favLine)).map(l => l.id)), [initialLogs, favLine])

  // 3. Filter Option Generation
  const filterOptions = useMemo(() => ({
    roasters: Array.from(new Set(initialLogs.map(l => l.roaster_name))).sort(),
    processes: Array.from(new Set(initialLogs.map(l => l.metadata?.process).filter(Boolean) as string[])).sort(),
    countries: Array.from(new Set(initialLogs.map(l => l.origin_country))).sort(),
  }), [initialLogs])

  // 4. Filtering Logic
  const filteredLogs = useMemo(() => {
    if (!filters) return initialLogs

    return initialLogs.filter(log => {
      const matchesSearch = !filters.searchTerm || 
        [log.coffee_name, log.roaster_name, log.origin_country, log.cafe_name, log.notes]
          .some(field => fuzzyMatch(filters.searchTerm, field || ''))

      const flavorTerms = filters.flavorSearch.split(',').map(t => t.trim()).filter(Boolean)
      const matchesFlavors = flavorTerms.length === 0 || 
        log.flavor_notes.some(note => flavorTerms.some(term => fuzzyMatch(term, note)))

      const matchesRoaster = filters.selectedRoasters.length === 0 || filters.selectedRoasters.includes(log.roaster_name)
      const matchesProcess = filters.selectedProcesses.length === 0 || filters.selectedProcesses.includes(log.metadata?.process || '')
      const matchesCountry = filters.selectedCountries.length === 0 || filters.selectedCountries.includes(log.origin_country)

      const matchesFavorite = !filters.favoritesOnly || favoriteIds.has(log.id)

      return matchesSearch && matchesFlavors && matchesRoaster && matchesProcess && matchesCountry && matchesFavorite
    })
  }, [initialLogs, filters, favoriteIds])

  const handleFilterChange = useCallback((newCriteria: FilterCriteria) => {
    setFilters(newCriteria)
  }, [])

  return (
    <div className="space-y-10 transition-colors duration-300">
      <header className="flex flex-col md:flex-row md:items-end justify-between gap-8 mb-16">
        <div className="space-y-2">
          <p className="text-[11px] font-black uppercase tracking-[0.4em] text-muted-foreground italic">Journal Entries</p>
          <h1 className="text-5xl md:text-7xl font-black italic uppercase tracking-tighter leading-none text-foreground">
            The<br />Shelf
          </h1>
        </div>

        <div className="flex flex-col gap-3">
          <p className="text-[11px] font-black uppercase tracking-widest text-muted-foreground ml-1 italic">View Density</p>
          <div className="flex items-center gap-1 p-1 bg-muted rounded-2xl w-fit border border-border">
            {(['low', 'medium', 'high'] as DetailLevel[]).map((level) => (
              <button
                key={level}
                onClick={() => setDetailLevel(level)}
                className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-[11px] font-black uppercase tracking-widest transition ${detailLevel === level ? 'bg-primary text-primary-foreground shadow-lg' : 'text-muted-foreground hover:text-foreground'}`}
              >
                {level === 'low' && <AlignJustify size={14} />}
                {level === 'medium' && <LayoutGrid size={14} />}
                {level === 'high' && <Maximize2 size={14} />}
                {level}
              </button>
            ))}
          </div>
        </div>
      </header>

      <ArchiveFilters 
        key={filterKey}
        options={filterOptions} 
        onFilterChange={handleFilterChange} 
        activeMatchCount={filteredLogs.length}
        favoriteCount={favoriteIds.size}
      />

      {/* Zero State Guard */}
      {filteredLogs.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 border border-dashed border-border rounded-[2.5rem] bg-muted/5 animate-in fade-in duration-500">
          {initialLogs.length === 0 ? (
            <div className="text-center space-y-4 px-6" data-testid="archive-empty">
              <p className="text-sm font-black uppercase tracking-[0.2em] text-foreground">No coffees yet</p>
              <p className="text-sm text-muted-foreground">Your journal fills up as you log what you drink.</p>
              <Link href="/dashboard?log=1" className="inline-block rounded-full bg-primary px-6 py-3 text-[11px] font-black uppercase tracking-widest text-primary-foreground">
                Log your first coffee
              </Link>
            </div>
          ) : (
            <div className="text-center space-y-4 px-6" data-testid="archive-no-match">
              <p className="text-sm font-black uppercase tracking-[0.2em] text-foreground">No coffees match these filters</p>
              <button type="button" onClick={() => { setFilters(null); setFilterKey(k => k + 1) }}
                className="rounded-full border border-border px-6 py-3 text-[11px] font-black uppercase tracking-widest text-foreground hover:bg-muted">
                Clear filters
              </button>
            </div>
          )}
        </div>
      ) : (
        <div className={`grid gap-4 ${detailLevel === 'high' ? 'grid-cols-1 md:grid-cols-2' : 'grid-cols-1'}`}>
          {filteredLogs.map((log) => (
            <div
              key={log.id}
              onClick={() => setViewingLog(log)}
              className={`group flex flex-col bg-card border border-border rounded-[2.5rem] hover:shadow-xl hover:border-primary/20 active:scale-[0.99] transition duration-500 cursor-pointer overflow-hidden ${detailLevel === 'low' ? 'p-6 py-4' : 'p-8 md:p-10'}`}
            >
              <div className="flex items-start justify-between w-full">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-3 mb-1">
                    <h3 className={`${detailLevel === 'low' ? 'text-lg' : 'text-2xl md:text-3xl'} font-black italic uppercase tracking-tighter text-foreground leading-[0.9] break-words`}>
                      {log.coffee_name || log.roaster_name}
                    </h3>
                    {favoriteIds.has(log.id) && (
                      <span role="img" aria-label="Favourite" title="One of your top-rated coffees" data-testid="favorite-heart" className="shrink-0">
                        <Heart size={detailLevel === 'low' ? 12 : 14} className="fill-red-500 text-red-500" />
                      </span>
                    )}
                  </div>
                  
                  {detailLevel !== 'low' && (
                     <p className="text-[11px] font-black uppercase tracking-[0.2em] text-muted-foreground mb-3 italic">
                       By {log.roaster_name}
                     </p>
                  )}

                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] font-bold text-muted-foreground uppercase tracking-widest italic">
                    <span className="flex items-center gap-1"><Globe size={10} /> {log.origin_country}</span>
                    {log.cafe_name && <span className="flex items-center gap-1 text-orange-500/80"><MapPin size={10} /> {log.cafe_name}</span>}
                    {(() => {
                      const label = getBrewLabel(log.brewing_type)
                      if (!label) return null
                      return <span>{label}</span>
                    })()}
                    {detailLevel === 'high' && log.metadata?.process && (
                       <span className="flex items-center gap-1"><FilterIcon size={10} /> {log.metadata.process}</span>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-6 shrink-0 ml-4">
                  {log.rating == null ? (
                    <span className="text-[11px] font-black uppercase tracking-widest text-muted-foreground bg-muted border border-border rounded-full px-3 py-1" data-testid="not-tasted">
                      Not tasted yet
                    </span>
                  ) : (
                  <div className="flex items-baseline gap-1">
                    <span className={`${detailLevel === 'low' ? 'text-2xl' : 'text-4xl'} font-black italic tracking-tighter text-foreground`}>
                      {Math.floor(log.rating)}
                    </span>
                    <span className={`${detailLevel === 'low' ? 'text-sm' : 'text-lg'} font-bold text-muted-foreground`}>
                      {log.rating % 1 === 0 ? '.0' : '.5'}
                    </span>
                  </div>
                  )}
                  {detailLevel !== 'low' && (
                    <div className="h-10 w-10 rounded-full bg-muted flex items-center justify-center text-muted-foreground group-hover:bg-primary group-hover:text-primary-foreground transition shadow-sm">
                      <ChevronRight size={18} />
                    </div>
                  )}
                </div>
              </div>

              {detailLevel === 'high' && log.flavor_notes.length > 0 && (
                <div className="mt-6 pt-6 border-t border-border">
                  <div className="flex flex-wrap gap-2">
                    {log.flavor_notes.slice(0, 4).map((note, i) => (
                      <span key={i} className="px-2 py-1 bg-muted rounded-lg text-[11px] font-black uppercase tracking-widest text-muted-foreground">
                        {note}
                      </span>
                    ))}
                    {log.flavor_notes.length > 4 && <span className="text-[11px] font-bold text-muted-foreground self-center">+{log.flavor_notes.length - 4} MORE</span>}
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* --- Modals --- */}
      {viewingLog && (
        <CoffeeViewCard
          key={`view-${viewingLog.id}`}
          log={viewingLog}
          isFavorite={favoriteIds.has(viewingLog.id)}
          experienceLevel={experienceLevel}
          isPublic={isPublic}
          savedRecipes={savedRecipes.filter(s => coffeeKey(s.roaster, s.coffeeName) === coffeeKey(viewingLog.roaster_name, viewingLog.coffee_name))}
          showBrews={showBrews}
          onClose={() => setViewingLog(null)}
          onEdit={() => { setViewingLog(null); setMergeData(null); setEditingLog(viewingLog) }}
          onScanned={data => { setViewingLog(null); setMergeData(data); setEditingLog(viewingLog) }}
          onRelog={() => { setViewingLog(null); setRelogLog(viewingLog) }}
        />
      )}
      
      {editingLog && (
        <div className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-background/40 backdrop-blur-md panel animate-in fade-in duration-300">
          <LogEntryForm
            key={`edit-${editingLog.id}-${mergeData ? 'merge' : 'plain'}`}
            initialData={editingLog}
            mergeData={mergeData}
            experienceLevel={experienceLevel}
            onClose={() => { setEditingLog(null); setMergeData(null) }}
          />
        </div>
      )}

      {relogLog && (
        <div className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-background/40 backdrop-blur-md panel animate-in fade-in duration-300">
          <LogEntryForm
            key={`relog-${relogLog.id}`}
            prefillData={relogLog}
            experienceLevel={experienceLevel}
            onClose={() => setRelogLog(null)}
          />
        </div>
      )}
    </div>
  )
}