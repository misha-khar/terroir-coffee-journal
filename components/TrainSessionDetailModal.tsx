'use client'

import { X, Calendar, Coffee, Tag } from 'lucide-react'
import { BREWERS_CUP_ATTRS, SENSORY_CARD_ATTRS } from '@/lib/train-attrs'
import type { TrainHistorySession, TrainSideData } from '@/app/actions/train-history'
import DialInReadout from '@/components/DialInReadout'

interface Props {
  session: TrainHistorySession
  coffeeNames: Record<string, string>
  onClose: () => void
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
}

function BrewersCupReadout({ scores }: { scores: Record<string, number> | undefined }) {
  const total = typeof scores?.raw_total === 'number' ? scores.raw_total : 0
  return (
    <div className="space-y-3">
      {BREWERS_CUP_ATTRS.map(({ key, label, weighted }) => {
        const value = Number(scores?.[key]) || 0
        return (
          <div key={key} className="flex items-center gap-3">
            <div className="w-28 flex items-center gap-1.5 shrink-0">
              <span className="text-[11px] font-black uppercase tracking-wider text-zinc-600">{label}</span>
              {weighted && (
                <span className="text-[11px] font-black bg-zinc-900 text-white px-1.5 py-0.5 rounded-full leading-none">2×</span>
              )}
            </div>
            <span className="w-10 text-sm font-bold text-zinc-900 text-center shrink-0">{value}</span>
            <div className="flex-1 h-1.5 bg-zinc-100 rounded-full overflow-hidden">
              <div className="h-full bg-zinc-900 rounded-full" style={{ width: `${(value / 9) * 100}%` }} />
            </div>
          </div>
        )
      })}
      <div className="flex items-center justify-between pt-4 border-t border-zinc-100 mt-2">
        <span className="text-[11px] font-black uppercase tracking-widest text-zinc-500">Score</span>
        <div className="text-right">
          <span className="text-2xl font-black text-zinc-900">{total.toFixed(2)}</span>
          <span className="text-[11px] font-bold text-zinc-500 ml-1">/ 108</span>
        </div>
      </div>
    </div>
  )
}

function SensoryCardReadout({ sensory }: { sensory: Record<string, number | string> | undefined }) {
  return (
    <div className="space-y-5">
      {SENSORY_CARD_ATTRS.map(({ key, label, low, high }) => {
        const value = Number(sensory?.[key]) || 0
        return (
          <div key={key} className="space-y-1.5">
            <span className="text-[11px] font-black uppercase tracking-wider text-zinc-600">{label}</span>
            <div className="flex items-center gap-2">
              <span className="text-[11px] font-bold text-zinc-500 w-14 text-right shrink-0 leading-tight">{low}</span>
              <div className="flex gap-1.5">
                {[1, 2, 3, 4, 5].map(n => (
                  <span
                    key={n}
                    className={`w-9 h-9 rounded-full flex items-center justify-center text-[11px] font-black ${
                      value === n ? 'bg-zinc-900 text-white shadow-md' : 'border-2 border-zinc-200 text-zinc-500'
                    }`}
                  >
                    {n}
                  </span>
                ))}
              </div>
              <span className="text-[11px] font-bold text-zinc-500 w-14 shrink-0 leading-tight">{high}</span>
            </div>
          </div>
        )
      })}
      {sensory?.notes && (
        <p className="pt-2 text-sm font-medium text-zinc-500 italic leading-relaxed border-t border-zinc-100 mt-2 hang-quote">
          &ldquo;{String(sensory.notes)}&rdquo;
        </p>
      )}
    </div>
  )
}

function TrainSideColumn({
  label, brewNotes, scoringMode, sessionData,
}: {
  label: string | null
  brewNotes: string
  scoringMode: 'simple' | 'sensory_card' | 'brewers_cup' | 'dial_in'
  sessionData: TrainSideData | undefined
}) {
  return (
    <div className="space-y-4">
      {label && (
        <p className="text-[11px] font-black uppercase tracking-widest text-zinc-500 px-1">{label}</p>
      )}
      {brewNotes && (
        <div className="p-4 rounded-xl bg-zinc-50 border border-zinc-100">
          <p className="text-[11px] font-black uppercase tracking-widest text-zinc-600 mb-1">Brew Notes</p>
          <p className="text-sm font-medium text-zinc-700 whitespace-pre-wrap">{brewNotes}</p>
        </div>
      )}
      <div className="bg-white rounded-[1.5rem] border border-zinc-100 p-6">
        {scoringMode === 'brewers_cup' && <BrewersCupReadout scores={sessionData?.scores} />}
        {scoringMode === 'sensory_card' && <SensoryCardReadout sensory={sessionData?.sensory} />}
        {scoringMode === 'simple' && (
          <p className="text-sm font-medium text-zinc-700 whitespace-pre-wrap">
            {sessionData?.results || 'No notes recorded.'}
          </p>
        )}
      </div>
    </div>
  )
}

