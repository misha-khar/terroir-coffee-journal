'use client'

import { useState } from 'react'
import Link from 'next/link'
import type { SavedRecipe } from '@/lib/saved-recipes'
import ImageCapture from '@/components/ImageCapture'
import BrewLog from '@/components/BrewLog'
import type { ExtractedCoffeeData } from '@/app/actions/image-extract'
import { isBlank } from '@/lib/entry-merge'
import type { CoffeeLog } from './LogEntryForm'
import {
  X, PencilLine, Globe, MapPin, Heart, Calendar,
  Tag, MessageSquare, Beaker, Copy, Check, RotateCcw, Share, Star, ShoppingBag
} from 'lucide-react'
import { formatDay } from '@/lib/dates'

const CAFFEINE_LABELS = ['Decaf', '25% Caf', 'Half Caf', '75% Caf', 'Full Caf']

/** A journal entry; older entries may still carry an elevation. */
export type ViewLog = CoffeeLog & { metadata: CoffeeLog['metadata'] & { elevation?: string | null } }

interface CoffeeViewCardProps {
  log: ViewLog;
  experienceLevel: string;
  isPublic: boolean;
  /** In the top 10% of this person's scores (see lib/favorites). */
  isFavorite?: boolean;
  savedRecipes?: SavedRecipe[];
  /** Show this coffee's brew history (beta). */
  showBrews?: boolean;
  onClose: () => void;
  onEdit: () => void;
  onRelog: () => void;
  /** A bag photo was read: merge its details into this entry. */
  onScanned?: (data: ExtractedCoffeeData) => void;
}

