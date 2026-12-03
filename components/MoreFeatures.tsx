'use client'

import { useState } from 'react'
import Link from 'next/link'
import { ArrowLeft } from 'lucide-react'
import { FeatureTile } from './FeatureTile'
import { setPinnedFeatures } from '@/app/actions/pins'
import { MAX_PINS, type TileData } from '@/lib/features'

export default function MoreFeatures({ visible, initialPins }: { visible: TileData[]; initialPins: string[] }) {
  const [pins, setPins] = useState<string[]>(initialPins)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const full = pins.length >= MAX_PINS
  const unpinned = visible.filter(v => !pins.includes(v.id))
  const pinned = pins.map(id => visible.find(v => v.id === id)).filter((t): t is TileData => !!t)

  async function save(next: string[]) {
    const prev = pins
    setPins(next); setBusy(true); setError(null)
    try {
      const res = await setPinnedFeatures(next)
      if ('error' in res) { setPins(prev); setError(res.error) } else setPins(res.pins)
    } catch {
      setPins(prev); setError("Couldn't save — try again.")
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="min-h-screen bg-[#FAFAFA] text-zinc-900 font-sans pb-20">
      <nav className="sticky top-0 z-40 bg-white/80 backdrop-blur-xl border-b border-zinc-100 px-6 py-5">
        <div className="mx-auto max-w-2xl flex items-center justify-between">
          <Link href="/dashboard" className="group flex items-center gap-3 bg-zinc-900 px-5 py-2.5 rounded-2xl hover:bg-zinc-700 transition-all shadow-sm">
            <ArrowLeft size={18} strokeWidth={3} className="text-white" />
            <span className="text-[10px] font-black uppercase tracking-[0.2em] text-white">Back to home</span>
          </Link>
          <span className="text-[10px] font-black uppercase tracking-[0.3em] italic text-zinc-300">{pins.length} of {MAX_PINS} pinned</span>
        </div>
      </nav>

      <main className="mx-auto max-w-2xl px-6 py-12 space-y-10">
        <header className="space-y-2">
          <h1 className="text-5xl md:text-7xl font-black italic uppercase tracking-tighter leading-[0.85]">More</h1>
          <p className="text-zinc-400 text-[10px] font-black uppercase tracking-[0.3em] italic">
            Tap the pin to put a feature on your home screen (up to {MAX_PINS})
          </p>
        </header>

        {error && <p role="alert" className="text-[10px] font-black uppercase tracking-wider text-red-500">{error}</p>}

        {unpinned.length === 0 ? (
          <p className="text-sm text-zinc-500">Everything you have is pinned to your home screen.</p>
        ) : (
          <div className="flex flex-col gap-6" data-testid="more-list">
            {unpinned.map(t => (
              <FeatureTile key={t.id} tile={t} pin={{ pinned: false, disabled: full, busy, onToggle: () => save([...pins, t.id]) }} />
            ))}
            {full && <p className="text-[10px] font-bold uppercase tracking-widest text-zinc-400">Your home screen is full. Unpin one below to add another.</p>}
          </div>
        )}

        {pinned.length > 0 && (
          <section className="space-y-3" aria-labelledby="pinned-heading" data-testid="pinned-list">
            <h2 id="pinned-heading" className="text-[9px] font-black uppercase tracking-[0.3em] text-zinc-400 italic">On your home screen</h2>
            <ul className="space-y-2">
              {pinned.map(t => (
                <li key={t.id} className="flex items-center justify-between gap-3 rounded-2xl border border-zinc-100 bg-white px-5 py-3">
                  <span className="text-xs font-black uppercase tracking-tight">{t.label}</span>
                  <button type="button" disabled={busy} onClick={() => save(pins.filter(p => p !== t.id))}
                    className="text-[9px] font-black uppercase tracking-widest text-zinc-400 hover:text-red-500 disabled:opacity-40" aria-label={`Unpin ${t.label}`}>
                    Unpin
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )}
      </main>
    </div>
  )
}
