'use client'

import { useState } from 'react'
import Link from 'next/link'
import { saveTrainSession } from '@/app/actions/train'
import CoffeeSearch from '@/components/CoffeeSearch'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { ArrowLeft, ArrowRight, FlaskConical, Loader2, CheckCircle2 } from 'lucide-react'
import FlavorTrainingWizard from '@/components/FlavorTrainingWizard'

type Step = 'mode' | 'multi_type' | 'scoring' | 'coffee' | 'brew' | 'results' | 'flavor_wizard'
type EntryMode = 'single' | 'multi'
type MultiType = 'same_coffee_diff_variables' | 'two_different_coffees'
type ScoringMode = 'simple' | 'sensory_card' | 'brewers_cup' | 'flavor_training'
// Stored as strings so controlled inputs allow clearing before retyping
type Scores = Record<string, string>
type SensoryScores = Record<string, number>

const ATTRS: { key: string; label: string; weighted: boolean }[] = [
  { key: 'aroma',      label: 'Aroma',      weighted: false },
  { key: 'flavor',     label: 'Flavor',     weighted: false },
  { key: 'aftertaste', label: 'Aftertaste', weighted: false },
  { key: 'acidity',    label: 'Acidity',    weighted: true  },
  { key: 'body',       label: 'Body',       weighted: true  },
  { key: 'balance',    label: 'Balance',    weighted: true  },
  { key: 'sweetness',  label: 'Sweetness',  weighted: false },
  { key: 'mouthfeel',  label: 'Mouthfeel',  weighted: false },
  { key: 'overall',    label: 'Overall',    weighted: false },
]

const SENSORY_ATTRS: { key: string; label: string; low: string; high: string }[] = [
  { key: 'aroma',     label: 'Aroma',     low: 'Faint',  high: 'Intense'   },
  { key: 'acidity',   label: 'Acidity',   low: 'Flat',   high: 'Bright'    },
  { key: 'body',      label: 'Body',      low: 'Thin',   high: 'Full'      },
  { key: 'sweetness', label: 'Sweetness', low: 'Dry',    high: 'Sweet'     },
  { key: 'finish',    label: 'Finish',    low: 'Short',  high: 'Lingering' },
  { key: 'overall',   label: 'Overall',   low: '',       high: ''          },
]

const defaultScores = (): Scores => Object.fromEntries(ATTRS.map(a => [a.key, '0']))
const defaultSensoryScores = (): SensoryScores => Object.fromEntries(SENSORY_ATTRS.map(a => [a.key, 0]))

const toNum = (v: string) => { const n = parseFloat(v); return isNaN(n) ? 0 : n }

const calcTotal = (scores: Scores) =>
  ATTRS.reduce((sum, a) => sum + toNum(scores[a.key] ?? '0') * (a.weighted ? 2 : 1), 0)

const SINGLE_STEPS: Step[] = ['mode', 'scoring', 'coffee', 'brew', 'results']
const MULTI_STEPS:  Step[] = ['mode', 'multi_type', 'scoring', 'coffee', 'brew', 'results']

function BrewersCupSheet({ side, scores, onChange }: {
  side: 'a' | 'b'
  scores: Scores
  onChange: (key: string, val: string) => void
}) {
  const total = calcTotal(scores)
  return (
    <div className="space-y-3">
      {ATTRS.map(({ key, label, weighted }) => (
        <div key={key} className="flex items-center gap-3">
          <div className="w-28 flex items-center gap-1.5 shrink-0">
            <span className="text-[10px] font-black uppercase tracking-wider text-zinc-600">{label}</span>
            {weighted && (
              <span className="text-[8px] font-black bg-zinc-900 text-white px-1.5 py-0.5 rounded-full leading-none">2×</span>
            )}
          </div>
          <input
            type="number"
            name={`score_${key}_${side}`}
            min="0"
            max="9"
            step="0.25"
            value={scores[key] ?? '0'}
            onChange={e => onChange(key, e.target.value)}
            className="w-20 h-10 rounded-xl border border-zinc-200 bg-zinc-50 text-center text-sm font-bold focus:outline-none focus:ring-2 focus:ring-zinc-900 transition-all"
          />
          <div className="flex-1 h-1.5 bg-zinc-100 rounded-full overflow-hidden">
            <div
              className="h-full bg-zinc-900 rounded-full transition-all duration-150"
              style={{ width: `${(toNum(scores[key] ?? '0') / 9) * 100}%` }}
            />
          </div>
        </div>
      ))}
      <div className="flex items-center justify-between pt-4 border-t border-zinc-100 mt-2">
        <span className="text-[9px] font-black uppercase tracking-widest text-zinc-400">Score</span>
        <div className="text-right">
          <span className="text-2xl font-black text-zinc-900">{total.toFixed(2)}</span>
          <span className="text-[10px] font-bold text-zinc-400 ml-1">/ 108</span>
        </div>
      </div>
    </div>
  )
}

