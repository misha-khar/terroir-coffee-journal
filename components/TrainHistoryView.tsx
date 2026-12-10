'use client'

import { useState } from 'react'
import Link from 'next/link'
import { ArrowLeft, MessageSquare, Beaker, Award, Sparkles, Target } from 'lucide-react'
import { readDialInRecord } from '@/lib/dial-in-record'
import TrainViewSelector from '@/components/TrainViewSelector'
import TrainSessionDetailModal from '@/components/TrainSessionDetailModal'
import type { TrainHistoryData, TrainHistoryGroup, TrainHistorySession, TrainSideData } from '@/app/actions/train-history'

const MODE_META: Record<string, { label: string; icon: React.ElementType; badge: string }> = {
  simple:       { label: 'Quick Notes',   icon: MessageSquare, badge: 'bg-zinc-100 text-zinc-600' },
  sensory_card: { label: 'Sensory Card',  icon: Beaker,         badge: 'bg-indigo-50 text-indigo-600' },
  brewers_cup:  { label: 'Brewers Cup',   icon: Award,          badge: 'bg-amber-50 text-amber-600' },
  flavor:       { label: 'Flavor Wheel',  icon: Sparkles,       badge: 'bg-emerald-50 text-emerald-600' },
  dial_in:      { label: 'Dial-in',       icon: Target,         badge: 'bg-sky-50 text-sky-700' },
}

function modeKeyFor(session: TrainHistorySession): string {
  return session.kind === 'flavor' ? 'flavor' : session.scoring_mode
}

function quickMetric(session: TrainHistorySession): string | null {
  if (session.kind === 'flavor') {
    const n = session.flavors.length
    return `${n} flavor${n === 1 ? '' : 's'} identified`
  }
  if (session.scoring_mode === 'dial_in') {
    const d = readDialInRecord(session.sessionData?.dial_in)
    if (!d) return null
    const n = d.brews.length
    return `${d.status === 'in_progress' ? 'In progress · ' : ''}${n} brew${n === 1 ? '' : 's'} · ${d.descriptorTotal} / 18`
  }
  if (session.scoring_mode === 'brewers_cup') {
    const a = session.sessionData?.a?.scores?.raw_total
    const b = session.sessionData?.b?.scores?.raw_total
    if (typeof a !== 'number') return null
    return session.entry_mode === 'multi' && typeof b === 'number'
      ? `A ${a.toFixed(2)} · B ${b.toFixed(2)} / 108`
      : `${a.toFixed(2)} / 108`
  }
  if (session.scoring_mode === 'sensory_card') {
    const avgOf = (side: TrainSideData | undefined) => {
      const sensory = side?.sensory
      if (!sensory) return null
      const keys = ['aroma', 'acidity', 'body', 'sweetness', 'finish', 'overall']
      const vals = keys.map(k => Number(sensory[k]) || 0)
      return vals.reduce((s, v) => s + v, 0) / vals.length
    }
    const a = avgOf(session.sessionData?.a)
    const b = avgOf(session.sessionData?.b)
    if (a === null) return null
    return session.entry_mode === 'multi' && b !== null
      ? `Avg A ${a.toFixed(1)} · B ${b.toFixed(1)}`
      : `Avg ${a.toFixed(1)}`
  }
  return null
}

function vsLabel(session: TrainHistorySession, group: TrainHistoryGroup, coffeeNames: Record<string, string>): string | null {
  if (session.kind !== 'train' || group.coffeeId === null) return null
  if (session.multi_type !== 'two_different_coffees') return null
  if (!session.coffeeAId || !session.coffeeBId) return null
  const otherId = session.coffeeAId === group.coffeeId ? session.coffeeBId : session.coffeeAId
  if (otherId === group.coffeeId) return null
  const otherName = coffeeNames[otherId]
  return otherName ? `vs ${otherName}` : null
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
}

