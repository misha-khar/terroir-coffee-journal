'use client'

import { useState } from 'react'
import { ArrowLeft, ArrowRight, CheckCircle2, Loader2, RotateCcw } from 'lucide-react'
import { flavorWheel, type FlavorNode } from '@/lib/flavor-wheel'
import { saveFlavorSession } from '@/app/actions/flavor-training'
import CoffeeSearch from '@/components/CoffeeSearch'
import { Textarea } from '@/components/ui/textarea'

// ── Types ──────────────────────────────────────────────────────────────────

type WizardStep = 'coffee' | 'notes' | 'l1-select' | 'drill' | 'transition' | 'review' | 'done'

interface WizardState {
  step: WizardStep
  coffeeId: string | null
  coffeeName: string | null
  brewNotes: string
  l1Selections: string[]
  drillIndex: number
  leafSelections: string[]
}

// ── Sub-components ─────────────────────────────────────────────────────────

function FlavorOptionGrid({
  nodes,
  selected,
  onToggle,
}: {
  nodes: FlavorNode[]
  selected: string[]
  onToggle: (id: string) => void
}) {
  return (
    <div className="flex flex-wrap gap-2">
      {nodes.map(node => {
        const isSelected = selected.includes(node.id)
        return (
          <button
            key={node.id}
            type="button"
            onClick={() => onToggle(node.id)}
            className={`rounded-full px-4 py-2 text-[11px] font-black uppercase tracking-wider transition-all active:scale-95 ${
              isSelected
                ? 'bg-zinc-900 text-white shadow-md'
                : 'border border-zinc-200 bg-white text-zinc-600 hover:border-zinc-400 hover:text-zinc-900'
            }`}
          >
            {node.label}
          </button>
        )
      })}
    </div>
  )
}

function LevelOneSelector({
  selected,
  onToggle,
  onContinue,
}: {
  selected: string[]
  onToggle: (id: string) => void
  onContinue: () => void
}) {
  return (
    <div className="space-y-8">
      <header className="text-center">
        <h2 className="text-4xl font-black italic uppercase tracking-tighter text-zinc-900">
          Flavor Categories
        </h2>
        <p className="mt-2 text-[11px] font-bold uppercase tracking-[0.25em] text-zinc-500">
          Select all that apply — you&apos;ll drill into each
        </p>
      </header>
      <FlavorOptionGrid nodes={flavorWheel} selected={selected} onToggle={onToggle} />
      <button
        type="button"
        onClick={onContinue}
        disabled={selected.length === 0}
        className="w-full flex items-center justify-center gap-2 py-5 bg-zinc-900 text-white rounded-[2rem] text-[11px] font-black uppercase tracking-[0.3em] hover:bg-zinc-800 transition-all active:scale-[0.99] disabled:opacity-40 disabled:cursor-not-allowed shadow-xl"
      >
        Drill Into Flavors
        <ArrowRight size={16} strokeWidth={3} />
      </button>
    </div>
  )
}

type DrillPhase = 'l2' | 'l3'

