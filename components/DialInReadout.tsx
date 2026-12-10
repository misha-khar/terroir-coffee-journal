'use client'

import Link from 'next/link'
import { ArrowRight, Coffee } from 'lucide-react'
import { DENSITY_LABEL, PROCESS_LABEL, ROAST_LABEL } from '@/lib/dial-in'
import { DESCRIPTOR_ATTRS, readDialInRecord } from '@/lib/dial-in-record'
import DialInPathway from '@/components/DialInPathway'

const label = 'text-[11px] font-black uppercase tracking-widest text-zinc-600'

/** Read-only view of a saved dial-in session (Train history). */
export default function DialInReadout({ record: raw, sessionId }: { record: unknown; sessionId?: string }) {
  const record = readDialInRecord(raw)
  if (!record) {
    return <p className="text-sm font-medium text-zinc-700">This session couldn&apos;t be read.</p>
  }
  const { coffee, profile, brews } = record
  const coffeeName = [coffee.name, coffee.roaster].filter(Boolean).join(' · ')
  const inProgress = record.status === 'in_progress'
  return (
    <div className="space-y-6">
      {(inProgress || sessionId) && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          {inProgress
            ? <p className="rounded-full bg-amber-100 px-3 py-1 text-[11px] font-black uppercase tracking-widest text-amber-950" data-testid="in-progress-badge">In progress</p>
            : <span />}
          {sessionId && (
            <Link href={`/train?view=dial-in&session=${sessionId}`} data-testid="continue-session"
              className="inline-flex items-center gap-2 rounded-full bg-zinc-900 px-4 py-2 text-[11px] font-black uppercase tracking-widest text-white hover:bg-zinc-700">
              {inProgress ? 'Continue this session' : 'Open to edit or add TDS'} <ArrowRight size={12} aria-hidden="true" />
            </Link>
          )}
        </div>
      )}
      {coffeeName && (
        <p className="flex items-center gap-2 text-[11px] font-black uppercase tracking-widest text-zinc-600">
          <Coffee size={12} aria-hidden="true" /> {coffeeName}
        </p>
      )}

      <section className="rounded-xl bg-zinc-50 border border-zinc-100 p-4 space-y-1 text-sm font-medium text-zinc-800">
        <p className={label}>Coffee profile</p>
        {profile
          ? <p>{PROCESS_LABEL[profile.process]} · {DENSITY_LABEL[profile.density].split(' (')[0]} · {ROAST_LABEL[profile.roast]} roast
              {profile.roastedDaysAgo !== null ? ` · roasted ${profile.roastedDaysAgo} days before` : ''}</p>
          : <p className="text-zinc-700">Not set yet.</p>}
        {(coffee.origin.length > 0 || coffee.variety.length > 0) && (
          <p className="text-zinc-700">{[...coffee.origin, ...coffee.variety].join(', ')}{coffee.altitudeM ? ` · ${coffee.altitudeM.toLocaleString('en-US')} m` : ''}</p>
        )}
      </section>

      <section className="space-y-3">
        <p className={label}>Pathway</p>
        <DialInPathway brews={brews.map(b => ({
          recipe: b.recipe, suggested: b.suggested, overrideNote: b.overrideNote, plan: b.plan,
          drainEndS: b.drainEndS, taste: b.taste, tds: b.tds, ey: b.ey,
          next: b.next ? { kind: b.next.kind, change: b.next.change } : b.change ? { kind: 'taste', change: b.change } : null,
        }))} />
      </section>

      <section className="space-y-2">
        <div className="flex items-baseline justify-between">
          <p className={label}>Descriptors</p>
          <p className="text-sm font-black text-zinc-900">{record.descriptorTotal} / 18</p>
        </div>
        {record.roasterNotes.length > 0 && (
          <p className="text-sm text-zinc-700">Roaster: {record.roasterNotes.join(', ')}</p>
        )}
        <dl className="divide-y divide-zinc-100">
          {DESCRIPTOR_ATTRS.map(a => (
            <div key={a.key} className="flex items-baseline justify-between gap-4 py-2 text-sm">
              <dt className="font-bold text-zinc-900 shrink-0">{a.label}</dt>
              <dd className="text-right text-zinc-700 min-w-0 break-words">
                {record.descriptors[a.key] ?? '—'}
                {record.descriptorScores[a.key] !== undefined && <span className="ml-2 font-black text-zinc-900">{record.descriptorScores[a.key]}/3</span>}
              </dd>
            </div>
          ))}
        </dl>
      </section>

      {record.reflection && (
        <section className="rounded-xl bg-zinc-50 border border-zinc-100 p-4">
          <p className={`${label} mb-1`}>Takeaways</p>
          <p className="text-sm font-medium text-zinc-800 whitespace-pre-wrap">{record.reflection}</p>
        </section>
      )}
    </div>
  )
}