export default function TrainSessionDetailModal({ session, coffeeNames, onClose }: Props) {
  const isMulti = session.kind === 'train' && session.entry_mode === 'multi'
  const isSameVariables = session.kind === 'train' && session.multi_type === 'same_coffee_diff_variables'

  const title =
    session.kind === 'flavor'
      ? 'Flavor Wheel Session'
      : session.scoring_mode === 'dial_in'
      ? 'Dial-in Session'
      : session.scoring_mode === 'brewers_cup'
      ? 'Brewers Cup Session'
      : session.scoring_mode === 'sensory_card'
      ? 'Sensory Card Session'
      : 'Quick Notes Session'

  const labelForSide = (side: 'a' | 'b'): string | null => {
    if (!isMulti) return null
    if (isSameVariables) return side === 'a' ? 'Variable A' : 'Variable B'
    if (session.kind !== 'train') return null
    const id = side === 'a' ? session.coffeeAId : session.coffeeBId
    return id ? (coffeeNames[id] ?? 'Unlinked Coffee') : 'Unlinked Coffee'
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-black/40 backdrop-blur-md panel animate-in fade-in duration-300"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="train-session-title"
        className="relative w-full max-w-2xl rounded-[2.5rem] md:rounded-[3.5rem] bg-white shadow-2xl border border-zinc-100 max-h-[85svh] flex flex-col overflow-hidden"
        onClick={e => e.stopPropagation()}
      >
        <header className="flex justify-between items-center p-8 border-b border-zinc-50 shrink-0">
          <div className="space-y-1">
            <h2 id="train-session-title" className="text-2xl font-black italic uppercase tracking-tighter text-zinc-900">{title}</h2>
            <p className="flex items-center gap-1.5 text-[11px] font-bold text-zinc-500 uppercase tracking-widest">
              <Calendar size={10} /> {formatDate(session.created_at)}
            </p>
          </div>
          <button
            onClick={onClose}
            aria-label="Close"
            className="h-10 w-10 flex items-center justify-center rounded-full bg-zinc-100 text-zinc-600 hover:text-zinc-900 hover:bg-zinc-200 transition shrink-0"
          >
            <X size={20} />
          </button>
        </header>

        <div className="flex-1 overflow-y-auto overscroll-contain no-scrollbar p-8 space-y-8">
          {session.kind === 'flavor' ? (
            <>
              {session.coffeeId && coffeeNames[session.coffeeId] && (
                <p className="flex items-center gap-2 text-[11px] font-black uppercase tracking-widest text-zinc-500">
                  <Coffee size={12} /> {coffeeNames[session.coffeeId]}
                </p>
              )}
              {session.brewNotes && (
                <div className="p-4 rounded-xl bg-zinc-50 border border-zinc-100">
                  <p className="text-[11px] font-black uppercase tracking-widest text-zinc-600 mb-1">Brew Notes</p>
                  <p className="text-sm font-medium text-zinc-700 whitespace-pre-wrap">{session.brewNotes}</p>
                </div>
              )}
              <div className="space-y-3">
                <span className="text-[11px] font-black uppercase tracking-widest text-zinc-500 flex items-center gap-2">
                  <Tag size={12} /> Flavors Identified
                </span>
                <div className="flex flex-wrap gap-2">
                  {session.flavors.map((flavor, i) => (
                    <span
                      key={`${flavor}-${i}`}
                      className="px-4 py-2 bg-zinc-900 text-white rounded-xl text-[11px] font-black uppercase tracking-widest"
                    >
                      {flavor}
                    </span>
                  ))}
                </div>
              </div>
            </>
          ) : session.scoring_mode === 'dial_in' ? (
            <DialInReadout record={session.sessionData?.dial_in} sessionId={session.id} />
          ) : (
            <div className={isMulti ? 'grid grid-cols-1 md:grid-cols-2 gap-6' : ''}>
              <TrainSideColumn
                label={labelForSide('a')}
                brewNotes={session.sessionData?.a?.brew_notes || ''}
                scoringMode={session.scoring_mode}
                sessionData={session.sessionData?.a}
              />
              {isMulti && (
                <TrainSideColumn
                  label={labelForSide('b')}
                  brewNotes={session.sessionData?.b?.brew_notes || ''}
                  scoringMode={session.scoring_mode}
                  sessionData={session.sessionData?.b}
                />
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