export default function TrainHistoryView({ groups, coffeeNames, showDialIn = false }: TrainHistoryData & { showDialIn?: boolean }) {
  const [activeSession, setActiveSession] = useState<TrainHistorySession | null>(null)

  const isEmpty = groups.length === 0

  return (
    <div className="max-w-2xl mx-auto">
      <nav className="mb-8 flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/dashboard"
          className="inline-flex items-center gap-2 text-[11px] font-black uppercase tracking-[0.2em] text-zinc-500 hover:text-zinc-900 transition-colors group"
        >
          <ArrowLeft size={14} className="group-hover:-translate-x-1 transition-transform" />
          Dashboard
        </Link>
        <TrainViewSelector currentView="history" showDialIn={showDialIn} />
      </nav>

      <header className="mb-10 text-center">
        <h1 className="text-4xl md:text-5xl font-black italic uppercase tracking-tighter leading-none text-zinc-900">
          Training History
        </h1>
        <p className="mt-3 text-[11px] font-bold uppercase tracking-[0.25em] text-zinc-500">
          Grouped by coffee — most recently trained first
        </p>
      </header>

      {isEmpty ? (
        <div className="flex flex-col items-center justify-center py-20 border border-dashed border-zinc-200 rounded-[2.5rem] bg-zinc-50/50">
          <p className="text-[11px] font-black uppercase tracking-[0.4em] text-zinc-600 italic">
            No training sessions yet
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {groups.map(group => (
            <div key={group.coffeeId ?? 'general'} className="rounded-[2.5rem] border border-zinc-100 bg-white overflow-hidden shadow-sm">
              <div className="px-8 py-6 border-b border-zinc-50 flex items-center justify-between">
                <div className="space-y-0.5 min-w-0">
                  <h2 className="text-lg font-black italic uppercase tracking-tight text-zinc-900 truncate">
                    {group.coffeeName}
                  </h2>
                  {group.roasterName && (
                    <p className="text-[11px] font-bold text-zinc-500 uppercase tracking-widest truncate">
                      {group.roasterName}
                    </p>
                  )}
                </div>
                <span className="shrink-0 ml-4 text-[11px] font-black uppercase tracking-widest text-zinc-500 tabular-nums">
                  {group.sessions.length} session{group.sessions.length === 1 ? '' : 's'}
                </span>
              </div>

              <div className="divide-y divide-zinc-50">
                {group.sessions.map(session => {
                  const meta = MODE_META[modeKeyFor(session)] ?? MODE_META.simple
                  const Icon = meta.icon
                  const metric = quickMetric(session)
                  const vs = vsLabel(session, group, coffeeNames)
                  return (
                    <button
                      key={`${session.kind}-${session.id}`}
                      onClick={() => setActiveSession(session)}
                      className="w-full px-8 py-5 flex items-center justify-between gap-4 hover:bg-zinc-50/60 active:bg-zinc-100 transition-colors text-left"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span className={`h-8 w-8 rounded-xl flex items-center justify-center shrink-0 ${meta.badge}`}>
                          <Icon size={14} />
                        </span>
                        <div className="min-w-0 space-y-0.5">
                          <p className="text-[11px] font-black uppercase tracking-widest text-zinc-900 truncate">
                            {meta.label}
                          </p>
                          <p className="text-[11px] font-bold text-zinc-500 uppercase tracking-wider truncate">
                            {formatDate(session.created_at)}{vs ? ` · ${vs}` : ''}
                          </p>
                        </div>
                      </div>
                      {metric && (
                        <span className="shrink-0 text-[11px] font-black text-zinc-500 uppercase tracking-widest tabular-nums text-right">
                          {metric}
                        </span>
                      )}
                    </button>
                  )
                })}
              </div>
            </div>
          ))}
        </div>
      )}

      {activeSession && (
        <TrainSessionDetailModal
          session={activeSession}
          coffeeNames={coffeeNames}
          onClose={() => setActiveSession(null)}
        />
      )}
    </div>
  )
}
