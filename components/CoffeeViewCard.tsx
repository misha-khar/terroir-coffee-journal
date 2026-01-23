'use client'

import { CoffeeLog } from '@/app/(journal)/dashboard/page'
import { X, PencilLine, Globe, MapPin, Heart, Calendar, Tag, MessageSquare, Beaker, Mountain, Zap, ChevronRight } from 'lucide-react'

const CAFFEINE_LABELS = ['Decaf', '25% Caf', 'Half Caf', '75% Caf', 'Full Caf']

export default function CoffeeViewCard({ log, experienceLevel, onClose, onEdit }: any) {
  const isExpert = ['Home Pro', 'Barista', 'Advanced'].includes(experienceLevel)

  return (
    <div className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-background/80 backdrop-blur-md p-4 animate-in fade-in duration-300">
      <div className="relative w-full max-w-xl rounded-[2.5rem] md:rounded-[3.5rem] bg-card shadow-2xl border border-border h-[85dvh] flex flex-col font-sans overflow-hidden">
        
        <header className="flex justify-between items-center p-8 border-b border-border/50 bg-card shrink-0">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 bg-primary rounded-xl flex items-center justify-center text-primary-foreground italic font-black text-xs">TR</div>
            <span className="text-[10px] font-black uppercase tracking-[0.3em] text-muted-foreground/40 italic">Discovery Record</span>
          </div>
          <button 
            onClick={onClose} 
            className="h-12 w-12 flex items-center justify-center rounded-full bg-muted text-muted-foreground/40 hover:text-foreground transition-colors"
          >
            <X size={24} />
          </button>
        </header>

        <div className="flex-1 overflow-y-auto no-scrollbar p-8 space-y-12">
          <section className="space-y-4">
            <div className="flex justify-between items-start gap-4">
              <h2 className="text-4xl md:text-5xl font-black italic uppercase tracking-tighter leading-none text-foreground break-words">
                {log.coffee_name || log.roaster_name}
              </h2>
              {log.buy_again === 'Yes' && <Heart size={24} className="fill-primary text-primary shrink-0 mt-2" />}
            </div>
            {log.coffee_name && (
              <p className="text-sm font-black uppercase tracking-[0.2em] text-muted-foreground/60 italic">
                By {log.roaster_name}
              </p>
            )}
          </section>

          <section className="grid grid-cols-2 gap-8">
            <div className="space-y-1">
              <span className="text-[9px] font-black uppercase tracking-widest text-muted-foreground/40 flex items-center gap-2">
                <Globe size={10} /> Origin
              </span>
              <p className="text-sm font-bold text-foreground uppercase italic">{log.origin_country}</p>
            </div>
            <div className="space-y-1">
              <span className="text-[9px] font-black uppercase tracking-widest text-muted-foreground/40 flex items-center gap-2">
                <Calendar size={10} /> Date
              </span>
              <p className="text-sm font-bold text-foreground uppercase italic">
                {new Date(log.logged_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
              </p>
            </div>
            {log.cafe_name && (
              <div className="space-y-1">
                <span className="text-[9px] font-black uppercase tracking-widest text-muted-foreground/40 flex items-center gap-2">
                  <MapPin size={10} /> Cafe
                </span>
                <p className="text-sm font-bold text-foreground uppercase italic">{log.cafe_name}</p>
              </div>
            )}
          </section>

          {log.flavor_notes.length > 0 && (
            <section className="space-y-4">
              <span className="text-[9px] font-black uppercase tracking-widest text-muted-foreground/40 flex items-center gap-2 italic">
                <Tag size={12} /> Sensory Palette
              </span>
              <div className="flex flex-wrap gap-2">
                {log.flavor_notes.map((note: string) => (
                  <span key={note} className="px-4 py-2 bg-primary text-primary-foreground rounded-xl text-[10px] font-black uppercase tracking-widest">
                    {note}
                  </span>
                ))}
              </div>
            </section>
          )}

          {isExpert && (log.metadata?.process || log.metadata?.variety || log.metadata?.elevation || log.metadata?.caffeine) && (
            <section className="p-8 bg-muted/30 rounded-[2.5rem] border border-border space-y-6">
               <span className="text-[9px] font-black uppercase tracking-widest text-muted-foreground/40 flex items-center gap-2 italic">
                <Beaker size={12} /> Technical Context
               </span>
               <div className="grid grid-cols-2 gap-6">
                 {log.metadata.process && (
                   <div className="space-y-1">
                     <span className="text-[8px] font-black text-muted-foreground/60 uppercase tracking-widest">Process</span>
                     <p className="text-[10px] font-bold text-foreground uppercase">{log.metadata.process}</p>
                   </div>
                 )}
                 {log.metadata.variety && (
                   <div className="space-y-1">
                     <span className="text-[8px] font-black text-muted-foreground/60 uppercase tracking-widest">Variety</span>
                     <p className="text-[10px] font-bold text-foreground uppercase">{log.metadata.variety}</p>
                   </div>
                 )}
                 {log.metadata.elevation && (
                   <div className="space-y-1">
                     <span className="text-[8px] font-black text-muted-foreground/60 uppercase tracking-widest">Elevation</span>
                     <p className="text-[10px] font-bold text-foreground uppercase">{log.metadata.elevation} MASL</p>
                   </div>
                 )}
                 {log.metadata.caffeine && (
                   <div className="space-y-1">
                     <span className="text-[8px] font-black text-muted-foreground/60 uppercase tracking-widest">Caffeine</span>
                     <p className="text-[10px] font-bold text-foreground uppercase">{CAFFEINE_LABELS[parseInt(log.metadata.caffeine)]}</p>
                   </div>
                 )}
               </div>
            </section>
          )}

          {log.notes && (
            <section className="space-y-4">
              <span className="text-[9px] font-black uppercase tracking-widest text-muted-foreground/40 flex items-center gap-2 italic">
                <MessageSquare size={12} /> Journal Entry
              </span>
              <p className="text-base font-medium text-muted-foreground leading-relaxed italic border-l-2 border-border pl-4">
                {log.notes}
              </p>
            </section>
          )}
        </div>

        {/* Footer: Adapts to dynamic primary theme color */}
        <section className="bg-primary p-8 md:p-12 text-primary-foreground shrink-0 flex items-center justify-between">
          <div className="flex flex-col">
            <span className="text-[9px] font-black uppercase tracking-[0.3em] opacity-40 italic">Palate Score</span>
            <div className="flex items-baseline gap-1">
              <span className="text-6xl font-black italic tracking-tighter text-primary-foreground">
                {log.rating}
              </span>
              <span className="text-xl font-bold opacity-30">
                {log.rating % 1 === 0 ? '.0' : ''}
              </span>
            </div>
          </div>
          <button 
            onClick={onEdit} 
            className="h-20 w-20 rounded-[2rem] bg-primary-foreground text-primary flex flex-col items-center justify-center gap-1 shadow-xl active:scale-95 transition-all hover:opacity-90"
          >
            <PencilLine size={24} />
            <span className="text-[8px] font-black uppercase tracking-widest">Edit</span>
          </button>
        </section>
        <div className="h-6 bg-primary shrink-0" />
      </div>
    </div>
  )
}