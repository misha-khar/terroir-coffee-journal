'use client'

import { useState } from 'react'
import ReactMarkdown from 'react-markdown'
import { formatDistanceToNow } from 'date-fns'
import { analyzePalateMetrics, submitSupportRequest } from '@/app/actions'
import { Sparkles, Loader2, Wand2, Lock, Clock, Send, RotateCcw } from 'lucide-react'

interface RecommendationEngineProps {
  user: any;
  initialInsight?: string | null;
  initialDate?: string | null;
}

export default function RecommendationEngine({ user, initialInsight, initialDate }: RecommendationEngineProps) {
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [requestSent, setRequestSent] = useState(false)
  
  const [insight, setInsight] = useState<string | null>(initialInsight || null)
  const [generatedAt, setGeneratedAt] = useState<string | null>(initialDate || null)

  const hasAccess = user?.user_metadata?.is_tester === true;

  async function handleGenerate() {
    setLoading(true);
    setError(null);
    const res = await analyzePalateMetrics();
    if (res.error) setError(res.error);
    else if (res.analysis) {
      setInsight(res.analysis);
      setGeneratedAt(new Date().toISOString());
    }
    setLoading(false);
  }

  if (!hasAccess) {
    return (
      <div className="p-12 bg-zinc-50 border border-zinc-100 border-dashed rounded-[3rem] text-center space-y-6">
        <Lock className="mx-auto text-zinc-200" size={48} />
        <div className="space-y-1">
          <h3 className="text-2xl font-black italic uppercase tracking-tighter text-zinc-400">Restricted Access</h3>
          <p className="text-[10px] font-black uppercase tracking-widest text-zinc-300 max-w-xs mx-auto">AI Recommendations are currently in private beta.</p>
        </div>
        <button 
          onClick={async () => {
            setLoading(true);
            const fd = new FormData();
            fd.append('type', 'Access Request: My Recs');
            fd.append('description', `${user.email} is requesting AI access.`);
            await submitSupportRequest(fd);
            setRequestSent(true);
            setLoading(false);
          }}
          disabled={loading || requestSent}
          className="flex items-center gap-3 mx-auto px-10 py-4 bg-white border border-zinc-200 rounded-2xl text-[10px] font-black uppercase tracking-[0.2em] hover:bg-zinc-900 hover:text-white transition-all disabled:opacity-50"
        >
          {loading ? "Transmitting..." : requestSent ? "Request Logged" : "Request Access"}
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <button 
        onClick={handleGenerate}
        disabled={loading}
        className="group w-full py-14 bg-zinc-900 rounded-[3rem] text-white flex flex-col items-center justify-center gap-4 hover:bg-black transition-all shadow-2xl disabled:opacity-50"
      >
        {loading ? <Loader2 className="animate-spin text-zinc-700" size={40} /> : <Wand2 className="text-zinc-700 group-hover:text-white transition-colors" size={40} />}
        <div className="text-center">
          <span className="block text-[9px] font-black uppercase tracking-[0.4em] text-zinc-500 mb-1">Intelligence</span>
          <h3 className="text-3xl font-black italic uppercase tracking-tighter">
            {insight ? "Recalibrate Recs" : "Generate My Recs"}
          </h3>
        </div>
      </button>

      {insight && (
        <div className="p-10 bg-white border border-zinc-100 rounded-[3rem] shadow-sm animate-in fade-in slide-in-from-bottom-6 duration-1000">
          <div className="flex items-center justify-between mb-10 border-b border-zinc-50 pb-8">
            <div className="space-y-1">
                <span className="text-[10px] font-black uppercase tracking-widest text-zinc-900 italic flex items-center gap-2">
                    <Sparkles size={14} />
                    Active Curation Model
                </span>
                {generatedAt && (
                    <div className="flex items-center gap-1.5 text-[8px] font-black uppercase tracking-widest text-zinc-300">
                        <Clock size={10} />
                        Analyzed {formatDistanceToNow(new Date(generatedAt))} ago
                    </div>
                )}
            </div>
          </div>

          <div className="prose prose-zinc prose-sm max-w-none 
            prose-headings:text-zinc-900 prose-headings:italic prose-headings:uppercase prose-headings:tracking-tighter prose-headings:font-black
            prose-p:text-zinc-600 prose-p:leading-relaxed
            prose-strong:text-zinc-900 prose-strong:font-black">
            <ReactMarkdown>{insight}</ReactMarkdown>
          </div>
        </div>
      )}

      {error && <p className="text-center text-[10px] font-black uppercase text-red-400 animate-pulse">{error}</p>}
    </div>
  )
}