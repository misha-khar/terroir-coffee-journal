'use client'

import { useState } from 'react'
import { ChevronDown, ChevronUp, Pin, PinOff, ArrowUp, ArrowDown, Lock } from 'lucide-react'
import { setPinnedFeatures } from '@/app/actions/pins'
import { MAX_PINS, type TileData } from '@/lib/features'

export default function PinnedFeaturesSettings({ visible, initialPins, usingDefaults, defaultOpen = false }: {
  visible: TileData[]
  initialPins: string[]
  /** True when the user has never chosen (showing the defaults). */
  usingDefaults: boolean
  /** Start expanded (e.g. arriving from the home screen's pin hint). */
  defaultOpen?: boolean
}) {
  const [open, setOpen] = useState(defaultOpen)
  const [pins, setPins] = useState<string[]>(initialPins)
  const [defaults, setDefaults] = useState(usingDefaults)
  const [busy, setBusy] = useState(false)
  const [status, setStatus] = useState<{ ok: boolean; msg: string } | null>(null)

  const byId = new Map(visible.map(v => [v.id, v]))
  const pinned = pins.map(id => byId.get(id)).filter((t): t is TileData => !!t)
  const others = visible.filter(v => !pins.includes(v.id))
  const full = pins.length >= MAX_PINS

  async function save(next: string[] | null) {
    const prev = pins, prevDefaults = defaults
    if (next) setPins(next)
    setBusy(true); setStatus(null)
    try {
      const res = await setPinnedFeatures(next)
      if ('error' in res) { setPins(prev); setDefaults(prevDefaults); setStatus({ ok: false, msg: res.error }) }
      else { setPins(res.pins); setDefaults(next === null); setStatus({ ok: true, msg: next === null ? 'Back to the defaults.' : 'Saved.' }) }
    } catch {
      setPins(prev); setDefaults(prevDefaults); setStatus({ ok: false, msg: "Couldn't save — try again." })
    } finally {
      setBusy(false)
    }
  }

  const move = (i: number, d: -1 | 1) => {
    const next = [...pins]; const j = i + d
    if (j < 0 || j >= next.length) return
    ;[next[i], next[j]] = [next[j], next[i]]
    save(next)
  }

  return (
    <section id="pinned-features" className="rounded-[2.5rem] border border-border bg-card shadow-sm overflow-hidden scroll-mt-6" aria-labelledby="pins-heading">
      <button type="button" onClick={() => setOpen(o => !o)} aria-expanded={open} aria-controls="pins-panel"
        className="w-full flex items-center justify-between gap-4 p-6 md:px-10 text-left">
        <span className="space-y-1">
          <span id="pins-heading" className="block text-[10px] font-black uppercase tracking-[0.3em] text-muted-foreground/60 italic flex items-center gap-2"><Pin size={12} /> Pinned features</span>
          <span className="block text-[11px] text-muted-foreground/70">Choose up to {MAX_PINS} for your home screen. The rest live under View more.</span>
        </span>
        <span className="flex items-center gap-3 shrink-0">
          <span className="text-[10px] font-black uppercase tracking-widest text-muted-foreground" data-testid="pins-count">{pins.length} of {MAX_PINS}</span>
          {open ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
        </span>
      </button>

      {open && (
        <div id="pins-panel" className="px-6 md:px-10 pb-8 space-y-6">
          <div className="space-y-2">
            <p className="text-[9px] font-black uppercase tracking-[0.3em] text-muted-foreground/60 italic">On your home screen</p>
            <p className="text-[10px] text-muted-foreground/60">Log a Coffee is always first.</p>
            {pinned.length === 0 ? (
              <p className="text-xs text-muted-foreground">Nothing pinned. Your home screen shows Log a Coffee and View more.</p>
            ) : (
              <ol className="space-y-2" data-testid="pins-pinned">
                {pinned.map((t, i) => (
                  <li key={t.id} className="flex items-center justify-between gap-3 rounded-2xl border border-primary/30 bg-muted/30 px-4 py-3">
                    <span className="text-xs font-black uppercase tracking-tight flex items-center gap-2 min-w-0">
                      <span className="text-muted-foreground tabular-nums">{i + 1}.</span>
                      <span className="truncate">{t.label}</span>
                      {t.locked && <Lock size={11} className="text-muted-foreground shrink-0" aria-label="Locked" />}
                    </span>
                    <span className="flex items-center gap-1 shrink-0">
                      <button type="button" disabled={busy || i === 0} onClick={() => move(i, -1)} aria-label={`Move ${t.label} up`} className="h-8 w-8 rounded-xl border border-border flex items-center justify-center disabled:opacity-30"><ArrowUp size={12} /></button>
                      <button type="button" disabled={busy || i === pinned.length - 1} onClick={() => move(i, 1)} aria-label={`Move ${t.label} down`} className="h-8 w-8 rounded-xl border border-border flex items-center justify-center disabled:opacity-30"><ArrowDown size={12} /></button>
                      <button type="button" disabled={busy} onClick={() => save(pins.filter(p => p !== t.id))} aria-label={`Unpin ${t.label}`} className="h-8 w-8 rounded-xl border border-border flex items-center justify-center hover:text-red-500 disabled:opacity-30"><PinOff size={12} /></button>
                    </span>
                  </li>
                ))}
              </ol>
            )}
          </div>

          {others.length > 0 && (
            <div className="space-y-2">
              <p className="text-[9px] font-black uppercase tracking-[0.3em] text-muted-foreground/60 italic">In View more</p>
              <ul className="space-y-2" data-testid="pins-others">
                {others.map(t => (
                  <li key={t.id} className="flex items-center justify-between gap-3 rounded-2xl border border-border px-4 py-3">
                    <span className="text-xs font-bold uppercase tracking-tight flex items-center gap-2 min-w-0">
                      <span className="truncate">{t.label}</span>
                      {t.locked && <Lock size={11} className="text-muted-foreground shrink-0" aria-label="Locked" />}
                    </span>
                    <button type="button" disabled={busy || full} onClick={() => save([...pins, t.id])} aria-label={`Pin ${t.label}`}
                      className="shrink-0 flex items-center gap-1 px-3 h-8 rounded-xl border border-border text-[9px] font-black uppercase tracking-widest hover:border-primary/40 disabled:opacity-30">
                      <Pin size={11} /> Pin
                    </button>
                  </li>
                ))}
              </ul>
              {full && <p className="text-[10px] font-bold text-muted-foreground/70">Your home screen is full. Unpin one to add another.</p>}
            </div>
          )}

          <div className="flex items-center justify-between gap-3">
            {status ? (
              <span role={status.ok ? 'status' : 'alert'} className={`text-[10px] font-black uppercase tracking-wider ${status.ok ? 'text-emerald-600' : 'text-red-500'}`}>{status.msg}</span>
            ) : <span />}
            {!defaults && (
              <button type="button" disabled={busy} onClick={() => save(null)} className="text-[9px] font-black uppercase tracking-widest text-muted-foreground hover:text-foreground disabled:opacity-40">
                Reset to defaults
              </button>
            )}
          </div>
        </div>
      )}
    </section>
  )
}