function SensoryCardSheet({ side, scores, onChange }: {
  side: 'a' | 'b'
  scores: SensoryScores
  onChange: (key: string, val: number) => void
}) {
  return (
    <div className="space-y-5">
      {SENSORY_ATTRS.map(({ key, label, low, high }) => (
        <div key={key} className="space-y-1.5">
          <span className="text-[10px] font-black uppercase tracking-wider text-zinc-600">{label}</span>
          <div className="flex items-center gap-2">
            <span className="text-[9px] font-bold text-zinc-300 w-14 text-right shrink-0 leading-tight">{low}</span>
            <div className="flex gap-1.5">
              {[1, 2, 3, 4, 5].map(n => (
                <button
                  key={n}
                  type="button"
                  onClick={() => onChange(key, scores[key] === n ? 0 : n)}
                  className={`w-9 h-9 rounded-full text-[11px] font-black transition-all active:scale-95 ${
                    scores[key] === n
                      ? 'bg-zinc-900 text-white shadow-md'
                      : 'border-2 border-zinc-200 text-zinc-400 hover:border-zinc-500 hover:text-zinc-700'
                  }`}
                >
                  {n}
                </button>
              ))}
            </div>
            <span className="text-[9px] font-bold text-zinc-300 w-14 shrink-0 leading-tight">{high}</span>
          </div>
          <input type="hidden" name={`sensory_${key}_${side}`} value={scores[key] ?? 0} />
        </div>
      ))}
      <div className="pt-2">
        <textarea
          name={`sensory_notes_${side}`}
          placeholder="Stand-out notes — anything the attributes don't capture..."
          className="w-full min-h-[80px] rounded-xl border border-zinc-100 bg-zinc-50 p-4 font-medium text-sm focus:ring-2 focus:ring-zinc-900 outline-none resize-none"
        />
      </div>
    </div>
  )
}

function StepDots({ total, current }: { total: number; current: number }) {
  return (
    <div className="flex gap-1.5 justify-center mb-10">
      {Array.from({ length: total }).map((_, i) => (
        <div
          key={i}
          className={`h-1.5 rounded-full transition-all duration-300 ${
            i < current ? 'w-4 bg-zinc-400' : i === current ? 'w-6 bg-zinc-900' : 'w-2 bg-zinc-200'
          }`}
        />
      ))}
    </div>
  )
}

function ChoiceCard({ title, subtitle, onClick }: {
  title: string
  subtitle?: string
  onClick: () => void
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="group relative w-full overflow-hidden rounded-[2rem] bg-white border-2 border-zinc-100 p-8 text-left shadow-sm transition-all hover:border-zinc-900 hover:shadow-xl active:scale-[0.99] flex flex-col justify-center min-h-[96px]"
    >
      <ArrowRight
        size={24}
        strokeWidth={3}
        className="absolute right-7 top-1/2 -translate-y-1/2 text-zinc-200 group-hover:text-zinc-900 transition-all group-hover:translate-x-1"
      />
      <h3 className="text-2xl font-black italic uppercase tracking-tighter leading-none text-zinc-900 pr-10">{title}</h3>
      {subtitle && (
        <p className="mt-1 text-[10px] font-bold uppercase tracking-[0.2em] text-zinc-400">{subtitle}</p>
      )}
    </button>
  )
}

