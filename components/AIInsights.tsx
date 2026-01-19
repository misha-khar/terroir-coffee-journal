'use client'

import { useState } from 'react'
import ReactMarkdown from 'react-markdown'
import { formatDistanceToNow } from 'date-fns'
import { analyzePalateMetrics, submitSupportRequest } from '@/app/actions'
import { Sparkles, Loader2, BrainCircuit, Lock, Clock, RotateCcw } from 'lucide-react'

export default function AIInsights({ user }: { user: any }) {
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  
  // Persistence state
  const [insight, setInsight] = useState<string | null>(user?.user_metadata?.last_ai_insight || null)
  const [generatedAt, setGeneratedAt] = useState<string | null>(user?.user_metadata?.ai_insight_generated_at || null)

  const hasAccess = user?.user_metadata?.is_tester === true;

  async function handleAnalyze() {
    setLoading(true);
    setError(null);
    const res = await analyzePalateMetrics();
    if (res.error) {
      setError(res.error);
    } else if (res.analysis) {
      setInsight(res.analysis);
      setGeneratedAt(new Date().toISOString());
    }
    setLoading(false);
  }

  if (!hasAccess) {
    return (
      <div className="p-10 bg-zinc-50 border border-zinc-100 border-dashed rounded-[3rem] text-center space-y-6">
        <Lock className="mx-auto text-zinc-200" size={40} />
        <div className="space-y-1">
          <h3 className="text-xl font-black italic uppercase tracking-tighter text-zinc-400">Beta Access Restricted</h3>
          <p className="text-[10px] font-black uppercase tracking-widest text-zinc-300">Request entry to the AI sensory cohort</p>
        </div>
        <button 
          onClick={async () => {
            const fd = new FormData();
            fd.append('type', 'Access Request');
            fd.append('description', `${user.email} is requesting AI access.`);
            await submitSupportRequest(fd);
            alert("Request Received.");
          }}
          className="flex items-center gap-3 mx-auto px-8 py-3 bg-white border border-zinc-200 rounded-2xl text-[10px] font-black uppercase tracking-[0.2em] hover:bg-zinc-900 hover:text-white transition-all"
        >
          <Sparkles size={14} />
          Request Access
        </button>
      </div>
    );
  }

  return (
    <div className="w-full space-y-6">
      <button 
        onClick={handleAnalyze}
        disabled={loading}
        className="group w-full py-10 bg-zinc-900 rounded-[3rem] text-white flex flex-col items-center justify-center gap-4 hover:bg-black transition-all active:scale-[0.98] disabled:opacity-50"
      >
        {loading ? <Loader2 className="animate-spin text-zinc-700" size={32} /> : <BrainCircuit className="text-zinc-700 group-hover:text-white transition-colors" size={32} />}
        <div className="text-center">
          <span className="block text-[9px] font-black uppercase tracking-[0.4em] text-zinc-500 mb-1">Intelligence</span>
          <h3 className="text-2xl font-black italic uppercase tracking-tighter">
            {insight ? "Recalibrate Palate" : "Generate Palate Insights"}
          </h3>
        </div>
      </button>

      {insight && (
        <div className="p-10 bg-white border border-zinc-100 rounded-[3rem] shadow-sm animate-in fade-in duration-700">
          <div className="flex flex-col md:flex-row md:items-center justify-between mb-10 gap-4 border-b border-zinc-50 pb-6">
            <div className="space-y-1">
                <span className="text-[9px] font-black uppercase tracking-widest text-zinc-900 italic flex items-center gap-2">
                    <Sparkles size={12} />
                    Last Sensory Review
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
            prose-strong:text-zinc-900 prose-strong:font-black
            prose-blockquote:border-l-zinc-900 prose-blockquote:italic prose-blockquote:text-zinc-500">
            <ReactMarkdown>{insight}</ReactMarkdown>
          </div>
        </div>
      )}
      
      {error && <p className="text-center text-[10px] font-black uppercase text-red-400 animate-pulse mt-4">{error}</p>}
    </div>
  )
}