function CategoryDrillDown({
  l1Node,
  overallProgress,
  onDone,
}: {
  l1Node: FlavorNode
  overallProgress: { current: number; total: number }
  onDone: (leaves: string[]) => void
}) {
  const [phase, setPhase] = useState<DrillPhase>('l2')
  const [selectedL2Ids, setSelectedL2Ids] = useState<string[]>([])
  const [l2Queue, setL2Queue] = useState<FlavorNode[]>([])
  const [l2QueueIndex, setL2QueueIndex] = useState(0)
  const [selectedL3Ids, setSelectedL3Ids] = useState<string[]>([])
  const [localLeaves, setLocalLeaves] = useState<string[]>([])

  const l2Nodes = l1Node.children ?? []
  const currentL2 = l2Queue[l2QueueIndex] ?? null
  const l3Nodes = currentL2?.children ?? []

  const childBearingL2s = l2Nodes.filter(n => (n.children?.length ?? 0) > 0)
  const canGoDeeperL2 = selectedL2Ids.some(id => childBearingL2s.find(n => n.id === id))

  function toggleL2(id: string) {
    setSelectedL2Ids(prev =>
      prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]
    )
  }

  function toggleL3(id: string) {
    setSelectedL3Ids(prev =>
      prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]
    )
  }

  function handleGoDeeper() {
    // Childless selected L2s resolve immediately as leaves
    const autoLeaves = selectedL2Ids
      .filter(id => !childBearingL2s.find(n => n.id === id))
      .map(id => l2Nodes.find(n => n.id === id)?.label ?? id)

    const queue = l2Nodes.filter(
      n => selectedL2Ids.includes(n.id) && (n.children?.length ?? 0) > 0
    )

    setLocalLeaves(autoLeaves)
    setL2Queue(queue)
    setL2QueueIndex(0)
    setSelectedL3Ids([])
    setPhase('l3')
  }

  function handleSelectThese() {
    const newLeaves = [
      ...localLeaves,
      ...l3Nodes
        .filter(n => selectedL3Ids.includes(n.id))
        .map(n => n.label),
    ]
    if (l2QueueIndex + 1 >= l2Queue.length) {
      onDone(newLeaves)
    } else {
      setLocalLeaves(newLeaves)
      setL2QueueIndex(i => i + 1)
      setSelectedL3Ids([])
    }
  }

  function handleKeepL2() {
    const newLeaves = [...localLeaves, currentL2.label]
    if (l2QueueIndex + 1 >= l2Queue.length) {
      onDone(newLeaves)
    } else {
      setLocalLeaves(newLeaves)
      setL2QueueIndex(i => i + 1)
      setSelectedL3Ids([])
    }
  }

  if (phase === 'l2') {
    return (
      <div className="space-y-8">
        {/* Breadcrumb */}
        <div className="space-y-1">
          <p className="text-[11px] font-black uppercase tracking-[0.3em] text-zinc-500 italic">
            {l1Node.label}
            <span className="ml-2 text-zinc-500">
              [{overallProgress.current} of {overallProgress.total} categories]
            </span>
          </p>
          <h2 className="text-3xl font-black italic uppercase tracking-tighter text-zinc-900">
            Which {l1Node.label.toLowerCase()} flavors?
          </h2>
        </div>

        <FlavorOptionGrid nodes={l2Nodes} selected={selectedL2Ids} onToggle={toggleL2} />

        <div className="flex flex-col gap-3">
          {canGoDeeperL2 && (
            <button
              type="button"
              onClick={handleGoDeeper}
              className="w-full flex items-center justify-center gap-2 py-5 bg-zinc-900 text-white rounded-[2rem] text-[11px] font-black uppercase tracking-[0.3em] hover:bg-zinc-800 transition-all active:scale-[0.99] shadow-xl"
            >
              Go Deeper
              <ArrowRight size={16} strokeWidth={3} />
            </button>
          )}
          {/* When selections exist but none have children, confirm them directly */}
          {!canGoDeeperL2 && selectedL2Ids.length > 0 && (
            <button
              type="button"
              onClick={() => {
                const leaves = selectedL2Ids.map(
                  id => l2Nodes.find(n => n.id === id)?.label ?? id
                )
                onDone(leaves)
              }}
              className="w-full py-5 bg-zinc-900 text-white rounded-[2rem] text-[11px] font-black uppercase tracking-[0.3em] hover:bg-zinc-800 transition-all active:scale-[0.99] shadow-xl"
            >
              Confirm {selectedL2Ids.length} Flavor{selectedL2Ids.length !== 1 ? 's' : ''}
            </button>
          )}
          <button
            type="button"
            onClick={() => onDone([l1Node.label])}
            className="w-full py-4 rounded-[2rem] border border-zinc-200 text-[11px] font-black uppercase tracking-[0.25em] text-zinc-500 hover:bg-zinc-50 transition-all"
          >
            Keep &ldquo;{l1Node.label}&rdquo;
          </button>
        </div>
      </div>
    )
  }

  // phase === 'l3'
  return (
    <div className="space-y-8">
      {/* Breadcrumb */}
      <div className="space-y-1">
        <p className="text-[11px] font-black uppercase tracking-[0.3em] text-zinc-500 italic">
          {l1Node.label}
          <span className="mx-1.5 text-zinc-500">→</span>
          {currentL2?.label}
        </p>
        <p className="text-[11px] font-bold uppercase tracking-widest text-zinc-500">
          ({l2QueueIndex + 1} of {l2Queue.length} within {l1Node.label})
        </p>
        <h2 className="text-3xl font-black italic uppercase tracking-tighter text-zinc-900">
          Which {currentL2?.label.toLowerCase()} specifically?
        </h2>
      </div>

      <FlavorOptionGrid nodes={l3Nodes} selected={selectedL3Ids} onToggle={toggleL3} />

      <div className="flex flex-col gap-3">
        <button
          type="button"
          onClick={handleSelectThese}
          disabled={selectedL3Ids.length === 0}
          className="w-full py-5 bg-zinc-900 text-white rounded-[2rem] text-[11px] font-black uppercase tracking-[0.3em] hover:bg-zinc-800 transition-all active:scale-[0.99] disabled:opacity-40 shadow-xl"
        >
          Select These
        </button>
        <button
          type="button"
          onClick={handleKeepL2}
          className="w-full py-4 rounded-[2rem] border border-zinc-200 text-[11px] font-black uppercase tracking-[0.25em] text-zinc-500 hover:bg-zinc-50 transition-all"
        >
          Keep &ldquo;{currentL2?.label}&rdquo;
        </button>
      </div>
    </div>
  )
}

