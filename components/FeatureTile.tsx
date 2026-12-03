'use client'

import Link from 'next/link'
import { ArrowRight, BarChart3, Sparkles, Scale, ScanSearch, Coffee, FlaskConical, ShieldCheck, Lock, Pin, PinOff, LayoutGrid, Settings } from 'lucide-react'
import type { FeatureIcon, TileData } from '@/lib/features'

const ICONS: Record<FeatureIcon, typeof Coffee> = {
  archive: ArrowRight, stats: BarChart3, sparkles: Sparkles, scale: Scale, scan: ScanSearch,
  coffee: Coffee, flask: FlaskConical, shield: ShieldCheck,
}

const BASE = 'group relative w-full aspect-[16/6] md:aspect-[16/4] overflow-hidden rounded-[2.5rem] p-8 transition-all hover:scale-[1.01] active:scale-[0.99] flex flex-col justify-center items-start text-left'
const TONE = {
  primary: 'bg-primary text-primary-foreground shadow-2xl',
  card: 'bg-card border border-border text-foreground shadow-sm hover:shadow-xl hover:border-primary/20',
}

/** One home-screen style tile. Optional pin button (used on "View more"). */
export function FeatureTile({ tile, pin }: {
  tile: TileData
  pin?: { pinned: boolean; disabled?: boolean; onToggle: () => void; busy?: boolean }
}) {
  const Icon = tile.locked ? Lock : ICONS[tile.icon]
  const primary = tile.tone === 'primary'
  return (
    <div className="relative" data-testid={`tile-${tile.id}`}>
      <Link href={tile.href} className={`${BASE} ${TONE[tile.tone]}`}>
        <Icon className={`absolute top-1/2 -translate-y-1/2 right-12 transition-colors ${primary ? 'text-primary-foreground/20 group-hover:text-primary-foreground' : 'text-muted-foreground/20 group-hover:text-foreground'}`} size={40} strokeWidth={3} />
        <div className="relative z-10 space-y-1 pr-16">
          <div className="flex items-center gap-3 flex-wrap">
            <h2 className="text-3xl md:text-4xl font-black italic uppercase tracking-tighter leading-none">{tile.label}</h2>
            {tile.badge && (
              <span className={`text-[8px] font-black px-2 py-0.5 rounded-full uppercase tracking-widest border flex items-center gap-1 ${primary ? 'bg-white/10 text-primary-foreground border-white/10' : 'bg-muted text-muted-foreground border-border'}`}>
                {tile.locked && <Lock size={8} />}{tile.badge}
              </span>
            )}
          </div>
          {tile.subtitle && (
            <p className={`text-[10px] font-black uppercase tracking-[0.2em] italic ${primary ? 'text-primary-foreground/50' : 'text-muted-foreground/50'}`}>{tile.subtitle}</p>
          )}
        </div>
      </Link>
      {pin && (
        <button
          type="button"
          onClick={pin.onToggle}
          disabled={pin.disabled || pin.busy}
          aria-pressed={pin.pinned}
          aria-label={`${pin.pinned ? 'Unpin' : 'Pin'} ${tile.label} ${pin.pinned ? 'from' : 'to'} home`}
          className={`absolute top-4 right-4 z-20 h-9 w-9 rounded-full flex items-center justify-center border transition-colors disabled:opacity-30 ${primary ? 'bg-white/10 border-white/10 text-primary-foreground' : 'bg-card border-border text-muted-foreground hover:text-foreground'}`}
        >
          {pin.pinned ? <PinOff size={14} /> : <Pin size={14} />}
        </button>
      )}
    </div>
  )
}

/** The "View more" tile at the bottom of the pins. */
export function ViewMoreTile({ count }: { count: number }) {
  return (
    <Link href="/dashboard/more" className={`${BASE} ${TONE.card} border-dashed`} data-testid="tile-view-more">
      <LayoutGrid className="absolute top-1/2 -translate-y-1/2 right-12 text-muted-foreground/20 group-hover:text-foreground transition-colors" size={40} strokeWidth={3} />
      <div className="space-y-1">
        <h2 className="text-3xl md:text-4xl font-black italic uppercase tracking-tighter leading-none">View More</h2>
        <p className="text-[10px] font-black uppercase tracking-[0.2em] text-muted-foreground/50 italic">
          {count === 0 ? 'Everything is pinned' : `${count} more ${count === 1 ? 'feature' : 'features'}`}
        </p>
      </div>
    </Link>
  )
}

/** Shown when the user has pinned nothing: a smaller nudge towards Settings. */
export function PinHintTile() {
  return (
    <Link href="/settings?pins=open#pinned-features" data-testid="tile-pin-hint"
      className="group w-full rounded-[1.75rem] border border-dashed border-border bg-muted/30 px-6 py-4 flex items-center justify-between gap-4 text-left transition-colors hover:border-primary/40">
      <span className="flex items-center gap-3 min-w-0">
        <Pin size={16} className="shrink-0 text-muted-foreground" />
        <span className="text-[11px] font-black uppercase tracking-[0.15em] text-muted-foreground group-hover:text-foreground">
          Visit settings to pin features to your home page
        </span>
      </span>
      <Settings size={16} className="shrink-0 text-muted-foreground/50 group-hover:text-foreground" />
    </Link>
  )
}
