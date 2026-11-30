'use client'

import { useState } from 'react'
import { Wrench, Loader2, CheckCircle2 } from 'lucide-react'
import { saveBrewEquipment } from '@/app/actions/brew-buddy'
import { EQUIPMENT_MAX } from '@/lib/brew-buddy'

export default function BrewEquipmentForm({ initial }: { initial: string | null }) {
  const [text, setText] = useState(initial ?? '')
  const [saved, setSaved] = useState(initial ?? '')
  const [pending, setPending] = useState(false)
  const [status, setStatus] = useState<{ ok: boolean; msg: string } | null>(null)
  const dirty = text.trim() !== saved.trim()

  async function save() {
    if (pending || !dirty) return
    setPending(true); setStatus(null)
    try {
      const res = await saveBrewEquipment(text)
      if ('error' in res) setStatus({ ok: false, msg: res.error })
      else { setSaved(res.equipment ?? ''); setText(res.equipment ?? ''); setStatus({ ok: true, msg: 'Gear saved.' }) }
    } catch {
      setStatus({ ok: false, msg: "Couldn't save — try again." })
    } finally {
      setPending(false)
    }
  }

  return (
    <section className="rounded-[2.5rem] border border-border bg-card p-6 md:p-10 space-y-4 shadow-sm" aria-labelledby="brew-gear-label">
      <div className="space-y-1">
        <label id="brew-gear-label" htmlFor="brew-gear" className="text-[10px] font-black uppercase tracking-[0.3em] text-muted-foreground/60 flex items-center gap-2 italic">
          <Wrench size={12} /> My brewing gear
        </label>
        <p className="text-[11px] text-muted-foreground/70 leading-relaxed">
          Used by Brew Buddy to tailor recipes. List anything that matters: grinders, brewers, filters, kettle, scale, espresso machine, water.
        </p>
      </div>
      <textarea
        id="brew-gear"
        value={text}
        onChange={e => { setText(e.target.value); setStatus(null) }}
        maxLength={EQUIPMENT_MAX}
        rows={6}
        placeholder={'e.g.\n1Zpresso K-Ultra grinder\nHario V60 02 (plastic) with Cafec Abaca filters\nOrigami dripper\nFellow Stagg kettle, Acaia scale\nWater: Third Wave Water light roast profile'}
        className="w-full resize-y rounded-[1.5rem] border border-border bg-muted/40 p-4 text-sm font-medium text-foreground placeholder:text-muted-foreground/40 outline-none focus:border-primary transition-colors"
      />
      <div className="flex items-center justify-between gap-3">
        <span className="text-[9px] font-bold uppercase tracking-widest text-muted-foreground/40">{text.length}/{EQUIPMENT_MAX}</span>
        <div className="flex items-center gap-3">
          {status && (
            <span role={status.ok ? 'status' : 'alert'} className={`text-[10px] font-black uppercase tracking-wider flex items-center gap-1 ${status.ok ? 'text-emerald-600' : 'text-red-500'}`}>
              {status.ok && <CheckCircle2 size={12} />} {status.msg}
            </span>
          )}
          <button
            type="button"
            onClick={save}
            disabled={pending || !dirty}
            className="flex items-center gap-2 px-6 py-3 rounded-2xl bg-primary text-primary-foreground text-[10px] font-black uppercase tracking-[0.2em] hover:opacity-90 transition-all disabled:opacity-40"
          >
            {pending ? <><Loader2 size={12} className="animate-spin" /> Saving…</> : 'Save gear'}
          </button>
        </div>
      </div>
    </section>
  )
}