function CategoryTransition({
  doneLabel,
  nextLabel,
  onContinue,
}: {
  doneLabel: string
  nextLabel: string
  onContinue: () => void
}) {
  return (
    <div className="space-y-8 text-center">
      <div className="inline-flex items-center justify-center w-16 h-16 bg-zinc-900 rounded-[2rem] text-white mb-2 shadow-xl">
        <CheckCircle2 size={28} />
      </div>
      <div className="space-y-2">
        <p className="text-[11px] font-black uppercase tracking-widest text-zinc-500 italic">
          ✓ {doneLabel} done
        </p>
        <h2 className="text-3xl font-black italic uppercase tracking-tighter text-zinc-900">
          Next: {nextLabel}
        </h2>
      </div>
      <button
        type="button"
        onClick={onContinue}
        className="w-full flex items-center justify-center gap-2 py-5 bg-zinc-900 text-white rounded-[2rem] text-[11px] font-black uppercase tracking-[0.3em] hover:bg-zinc-800 transition-all active:scale-[0.99] shadow-xl"
      >
        Continue
        <ArrowRight size={16} strokeWidth={3} />
      </button>
    </div>
  )
}

function FlavorReview({
  flavors,
  coffeeName,
  brewNotes,
  coffeeId,
  onEdit,
  onSaved,
}: {
  flavors: string[]
  coffeeName: string | null
  brewNotes: string
  coffeeId: string | null
  onEdit: () => void
  onSaved: () => void
}) {
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)
  const [confirmEdit, setConfirmEdit] = useState(false)

  async function handleSave() {
    setSaving(true)
    setSaveError(null)
    const result = await saveFlavorSession({ coffeeId, brewNotes, flavors })
    if (result.error) {
      setSaveError(result.error)
      setSaving(false)
      return
    }
    onSaved()
  }

  if (confirmEdit) {
    return (
      <div className="space-y-6 text-center">
        <p className="text-sm font-bold text-zinc-600">
          This will reset your flavor selections. Continue?
        </p>
        <div className="flex gap-3">
          <button
            type="button"
            onClick={() => setConfirmEdit(false)}
            className="flex-1 py-4 rounded-[2rem] border border-zinc-200 text-[11px] font-black uppercase tracking-[0.25em] text-zinc-500 hover:bg-zinc-50 transition-all"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onEdit}
            className="flex-1 py-4 bg-zinc-900 text-white rounded-[2rem] text-[11px] font-black uppercase tracking-[0.25em] hover:bg-zinc-700 transition-all"
          >
            Reset & Edit
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-8">
      <header className="text-center">
        <h2 className="text-4xl font-black italic uppercase tracking-tighter text-zinc-900">
          Review
        </h2>
        <p className="mt-2 text-[11px] font-bold uppercase tracking-[0.25em] text-zinc-500">
          Your identified flavors
        </p>
      </header>

      <div className="p-6 bg-zinc-50 rounded-[2rem] border border-zinc-100 space-y-4">
        {coffeeName && (
          <div>
            <p className="text-[11px] font-black uppercase tracking-widest text-zinc-600 mb-1">Coffee</p>
            <p className="text-sm font-bold text-zinc-900">{coffeeName}</p>
          </div>
        )}
        {brewNotes && (
          <div>
            <p className="text-[11px] font-black uppercase tracking-widest text-zinc-600 mb-1">Brew Notes</p>
            <p className="text-sm text-zinc-700">{brewNotes}</p>
          </div>
        )}
        <div>
          <p className="text-[11px] font-black uppercase tracking-widest text-zinc-600 mb-2">Flavors</p>
          <div className="flex flex-wrap gap-2">
            {flavors.map((f, i) => (
              <span
                key={i}
                className="rounded-full px-3 py-1.5 text-[11px] font-black uppercase tracking-wider bg-zinc-900 text-white"
              >
                {f}
              </span>
            ))}
          </div>
        </div>
      </div>

      {saveError && (
        <p className="text-center text-[11px] font-black uppercase tracking-widest text-red-500">
          {saveError}
        </p>
      )}

      <div className="flex gap-3">
        <button
          type="button"
          onClick={() => setConfirmEdit(true)}
          disabled={saving}
          className="flex-1 py-4 rounded-[2rem] border border-zinc-200 text-[11px] font-black uppercase tracking-[0.25em] text-zinc-500 hover:bg-zinc-50 transition-all disabled:opacity-50 flex items-center justify-center gap-2"
        >
          <RotateCcw size={12} />
          Edit
        </button>
        <button
          type="button"
          onClick={handleSave}
          disabled={saving}
          className="flex-1 py-4 bg-zinc-900 text-white rounded-[2rem] text-[11px] font-black uppercase tracking-[0.25em] hover:bg-zinc-700 transition-all disabled:opacity-50 flex items-center justify-center gap-2 shadow-xl"
        >
          {saving ? <Loader2 size={14} className="animate-spin" /> : <CheckCircle2 size={14} />}
          {saving ? 'Saving…' : 'Save Session'}
        </button>
      </div>
    </div>
  )
}