export default function CoffeeViewCard({
  log,
  experienceLevel,
  isPublic,
  isFavorite = false,
  savedRecipes = [],
  showBrews = false,
  onClose,
  onEdit,
  onRelog,
  onScanned,
}: CoffeeViewCardProps) {
  const isExpert = ['Home Pro', 'Barista', 'Advanced'].includes(experienceLevel)
  const [copied, setCopied] = useState(false)

  // Phones open their share menu, which includes Copy. Computers copy the link.
  const canShare = typeof navigator !== 'undefined' && !!navigator.share && window.matchMedia('(pointer: coarse)').matches

  const handleShare = async () => {
  if (!log.share_code) return
  
  // Construct the deep link
  const baseUrl = window.location.origin
  const shareUrl = `${baseUrl}/join/${log.share_code}`

  if (canShare) {
    try {
      await navigator.share({ title: [log.coffee_name, log.roaster_name].filter(Boolean).join(' by '), url: shareUrl })
      return
    } catch (e) {
      if (e instanceof Error && e.name === 'AbortError') return // closed the menu
    }
  }

  try {
    await navigator.clipboard.writeText(shareUrl) // Copies the full URL
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  } catch {
    console.error('Journal Link Error')
  }
}

  return (
    <div className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-background/80 backdrop-blur-md panel animate-in fade-in duration-300">
      <div className="relative w-full max-w-xl rounded-[2.5rem] md:rounded-[3.5rem] bg-card shadow-2xl border border-border h-[85svh] flex flex-col font-sans overflow-hidden">
        
        {/* High-Visibility Header */}
        <header className="flex justify-between items-center p-8 border-b border-border/50 bg-card shrink-0">
          <div className="flex items-center gap-5">
            <div className="hidden sm:flex h-10 w-10 bg-primary rounded-xl items-center justify-center text-primary-foreground italic font-black text-xs shadow-lg">
              TR
            </div>
            
            {/* ENHANCED SHARE CODE UI */}
            {isPublic && log.share_code && (
              <div className="relative">
                <button 
                  onClick={handleShare}
                  aria-label={canShare ? `Share this coffee, code ${log.share_code}` : undefined}
                  className={`flex flex-col items-start px-6 py-2.5 rounded-2xl border transition duration-300 ${
                    copied 
                    ? 'bg-primary border-primary text-primary-foreground scale-105 shadow-xl' 
                    : 'bg-muted/50 border-border text-foreground hover:border-primary/50 hover:bg-muted/80'
                  }`}
                >
                  <span className={`text-[11px] font-black uppercase tracking-[0.4em] mb-1 italic ${copied ? 'text-foreground' : 'text-muted-foreground'}`}>
                    {copied ? 'Copied to Clipboard' : 'Vault Identity Code'}
                  </span>
                  <div className="flex items-center gap-4">
                    <span className="text-xl font-mono font-black tracking-[0.25em]">
                      {log.share_code}
                    </span>
                    {copied ? (
                      <Check size={14} strokeWidth={4} />
                    ) : (
                      canShare ? <Share size={16} /> : <Copy size={14} className="opacity-20 group-hover:opacity-100 transition-opacity" />
                    )}
                  </div>
                </button>
              </div>
            )}
          </div>

          <button 
            onClick={onClose} 
            aria-label="Close"
            title="Close"
            className="h-12 w-12 shrink-0 flex items-center justify-center rounded-full bg-muted text-muted-foreground hover:text-foreground hover:bg-muted/80 transition"
          >
            <X size={24} />
          </button>
        </header>

        {/* Content Scroll Area */}
        <div className="flex-1 overflow-y-auto overscroll-contain no-scrollbar p-8 space-y-12">
          {/* Main Identity */}
          <section className="space-y-4">
            <div className="flex justify-between items-start gap-4">
              <h2 className="text-4xl md:text-5xl font-black italic uppercase tracking-tighter leading-none text-foreground break-words">
                {log.coffee_name || log.roaster_name}
              </h2>
              {isFavorite && (
                <div role="img" aria-label="Favourite: one of your top-rated coffees" title="One of your top-rated coffees" data-testid="favorite-heart" className="h-12 w-12 bg-red-500/10 rounded-2xl flex items-center justify-center shrink-0 mt-1">
                  <Heart size={24} className="fill-red-500 text-red-500" />
                </div>
              )}
            </div>
            <p className="text-sm font-black uppercase tracking-[0.2em] text-muted-foreground italic">
              Processed by {log.roaster_name}
            </p>
            {log.buy_again === 'Yes' && (
              <p className="inline-flex items-center gap-1.5 rounded-full border border-border bg-muted px-3 py-1 text-[11px] font-black uppercase tracking-widest text-foreground" data-testid="buy-again-tag">
                <ShoppingBag size={12} /> Would buy again
              </p>
            )}
          </section>

          {/* Merge in details from a bag photo */}
          {onScanned && (() => {
            const missing = [
              isBlank(log.coffee_name) && 'name', isBlank(log.roaster_name) && 'roaster', isBlank(log.origin_country) && 'origin',
              !log.metadata?.variety && 'variety', !log.metadata?.process && 'process', log.flavor_notes.length === 0 && 'flavour notes',
            ].filter(Boolean) as string[]
            return (
              <section className="flex items-center justify-between gap-4 rounded-[2rem] border border-dashed border-border bg-muted/20 px-6 py-4" data-testid="merge-photo">
                <div className="min-w-0">
                  <p className="text-[11px] font-black uppercase tracking-widest text-foreground">Add details from a photo</p>
                  <p className="text-[11px] text-muted-foreground">
                    {missing.length > 0 ? `Missing: ${missing.join(', ')}. ` : ''}Snap or upload the bag; you review before saving.
                  </p>
                </div>
                <div className="shrink-0"><ImageCapture onExtracted={onScanned} /></div>
              </section>
            )
          })()}

          {/* Core Specs */}
          <section className="grid grid-cols-2 gap-8">
            <div className="space-y-1">
              <span className="text-[11px] font-black uppercase tracking-widest text-muted-foreground flex items-center gap-2 italic">
                <Globe size={10} /> Origin Country
              </span>
              <p className="text-sm font-bold text-foreground uppercase italic">{log.origin_country}</p>
            </div>
            <div className="space-y-1">
              <span className="text-[11px] font-black uppercase tracking-widest text-muted-foreground flex items-center gap-2 italic">
                <Calendar size={10} /> Log Date
              </span>
              <p className="text-sm font-bold text-foreground uppercase italic">
                {formatDay(log.logged_at, { month: 'short', day: 'numeric', year: 'numeric' })}
              </p>
            </div>
            {log.cafe_name && (
              <div className="space-y-1">
                <span className="text-[11px] font-black uppercase tracking-widest text-muted-foreground flex items-center gap-2 italic">
                  <MapPin size={10} /> Cafe Location
                </span>
                <p className="text-sm font-bold text-foreground uppercase italic">{log.cafe_name}</p>
              </div>
            )}
          </section>

          {/* Flavor Notes */}
          {log.flavor_notes.length > 0 && (
            <section className="space-y-4">
              <span className="text-[11px] font-black uppercase tracking-widest text-muted-foreground flex items-center gap-2 italic">
                <Tag size={12} /> Sensory Profile
              </span>
              <div className="flex flex-wrap gap-2">
                {log.flavor_notes.map((note: string) => (
                  <span key={note} className="px-5 py-2.5 bg-primary text-primary-foreground rounded-xl text-[11px] font-black uppercase tracking-widest shadow-md">
                    {note}
                  </span>
                ))}
              </div>
            </section>
          )}

          {/* Expert Technical Details */}
          {isExpert && (log.metadata?.process || log.metadata?.variety || log.metadata?.elevation || log.metadata?.caffeine) && (
            <section className="p-6 bg-muted/30 rounded-[2.5rem] border border-border space-y-6">
               <span className="text-[11px] font-black uppercase tracking-widest text-muted-foreground flex items-center gap-2 italic">
                <Beaker size={12} /> Technical Context
               </span>
               <div className="grid grid-cols-2 gap-x-6 gap-y-8">
                 {log.metadata?.process && (
                   <div className="space-y-1">
                     <span className="text-[11px] font-black text-muted-foreground uppercase tracking-widest">Method</span>
                     <p className="text-[11px] font-bold text-foreground uppercase">{log.metadata.process}</p>
                   </div>
                 )}
                 {log.metadata?.variety && (
                   <div className="space-y-1">
                     <span className="text-[11px] font-black text-muted-foreground uppercase tracking-widest">Variety</span>
                     <p className="text-[11px] font-bold text-foreground uppercase">{log.metadata.variety}</p>
                   </div>
                 )}
                 {log.metadata?.elevation && (
                   <div className="space-y-1">
                     <span className="text-[11px] font-black text-muted-foreground uppercase tracking-widest">Altitude</span>
                     <p className="text-[11px] font-bold text-foreground uppercase">{log.metadata.elevation} MASL</p>
                   </div>
                 )}
                 {log.metadata?.caffeine && (
                   <div className="space-y-1">
                     <span className="text-[11px] font-black text-muted-foreground uppercase tracking-widest">Potency</span>
                     <p className="text-[11px] font-bold text-foreground uppercase">{CAFFEINE_LABELS[parseInt(log.metadata.caffeine)]}</p>
                   </div>
                 )}
               </div>
            </section>
          )}

          {showBrews && <BrewLog entryId={log.id} />}

          {/* Saved Brew Buddy recipes for this coffee */}
          {savedRecipes.length > 0 && (
            <section className="space-y-3" data-testid="entry-saved-recipes">
              <span className="text-[11px] font-black uppercase tracking-widest text-muted-foreground flex items-center gap-2 italic">
                <Star size={12} /> Saved recipes
              </span>
              <ul className="space-y-2">
                {savedRecipes.map(s => (
                  <li key={s.id}>
                    <Link href={`/brew?saved=${s.id}`} className="block rounded-2xl border border-border bg-muted/30 px-4 py-3 hover:border-primary/40">
                      <span className="block text-xs font-black uppercase tracking-tight text-foreground">{s.recipe.method} · {s.recipe.dose_g} g : {s.recipe.water_g} g{s.recipe.water_temp_c !== null ? ` · ${s.recipe.water_temp_c}°C` : ''}</span>
                      {s.note && <span className="block text-[11px] text-muted-foreground">“{s.note}”</span>}
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {/* Notes Section */}
          {log.notes && (
            <section className="space-y-4">
              <span className="text-[11px] font-black uppercase tracking-widest text-muted-foreground flex items-center gap-2 italic">
                <MessageSquare size={12} /> Sensory Journal
              </span>
              <p className="text-base font-medium text-muted-foreground leading-relaxed italic border-l-4 border-primary/20 pl-5 py-1 hang-quote">
                &ldquo;{log.notes}&rdquo;
              </p>
            </section>
          )}
        </div>

        {/* Persistent Score Footer */}
        <section className="bg-primary p-8 md:p-12 text-primary-foreground shrink-0 flex items-center justify-between">
          <div className="flex flex-col">
            <span className="text-[11px] font-black uppercase tracking-[0.3em] italic">Your score</span>
            {log.rating == null ? (
              <div className="space-y-1 pt-1">
                <span className="block text-2xl font-black italic uppercase tracking-tighter text-primary-foreground leading-none">Not tasted yet</span>
                <span className="block text-[11px]">Edit this entry to add your score.</span>
              </div>
            ) : (
            <div className="flex items-baseline gap-1">
              <span className="text-7xl font-black italic tracking-tighter text-primary-foreground leading-none">
                {log.rating}
              </span>
              <span className="text-2xl font-bold opacity-80">
                {log.rating % 1 === 0 ? '.0' : ''}
              </span>
            </div>
            )}
          </div>
          <div className="flex gap-3">
            <button
              onClick={onRelog}
              className="h-24 w-20 min-[360px]:w-24 rounded-[2.5rem] bg-primary-foreground/10 text-primary-foreground flex flex-col items-center justify-center gap-1 active:scale-95 transition hover:bg-primary-foreground/20 group"
            >
              <RotateCcw size={24} className="group-hover:rotate-[-45deg] transition-transform" />
              <span className="text-[11px] font-black uppercase tracking-widest">Log Again</span>
            </button>
            <button
              onClick={onEdit}
              className="h-24 w-20 min-[360px]:w-24 rounded-[2.5rem] bg-primary-foreground text-primary flex flex-col items-center justify-center gap-1 shadow-2xl active:scale-95 transition hover:bg-white group"
            >
              <PencilLine size={24} className="group-hover:rotate-12 transition-transform" />
              <span className="text-[11px] font-black uppercase tracking-widest">Modify</span>
            </button>
          </div>
        </section>
        
        <div className="h-8 bg-primary shrink-0" />
      </div>
    </div>
  )
}