export default function TrainSession() {
  const [step, setStep] = useState<Step>('mode')
  const [entryMode, setEntryMode] = useState<EntryMode>('single')
  const [multiType, setMultiType] = useState<MultiType | null>(null)
  const [scoringMode, setScoringMode] = useState<ScoringMode>('simple')
  const [coffeeAId, setCoffeeAId] = useState<string | null>(null)
  const [coffeeBId, setCoffeeBId] = useState<string | null>(null)
  const [brewNotesA, setBrewNotesA] = useState('')
  const [brewNotesB, setBrewNotesB] = useState('')
  const [scoresA, setScoresA] = useState<Scores>(defaultScores())
  const [scoresB, setScoresB] = useState<Scores>(defaultScores())
  const [sensoryScoresA, setSensoryScoresA] = useState<SensoryScores>(defaultSensoryScores())
  const [sensoryScoresB, setSensoryScoresB] = useState<SensoryScores>(defaultSensoryScores())
  const [isPending, setIsPending] = useState(false)

  const isMulti = entryMode === 'multi'
  const isSameVariables = multiType === 'same_coffee_diff_variables'
  const steps = isMulti ? MULTI_STEPS : SINGLE_STEPS
  const stepIndex = steps.indexOf(step)

  const goBack = () => {
    if (stepIndex > 0) setStep(steps[stepIndex - 1])
  }

  return (
    <div className="max-w-2xl mx-auto">
      {step !== 'flavor_wizard' && (
        <>
          <nav className="mb-8 flex items-center justify-between">
            {step !== 'mode' ? (
              <button
                type="button"
                onClick={goBack}
                className="inline-flex items-center gap-2 text-[10px] font-black uppercase tracking-[0.2em] text-zinc-400 hover:text-zinc-900 transition-colors group"
              >
                <ArrowLeft size={14} className="group-hover:-translate-x-1 transition-transform" />
                Back
              </button>
            ) : (
              <Link
                href="/dashboard"
                className="inline-flex items-center gap-2 text-[10px] font-black uppercase tracking-[0.2em] text-zinc-400 hover:text-zinc-900 transition-colors group"
              >
                <ArrowLeft size={14} className="group-hover:-translate-x-1 transition-transform" />
                Dashboard
              </Link>
            )}
            <span className="text-[9px] font-black uppercase tracking-[0.3em] text-zinc-300 italic">Train</span>
          </nav>
          <StepDots total={steps.length} current={stepIndex} />
        </>
      )}

      {/* ── Step 1: Mode ── */}
      {step === 'mode' && (
        <div className="space-y-4">
          <header className="mb-10 text-center">
            <div className="inline-flex p-4 bg-zinc-900 rounded-[2rem] text-white mb-5 shadow-xl rotate-3">
              <FlaskConical size={30} />
            </div>
            <h1 className="text-5xl md:text-6xl font-black italic uppercase tracking-tighter leading-none text-zinc-900">
              Train
            </h1>
            <p className="mt-3 text-[10px] font-bold uppercase tracking-[0.25em] text-zinc-400">
              How many coffees are you brewing?
            </p>
          </header>
          <ChoiceCard
            title="Single Coffee"
            subtitle="Log one brew — quick notes or full scoresheet"
            onClick={() => { setEntryMode('single'); setStep('scoring') }}
          />
          <ChoiceCard
            title="Multi Coffee"
            subtitle="Compare two brews side by side"
            onClick={() => { setEntryMode('multi'); setStep('multi_type') }}
          />
        </div>
      )}

      {/* ── Step 2 (multi only): Multi Type ── */}
      {step === 'multi_type' && (
        <div className="space-y-4">
          <header className="mb-10 text-center">
            <h1 className="text-4xl md:text-5xl font-black italic uppercase tracking-tighter leading-none text-zinc-900">
              What&apos;s the comparison?
            </h1>
            <p className="mt-3 text-[10px] font-bold uppercase tracking-[0.25em] text-zinc-400">Select a mode</p>
          </header>
          <ChoiceCard
            title="Same Coffee, Different Variable"
            subtitle="Isolate one parameter across two brews"
            onClick={() => { setMultiType('same_coffee_diff_variables'); setStep('scoring') }}
          />
          <ChoiceCard
            title="Two Different Coffees"
            subtitle="Side-by-side comparison"
            onClick={() => { setMultiType('two_different_coffees'); setStep('scoring') }}
          />
        </div>
      )}

      {/* ── Step 2/3: Scoring Mode ── */}
      {step === 'scoring' && (
        <div className="space-y-4">
          <header className="mb-10 text-center">
            <h1 className="text-4xl md:text-5xl font-black italic uppercase tracking-tighter leading-none text-zinc-900">
              How do you want to score?
            </h1>
            <p className="mt-3 text-[10px] font-bold uppercase tracking-[0.25em] text-zinc-400">Choose a scoring mode</p>
          </header>
          <ChoiceCard
            title="Quick Notes"
            subtitle="Freeform sensory logging"
            onClick={() => { setScoringMode('simple'); setStep('coffee') }}
          />
          <ChoiceCard
            title="Sensory Card"
            subtitle="6 attributes · 1–5 scale · guided rating"
            onClick={() => { setScoringMode('sensory_card'); setStep('coffee') }}
          />
          <ChoiceCard
            title="Brewers Cup Scoresheet"
            subtitle="WBrC 9-attribute scoring · 0–9"
            onClick={() => { setScoringMode('brewers_cup'); setStep('coffee') }}
          />
          <ChoiceCard
            title="Flavor Training"
            subtitle="Identify flavors using the SCA Flavor Wheel."
            onClick={() => { setScoringMode('flavor_training'); setStep('flavor_wizard') }}
          />
        </div>
      )}

      {/* ── Step 3/4: Coffee Selection ── */}
      {step === 'coffee' && (
        <div className="space-y-8">
          <header className="mb-10 text-center">
            <h1 className="text-4xl md:text-5xl font-black italic uppercase tracking-tighter leading-none text-zinc-900">
              {isSameVariables ? 'Select the Coffee' : isMulti ? 'Select Both Coffees' : 'Select a Coffee'}
            </h1>
            <p className="mt-3 text-[10px] font-bold uppercase tracking-[0.25em] text-zinc-400">
              Search your previous entries
            </p>
          </header>

          <div className={isMulti && !isSameVariables ? 'grid grid-cols-1 md:grid-cols-2 gap-8' : ''}>
            <div className="space-y-2">
              {isMulti && !isSameVariables && (
                <p className="text-[9px] font-black uppercase tracking-widest text-zinc-400 px-1">Coffee A</p>
              )}
              <CoffeeSearch
                side="A"
                name="coffee_a_id_picker"
                onSelect={c => setCoffeeAId(c?.id ?? null)}
              />
            </div>
            {isMulti && !isSameVariables && (
              <div className="space-y-2">
                <p className="text-[9px] font-black uppercase tracking-widest text-zinc-400 px-1">Coffee B</p>
                <CoffeeSearch
                  side="B"
                  name="coffee_b_id_picker"
                  onSelect={c => setCoffeeBId(c?.id ?? null)}
                />
              </div>
            )}
          </div>

          <div className="flex flex-col gap-3">
            <Button
              type="button"
              onClick={() => setStep('brew')}
              disabled={
                isMulti && !isSameVariables
                  ? !coffeeAId || !coffeeBId
                  : !coffeeAId
              }
              className="w-full py-7 text-[11px] font-black uppercase tracking-[0.3em] italic rounded-2xl bg-zinc-900 hover:bg-zinc-800 text-white shadow-xl transition-all active:scale-95 disabled:opacity-40 disabled:cursor-not-allowed"
            >
              Continue
            </Button>
            <button
              type="button"
              onClick={() => setStep('brew')}
              className="text-center text-[10px] font-black uppercase tracking-[0.2em] text-zinc-300 hover:text-zinc-600 transition-colors py-2"
            >
              Skip — coffee not in my log
            </button>
          </div>
        </div>
      )}

      {/* ── Step 4/5: Brew Notes ── */}
      {step === 'brew' && (
        <div className="space-y-8">
          <header className="mb-10 text-center">
            <h1 className="text-4xl md:text-5xl font-black italic uppercase tracking-tighter leading-none text-zinc-900">
              Brew Notes
            </h1>
            <p className="mt-3 text-[10px] font-bold uppercase tracking-[0.25em] text-zinc-400">
              Dose · grind · temp · time — capture what you changed
            </p>
          </header>

          <div className={isMulti ? 'grid grid-cols-1 md:grid-cols-2 gap-6' : ''}>
            <div className="space-y-2">
              {isMulti && (
                <label className="text-[9px] font-black uppercase tracking-widest text-zinc-400 px-1">
                  {isSameVariables ? 'Variable A' : 'Coffee A — Brew'}
                </label>
              )}
              <Textarea
                placeholder="20g / 300ml / 93°C / 3:20 / medium-fine..."
                value={brewNotesA}
                onChange={e => setBrewNotesA(e.target.value)}
                className="min-h-[180px] rounded-[1.5rem] border-zinc-100 bg-zinc-50 p-5 font-medium text-sm focus:ring-2 focus:ring-zinc-900 outline-none resize-none shadow-inner"
              />
            </div>
            {isMulti && (
              <div className="space-y-2">
                <label className="text-[9px] font-black uppercase tracking-widest text-zinc-400 px-1">
                  {isSameVariables ? 'Variable B' : 'Coffee B — Brew'}
                </label>
                <Textarea
                  placeholder="20g / 300ml / 96°C / 3:20 / medium-fine..."
                  value={brewNotesB}
                  onChange={e => setBrewNotesB(e.target.value)}
                  className="min-h-[180px] rounded-[1.5rem] border-zinc-100 bg-zinc-50 p-5 font-medium text-sm focus:ring-2 focus:ring-zinc-900 outline-none resize-none shadow-inner"
                />
              </div>
            )}
          </div>

          <Button
            type="button"
            onClick={() => setStep('results')}
            className="w-full py-7 text-[11px] font-black uppercase tracking-[0.3em] italic rounded-2xl bg-zinc-900 hover:bg-zinc-800 text-white shadow-xl transition-all active:scale-95"
          >
            Continue to Results
          </Button>
        </div>
      )}

      {/* ── Flavor Training Wizard ── */}
      {step === 'flavor_wizard' && (
        <FlavorTrainingWizard
          onBack={() => { setScoringMode('simple'); setStep('scoring') }}
        />
      )}

      {/* ── Step 5/6: Results + Submit ── */}
      {step === 'results' && (
        <form action={saveTrainSession} onSubmit={() => setIsPending(true)}>
          {/* Pass all prior state as hidden inputs */}
          <input type="hidden" name="entry_mode"    value={entryMode} />
          <input type="hidden" name="multi_type"    value={multiType ?? ''} />
          <input type="hidden" name="scoring_mode"  value={scoringMode} />
          <input type="hidden" name="coffee_a_id"   value={coffeeAId ?? ''} />
          <input type="hidden" name="coffee_b_id"   value={coffeeBId ?? ''} />
          <input type="hidden" name="brew_notes_a"  value={brewNotesA} />
          <input type="hidden" name="brew_notes_b"  value={brewNotesB} />

          <div className="space-y-8">
            <header className="mb-10 text-center">
              <h1 className="text-4xl md:text-5xl font-black italic uppercase tracking-tighter leading-none text-zinc-900">
                {scoringMode === 'brewers_cup'
                  ? 'Score the Cup'
                  : scoringMode === 'sensory_card'
                  ? 'Sensory Card'
                  : 'Sensory Notes'}
              </h1>
              <p className="mt-3 text-[10px] font-bold uppercase tracking-[0.25em] text-zinc-400">
                {scoringMode === 'brewers_cup'
                  ? 'WBrC attributes · 0–9 scale · 0.25 increments · weighted ×2 for Acidity, Body, Balance'
                  : scoringMode === 'sensory_card'
                  ? '6 attributes · 1–5 scale · click again to deselect'
                  : 'What did you taste?'}
              </p>
            </header>

            <div className={isMulti ? 'grid grid-cols-1 md:grid-cols-2 gap-8' : ''}>
              {/* Side A */}
              <div className="space-y-3">
                {isMulti && (
                  <p className="text-[9px] font-black uppercase tracking-widest text-zinc-400 px-1">
                    {isSameVariables ? 'Variable A' : 'Coffee A'}
                  </p>
                )}
                {scoringMode === 'brewers_cup' ? (
                  <div className="bg-white rounded-[2rem] border border-zinc-100 p-6 shadow-sm">
                    <BrewersCupSheet
                      side="a"
                      scores={scoresA}
                      onChange={(key, val) => setScoresA(prev => ({ ...prev, [key]: val }))}
                    />
                  </div>
                ) : scoringMode === 'sensory_card' ? (
                  <div className="bg-white rounded-[2rem] border border-zinc-100 p-6 shadow-sm">
                    <SensoryCardSheet
                      side="a"
                      scores={sensoryScoresA}
                      onChange={(key, val) => setSensoryScoresA(prev => ({ ...prev, [key]: val }))}
                    />
                  </div>
                ) : (
                  <Textarea
                    name="results_a"
                    placeholder="Aroma, acidity, sweetness, finish..."
                    className="min-h-[200px] rounded-[1.5rem] border-zinc-100 bg-zinc-50 p-5 font-medium text-sm focus:ring-2 focus:ring-zinc-900 outline-none resize-none shadow-inner"
                  />
                )}
              </div>

              {/* Side B — multi only */}
              {isMulti && (
                <div className="space-y-3">
                  <p className="text-[9px] font-black uppercase tracking-widest text-zinc-400 px-1">
                    {isSameVariables ? 'Variable B' : 'Coffee B'}
                  </p>
                  {scoringMode === 'brewers_cup' ? (
                    <div className="bg-white rounded-[2rem] border border-zinc-100 p-6 shadow-sm">
                      <BrewersCupSheet
                        side="b"
                        scores={scoresB}
                        onChange={(key, val) => setScoresB(prev => ({ ...prev, [key]: val }))}
                      />
                    </div>
                  ) : scoringMode === 'sensory_card' ? (
                    <div className="bg-white rounded-[2rem] border border-zinc-100 p-6 shadow-sm">
                      <SensoryCardSheet
                        side="b"
                        scores={sensoryScoresB}
                        onChange={(key, val) => setSensoryScoresB(prev => ({ ...prev, [key]: val }))}
                      />
                    </div>
                  ) : (
                    <Textarea
                      name="results_b"
                      placeholder="Aroma, acidity, sweetness, finish..."
                      className="min-h-[200px] rounded-[1.5rem] border-zinc-100 bg-zinc-50 p-5 font-medium text-sm focus:ring-2 focus:ring-zinc-900 outline-none resize-none shadow-inner"
                    />
                  )}
                </div>
              )}
            </div>

            <Button
              type="submit"
              disabled={isPending}
              className="w-full py-7 text-[11px] font-black uppercase tracking-[0.3em] italic rounded-2xl bg-zinc-900 hover:bg-zinc-800 text-white shadow-xl transition-all active:scale-95 disabled:opacity-60"
            >
              {isPending ? (
                <span className="flex items-center justify-center gap-2">
                  <Loader2 className="animate-spin" size={16} /> Saving Session...
                </span>
              ) : (
                <span className="flex items-center justify-center gap-2">
                  <CheckCircle2 size={16} /> Save Training Session
                </span>
              )}
            </Button>
          </div>
        </form>
      )}
    </div>
  )
}