// ── Main Wizard ────────────────────────────────────────────────────────────

interface FlavorTrainingWizardProps {
  onBack: () => void
}

const initialState: WizardState = {
  step: 'coffee',
  coffeeId: null,
  coffeeName: null,
  brewNotes: '',
  l1Selections: [],
  drillIndex: 0,
  leafSelections: [],
}

export default function FlavorTrainingWizard({ onBack }: FlavorTrainingWizardProps) {
  const [state, setState] = useState<WizardState>(initialState)
  const [confirmBack, setConfirmBack] = useState(false)

  // During 'drill': currentL1Node is the active category (l1Selections[drillIndex])
  // During 'transition': drillIndex has been incremented to the upcoming category,
  //   so currentL1Node is the upcoming one (next to drill), and doneL1Node is what just finished
  const currentL1Node = flavorWheel.find(n => n.id === state.l1Selections[state.drillIndex])
  const doneL1Node = flavorWheel.find(n => n.id === state.l1Selections[state.drillIndex - 1])

  function handleDrillDone(leaves: string[]) {
    const newLeaves = [...state.leafSelections, ...leaves]
    const nextIndex = state.drillIndex + 1
    if (nextIndex < state.l1Selections.length) {
      setState(s => ({ ...s, leafSelections: newLeaves, drillIndex: nextIndex, step: 'transition' }))
    } else {
      setState(s => ({ ...s, leafSelections: newLeaves, step: 'review' }))
    }
  }

  function handleBack() {
    const { step } = state
    if (step === 'coffee') {
      onBack()
    } else if (step === 'notes') {
      setState(s => ({ ...s, step: 'coffee' }))
    } else if (step === 'l1-select') {
      setState(s => ({ ...s, step: 'notes' }))
    } else if (step === 'drill' || step === 'transition') {
      setConfirmBack(true)
    }
    // review and done have no standard back
  }

  function resetDrill() {
    setState(s => ({
      ...s,
      l1Selections: [],
      drillIndex: 0,
      leafSelections: [],
      step: 'l1-select',
    }))
    setConfirmBack(false)
  }

  const showBackButton = !(['review', 'done'] as WizardStep[]).includes(state.step)

  if (confirmBack) {
    return (
      <div className="space-y-6 text-center">
        <p className="text-sm font-bold text-zinc-600">
          Going back will reset your flavor selections. Continue?
        </p>
        <div className="flex gap-3">
          <button
            type="button"
            onClick={() => setConfirmBack(false)}
            className="flex-1 py-4 rounded-[2rem] border border-zinc-200 text-[11px] font-black uppercase tracking-[0.25em] text-zinc-500 hover:bg-zinc-50 transition-all"
          >
            Stay Here
          </button>
          <button
            type="button"
            onClick={resetDrill}
            className="flex-1 py-4 bg-zinc-900 text-white rounded-[2rem] text-[11px] font-black uppercase tracking-[0.25em] hover:bg-zinc-700 transition-all"
          >
            Reset Selections
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-8">
      {/* Back button */}
      {showBackButton && (
        <button
          type="button"
          onClick={handleBack}
          className="inline-flex items-center gap-2 text-[11px] font-black uppercase tracking-[0.2em] text-zinc-500 hover:text-zinc-900 transition-colors group"
        >
          <ArrowLeft size={14} className="group-hover:-translate-x-1 transition-transform" />
          Back
        </button>
      )}

      {/* ── Coffee selection ── */}
      {state.step === 'coffee' && (
        <div className="space-y-8">
          <header className="text-center">
            <h2 className="text-4xl font-black italic uppercase tracking-tighter text-zinc-900">
              Which Coffee?
            </h2>
            <p className="mt-2 text-[11px] font-bold uppercase tracking-[0.25em] text-zinc-500">
              Search your previous entries
            </p>
          </header>
          <CoffeeSearch
            side="A"
            name="flavor_coffee_picker"
            onSelect={c => setState(s => ({
              ...s,
              coffeeId: c?.id ?? null,
              coffeeName: c ? `${c.coffee_name ?? ''} ${c.roaster_name ?? ''}`.trim() : null,
            }))}
          />
          <div className="flex flex-col gap-3">
            <button
              type="button"
              onClick={() => setState(s => ({ ...s, step: 'notes' }))}
              disabled={!state.coffeeId}
              className="w-full flex items-center justify-center gap-2 py-5 bg-zinc-900 text-white rounded-[2rem] text-[11px] font-black uppercase tracking-[0.3em] hover:bg-zinc-800 transition-all active:scale-[0.99] disabled:opacity-40 shadow-xl"
            >
              Continue
              <ArrowRight size={16} strokeWidth={3} />
            </button>
            <button
              type="button"
              onClick={() => setState(s => ({ ...s, coffeeId: null, coffeeName: null, step: 'notes' }))}
              className="text-center text-[11px] font-black uppercase tracking-[0.2em] text-zinc-500 hover:text-zinc-600 transition-colors py-2"
            >
              Skip — coffee not in my log
            </button>
          </div>
        </div>
      )}

      {/* ── Brew notes ── */}
      {state.step === 'notes' && (
        <div className="space-y-8">
          <header className="text-center">
            <h2 className="text-4xl font-black italic uppercase tracking-tighter text-zinc-900">
              Brew Notes
            </h2>
            <p className="mt-2 text-[11px] font-bold uppercase tracking-[0.25em] text-zinc-500">
              Optional — capture dose, grind, variables
            </p>
          </header>
          <Textarea
            placeholder="20g / 300ml / 93°C / 3:20 / medium-fine..."
            value={state.brewNotes}
            maxLength={1000}
            onChange={e => setState(s => ({ ...s, brewNotes: e.target.value }))}
            className="placeholder:text-zinc-600 min-h-[180px] rounded-[1.5rem] border-zinc-100 bg-zinc-50 p-5 font-medium text-sm focus:ring-2 focus:ring-zinc-900 outline-none resize-none shadow-inner"
          />
          <button
            type="button"
            onClick={() => setState(s => ({ ...s, step: 'l1-select' }))}
            className="w-full flex items-center justify-center gap-2 py-5 bg-zinc-900 text-white rounded-[2rem] text-[11px] font-black uppercase tracking-[0.3em] hover:bg-zinc-800 transition-all active:scale-[0.99] shadow-xl"
          >
            Continue to Flavors
            <ArrowRight size={16} strokeWidth={3} />
          </button>
        </div>
      )}

      {/* ── L1 category selection ── */}
      {state.step === 'l1-select' && (
        <LevelOneSelector
          selected={state.l1Selections}
          onToggle={id =>
            setState(s => ({
              ...s,
              l1Selections: s.l1Selections.includes(id)
                ? s.l1Selections.filter(x => x !== id)
                : [...s.l1Selections, id],
            }))
          }
          onContinue={() => setState(s => ({ ...s, drillIndex: 0, leafSelections: [], step: 'drill' }))}
        />
      )}

      {/* ── Drill ── */}
      {state.step === 'drill' && currentL1Node && (
        <CategoryDrillDown
          key={`${currentL1Node.id}-${state.drillIndex}`}
          l1Node={currentL1Node}
          overallProgress={{ current: state.drillIndex + 1, total: state.l1Selections.length }}
          onDone={handleDrillDone}
        />
      )}

      {/* ── Transition ── */}
      {state.step === 'transition' && currentL1Node && (
        <CategoryTransition
          doneLabel={doneL1Node?.label ?? ''}
          nextLabel={currentL1Node.label}
          onContinue={() => setState(s => ({ ...s, step: 'drill' }))}
        />
      )}

      {/* ── Review ── */}
      {state.step === 'review' && (
        <FlavorReview
          flavors={state.leafSelections}
          coffeeName={state.coffeeName}
          brewNotes={state.brewNotes}
          coffeeId={state.coffeeId}
          onEdit={() =>
            setState(s => ({
              ...s,
              l1Selections: [],
              drillIndex: 0,
              leafSelections: [],
              step: 'l1-select',
            }))
          }
          onSaved={() => setState(s => ({ ...s, step: 'done' }))}
        />
      )}

      {/* ── Done ── */}
      {state.step === 'done' && (
        <div className="space-y-8 text-center">
          <div className="inline-flex items-center justify-center w-20 h-20 bg-zinc-900 rounded-[2rem] text-white shadow-xl">
            <CheckCircle2 size={36} />
          </div>
          <div className="space-y-3">
            <h2 className="text-4xl font-black italic uppercase tracking-tighter text-zinc-900">
              Session Saved
            </h2>
            {state.coffeeName && (
              <p className="text-[11px] font-bold uppercase tracking-widest text-zinc-500">
                {state.coffeeName}
              </p>
            )}
            <div className="flex flex-wrap gap-2 justify-center mt-4">
              {state.leafSelections.map((f, i) => (
                <span
                  key={i}
                  className="rounded-full px-3 py-1.5 text-[11px] font-black uppercase tracking-wider bg-zinc-100 text-zinc-700"
                >
                  {f}
                </span>
              ))}
            </div>
          </div>
          <button
            type="button"
            onClick={onBack}
            className="w-full py-5 rounded-[2rem] border border-zinc-200 text-[11px] font-black uppercase tracking-[0.25em] text-zinc-500 hover:bg-zinc-50 transition-all"
          >
            Return to Training
          </button>
        </div>
      )}
    </div>
  )
}
