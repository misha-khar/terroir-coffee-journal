'use client'

import { useState } from 'react'
import ReactMarkdown from 'react-markdown'
import { formatDistanceToNow } from 'date-fns'
import { executeAIRequest, submitSupportRequest } from '@/app/actions'
import { Sparkles, Loader2, Wand2, Lock, Clock, ChevronDown, Coffee, Beaker, BarChart } from 'lucide-react'

const CURATION_MODES = [
  {
    id: 'palate-analysis',
    label: 'Palate/Preference Analysis',
    description: 'Analyze your signature flavor profile.',
    icon: <BarChart size={14} />,
  },
  {
    id: 'drink-recommendation',
    label: 'Drink Suggestion',
    description: 'Next-step brewing and cafe orders.',
    icon: <Beaker size={14} />,
  },
  {
    id: 'bean-recommendation',
    label: 'Bean Curation',
    description: 'Identify your next whole-bean purchase.',
    icon: <Coffee size={14} />,
  },
]

type InsightEntry = { content: string; generated_at: string }
type InsightMap = Record<string, InsightEntry>

interface RecommendationEngineProps {
  isTester: boolean
  initialInsights: InsightMap
}

export default function RecommendationEngine({ isTester, initialInsights }: RecommendationEngineProps) {
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [requestSent, setRequestSent] = useState(false)
  const [selectedMode, setSelectedMode] = useState(CURATION_MODES[0].id)
  // Per-mode insight map — pre-seeded from server fetch
  const [insights, setInsights] = useState<InsightMap>(initialInsights)

  const currentInsight = insights[selectedMode] ?? null

  async function handleGenerate() {
    setLoading(true)
    setError(null)
    const res = await executeAIRequest(selectedMode)
    if (res.error) {
      setError(res.error)
    } else if (res.analysis && res.generatedAt) {
      setInsights(prev => ({
        ...prev,
        [selectedMode]: { content: res.analysis!, generated_at: res.generatedAt! },
      }))
    }
    setLoading(false)
  }

  if (!isTester) {
    return (
      <div className="p-12 bg-muted border border-border border-dashed rounded-[3rem] text-center space-y-6">
        <Lock className="mx-auto text-muted-foreground/20" size={48} />
        <div className="space-y-1">
          <h3 className="text-2xl font-black italic uppercase tracking-tighter text-muted-foreground/60">Restricted Access</h3>
          <p className="text-[10px] font-black uppercase tracking-widest text-muted-foreground/40 max-w-xs mx-auto">AI Curation is currently in private beta.</p>
        </div>
        <button
          onClick={async () => {
            setLoading(true)
            const fd = new FormData()
            fd.append('type', 'Access Request: My Recs')
            fd.append('description', 'User is requesting AI access.')
            await submitSupportRequest(fd)
            setRequestSent(true)
            setLoading(false)
          }}
          disabled={loading || requestSent}
          className="flex items-center gap-3 mx-auto px-10 py-4 bg-card border border-border rounded-2xl text-[10px] font-black uppercase tracking-[0.2em] hover:bg-primary hover:text-primary-foreground transition-all disabled:opacity-50"
        >
          {loading ? 'Transmitting...' : requestSent ? 'Request Logged' : 'Request Access'}
        </button>
      </div>
    )
  }

  return (
    <div className="space-y-8 transition-colors duration-300">
      {/* Mode selector + generate button */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="relative group">
          <label className="text-[9px] font-black uppercase tracking-[0.3em] text-muted-foreground/60 ml-4 mb-2 block italic">Curation Mode</label>
          <div className="relative">
            <select
              value={selectedMode}
              onChange={e => { setSelectedMode(e.target.value); setError(null) }}
              className="w-full appearance-none bg-card border border-border px-6 py-5 rounded-[2rem] text-xs font-black uppercase tracking-widest outline-none focus:border-primary transition-all cursor-pointer text-foreground"
            >
              {CURATION_MODES.map(mode => (
                <option key={mode.id} value={mode.id} className="bg-card text-foreground">
                  {mode.label}
                </option>
              ))}
            </select>
            <ChevronDown className="absolute right-6 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none" size={16} />
          </div>
        </div>

        <button
          onClick={handleGenerate}
          disabled={loading}
          className="group w-full bg-primary rounded-[2.5rem] text-primary-foreground flex flex-col items-center justify-center gap-1 hover:opacity-90 transition-all shadow-xl disabled:opacity-50 min-h-[100px]"
        >
          {loading ? (
            <Loader2 className="animate-spin" size={24} />
          ) : (
            <>
              <Wand2 size={24} className="mb-1" />
              <span className="text-[10px] font-black uppercase tracking-tighter">
                {currentInsight ? 'Refresh Analysis' : 'Begin Curation'}
              </span>
            </>
          )}
        </button>
      </div>

      {/* Insight card — shown when a cached result exists for the selected mode */}
      {currentInsight ? (
        <div className="p-10 bg-card border border-border rounded-[3rem] shadow-sm animate-in fade-in slide-in-from-bottom-6 duration-700">
          <div className="flex items-center justify-between mb-10 border-b border-border pb-8">
            <div className="space-y-1">
              <span className="text-[10px] font-black uppercase tracking-widest text-foreground italic flex items-center gap-2">
                <Sparkles size={14} className="text-primary" />
                {CURATION_MODES.find(m => m.id === selectedMode)?.label} Results
              </span>
              <div className="flex items-center gap-1.5 text-[8px] font-black uppercase tracking-widest text-muted-foreground/40">
                <Clock size={10} />
                Generated {formatDistanceToNow(new Date(currentInsight.generated_at))} ago
              </div>
            </div>
          </div>

          <div className="prose prose-sm max-w-none
            prose-headings:text-foreground prose-headings:italic prose-headings:uppercase prose-headings:tracking-tighter prose-headings:font-black
            prose-p:text-muted-foreground prose-p:leading-relaxed
            prose-strong:text-foreground prose-strong:font-black">
            <ReactMarkdown>{currentInsight.content}</ReactMarkdown>
          </div>
        </div>
      ) : (
        /* Empty state — no analysis for this mode yet */
        !loading && (
          <div className="p-8 bg-muted/30 border border-border border-dashed rounded-[3rem] text-center space-y-2">
            <Sparkles className="mx-auto text-muted-foreground/20" size={28} />
            <p className="text-[10px] font-black uppercase tracking-widest text-muted-foreground/40">
              No analysis generated yet for this mode
            </p>
          </div>
        )
      )}

      {error && (
        <p className="text-center text-[10px] font-black uppercase text-red-400 animate-pulse">{error}</p>
      )}
    </div>
  )
}
