'use client'

import { PencilLine } from 'lucide-react'
import {
  DRAIN_TARGET, TASTE_LABEL, drainVerdict, formatGrind, formatTime, recipeDiff,
  type Recipe, type Taste,
} from '@/lib/dial-in'

/** One brew as the pathway needs it (works for live sessions and saved records). */
export interface PathBrew {
  recipe: Recipe
  suggested: Recipe | null
  overrideNote: string | null
  plan: string[]
  drainEndS: number | null
  taste: Taste | null
  tds: number | null
  ey: number | null
  next: { kind: 'drain' | 'taste' | 'keep'; change: string } | null
}

const ROWS: { label: string; value: (r: Recipe) => string }[] = [
  { label: 'Grind', value: r => formatGrind(r.grindClicks) },
  { label: 'Temp', value: r => `${r.tempC}°` },
  { label: 'Ratio', value: r => `${r.doseG}:${r.waterG}` },
  { label: '1st pour', value: r => `${r.bloomG} g` },
  { label: 'Close', value: r => formatTime(r.closeAtS) },
  { label: 'Open', value: r => formatTime(r.openAtS) },
]

const VERDICT: Record<string, string> = {
  fast: 'too fast', borderline_fast: 'a little fast', on_target: 'on target', borderline_slow: 'a little slow', slow: 'too slow',
}

/**
 * The route a dial-in took: a parameter trail (what changed from brew to brew,
 * and what was set by hand) and a timeline of each brew's result and the next move.
 */
export default function DialInPathway({ brews, onEdit }: { brews: PathBrew[]; onEdit?: (index: number) => void }) {
  if (brews.length === 0) return <p className="text-sm font-medium text-zinc-700">No brews yet.</p>
  const manual = (b: PathBrew, label: string) => {
    if (!b.suggested) return false
    const row = ROWS.find(r => r.label === label)!
    return row.value(b.suggested) !== row.value(b.recipe)
  }

  return (
    <div className="space-y-5" data-testid="pathway">
      <div className="overflow-x-auto -mx-1 px-1">
        <table className="w-full text-sm border-separate border-spacing-0">
          <caption className="sr-only">Recipe for each brew. Changes from the previous brew are bold; values set by hand are marked.</caption>
          <thead>
            <tr>
              <th scope="col" className="text-left pb-2 pr-2 text-[11px] font-black uppercase tracking-widest text-zinc-600"><span className="sr-only">Setting</span></th>
              {brews.map((_, i) => (
                <th key={i} scope="col" className="text-left pb-2 px-2 text-[11px] font-black uppercase tracking-widest text-zinc-600 whitespace-nowrap">Brew {i + 1}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {ROWS.map(row => (
              <tr key={row.label}>
                <th scope="row" className="text-left py-1.5 pr-2 font-black text-zinc-600 whitespace-nowrap border-t border-zinc-100">{row.label}</th>
                {brews.map((b, i) => {
                  const v = row.value(b.recipe)
                  const changed = i > 0 && row.value(brews[i - 1].recipe) !== v
                  const byHand = manual(b, row.label)
                  return (
                    <td key={i} className={`py-1.5 px-2 whitespace-nowrap tabular-nums border-t border-zinc-100 ${changed || byHand ? 'font-black text-zinc-900' : 'font-medium text-zinc-700'}`}>
                      {v}
                      {byHand && <PencilLine size={11} className="inline ml-1 -mt-0.5 text-amber-700" role="img" aria-label="set by hand" />}
                      {changed && !byHand && <span className="sr-only"> (changed)</span>}
                    </td>
                  )
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <ol className="space-y-3">
        {brews.map((b, i) => {
          const overrides = b.suggested ? recipeDiff(b.suggested, b.recipe) : []
          const d = b.drainEndS !== null ? drainVerdict(b.recipe, b.drainEndS) : null
          const result = [
            b.taste ? TASTE_LABEL[b.taste] : null,
            d ? `drained ${formatTime(b.drainEndS!)} (${d.drainS} s, ${VERDICT[d.verdict]})` : null,
            b.tds !== null ? `TDS ${b.tds.toFixed(2)}%` : null,
            b.ey !== null ? `EY ${b.ey.toFixed(1)}%` : null,
          ].filter(Boolean)
          return (
            <li key={i} className="rounded-xl border border-zinc-200 p-4 space-y-2 text-sm" data-testid={`path-brew-${i + 1}`}>
              <div className="flex items-center justify-between gap-3">
                <p className="font-black text-zinc-900">Brew {i + 1}</p>
                {onEdit && (
                  <button type="button" onClick={() => onEdit(i)} aria-label={`Edit brew ${i + 1}`}
                    className="text-[11px] font-black uppercase tracking-widest text-zinc-700 underline underline-offset-4 hover:text-zinc-900">
                    Edit
                  </button>
                )}
              </div>
              {b.plan.length > 0 && (
                <p className="text-zinc-700"><span className="font-bold text-zinc-900">{i === 0 ? 'From the tree: ' : 'Suggested: '}</span>{b.plan.join(' · ')}</p>
              )}
              {overrides.length > 0 && (
                <div className="rounded-lg bg-amber-50 border border-amber-300 px-3 py-2 text-amber-950" data-testid="path-override">
                  <p className="font-bold">Changed by hand: {overrides.map(o => `${o.label.toLowerCase()} ${o.to} (suggested ${o.from})`).join(', ')}</p>
                  {b.overrideNote && <p className="mt-0.5 hang-quote">&ldquo;{b.overrideNote}&rdquo;</p>}
                </div>
              )}
              <p className="text-zinc-800">{result.length > 0 ? result.join(' · ') : <span className="text-zinc-700">No result logged yet.</span>}</p>
              {b.next && <p className="font-bold text-zinc-900">→ {b.next.kind === 'keep' ? 'Keep this recipe' : b.next.change}</p>}
            </li>
          )
        })}
      </ol>
      <p className="text-[11px] font-medium text-zinc-600">Drain target: {DRAIN_TARGET.minS}–{DRAIN_TARGET.maxS} s after opening the valve.</p>
    </div>
  )
}
