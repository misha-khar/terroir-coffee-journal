'use client'

import { useState } from 'react'
import ReactMarkdown from 'react-markdown'
import { formatDistanceToNow } from 'date-fns'
import { executeAIRequest, submitSupportRequest } from '@/app/actions'
import { Sparkles, Loader2, BrainCircuit, Lock, Clock, ChevronRight } from 'lucide-react'

// Define a strict interface for the insight to prevent 'any' leakage
interface InsightData {
  content: string;
  generated_at: string;
}

export default function AIInsights({ 
  user, 
  initialInsight 
}: { 
  user: any, 
  // We define the prop to allow the object, null, or undefined
  initialInsight?: InsightData | null 
}) {
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [curationType, setCurationType] = useState('palate-analysis')
  
  // 1. INITIALIZATION FIX: Force null if undefined
  const [insight, setInsight] = useState<string | null>(initialInsight?.content ?? null)
  const [generatedAt, setGeneratedAt] = useState<string | null>(initialInsight?.generated_at ?? null)

  const hasAccess = user?.user_metadata?.is_tester === true;

  async function handleAnalyze() {
    setLoading(true);
    setError(null);
    
    const res = await executeAIRequest(curationType);
    
    if (res.error) {
      setError(res.error);
    } else if (res.analysis) {
      // 2. SETTER FIX: Ensure the values being set match <string | null>
      // We use '?? null' here too just in case the action returns undefined
      setInsight(res.analysis ?? null);
      setGeneratedAt(res.generatedAt ?? null);
    }
    setLoading(false);
  }

  if (!hasAccess) {
    return (
      <div className="p-10 bg-muted/20 border border-border border-dashed rounded-[3rem] text-center space-y-6">
        <Lock className="mx-auto text-muted-foreground/20" size={40} />
        <div className="space-y-1">
          <h3 className="text-xl font-black italic uppercase tracking-tighter text-muted-foreground/40">Intelligence Restricted</h3>
          <p className="text-[10px] font-black uppercase tracking-widest text-muted-foreground/30">Request entry to the AI sensory cohort</p>
        </div>
        <button 
          onClick={async () => {
            const fd = new FormData();
            fd.append('description', `${user.email} is requesting AI access.`);
            await submitSupportRequest(fd);
            alert("Archive Request Received.");
          }}
          className="flex items-center gap-3 mx-auto px-8 py-4 bg-card border border-border rounded-2xl text-[10px] font-black uppercase tracking-[0.2em] text-foreground hover:bg-primary hover:text-primary-foreground transition-all shadow-sm"
        >
          <Sparkles size={14} />
          Apply for Access
        </button>
      </div>
    );
  }

  return (
    <div className="w-full space-y-6">
      <div className="flex flex-col md:flex-row gap-4">
        {/* Engine Selection */}
        <select 
          value={curationType}
          onChange={(e) => setCurationType(e.target.value)}
          className="bg-card border border-border rounded-[2rem] px-8 py-4 text-[10px] font-black uppercase tracking-widest outline-none focus:ring-2 focus:ring-primary/20 transition-all text-foreground"
        >
          <option value="palate-analysis">Palate Analysis</option>
          <option value="bean-recommendation">Bean Curation</option>
        </select>

        {/* Intelligence Trigger */}
        <button 
          onClick={handleAnalyze}
          disabled={loading}
          className="flex-1 group relative overflow-hidden py-10 bg-primary rounded-[3rem] text-primary-foreground flex flex-col items-center justify-center gap-2 hover:opacity-95 transition-all active:scale-[0.98] disabled:opacity-50 shadow-xl"
        >
          {loading ? (
            <Loader2 className="animate-spin opacity-40" size={32} />
          ) : (
            <BrainCircuit className="opacity-30 group-hover:opacity-100 transition-opacity" size={32} />
          )}
          <div className="text-center">
            <span className="block text-[9px] font-black uppercase tracking-[0.4em] opacity-40 mb-1 italic">Terroir Intelligence</span>
            <h3 className="text-2xl font-black italic uppercase tracking-tighter flex items-center gap-3 justify-center">
              {insight ? "Recalibrate Engine" : "Execute Analysis"}
              <ChevronRight size={20} className="group-hover:translate-x-1 transition-transform" />
            </h3>
          </div>
        </button>
      </div>

      {insight && (
        <div className="p-10 bg-card border border-border rounded-[3.5rem] shadow-sm animate-in fade-in slide-in-from-bottom-4 duration-700">
          <div className="flex flex-col md:flex-row md:items-center justify-between mb-10 gap-4 border-b border-border pb-8">
            <div className="space-y-1">
                <span className="text-[10px] font-black uppercase tracking-[0.2em] text-foreground italic flex items-center gap-2">
                    <Sparkles size={14} className="text-primary fill-current" />
                    Sensory Archive / {curationType.replace('-', ' ')}
                </span>
                {generatedAt && (
                    <div className="flex items-center gap-1.5 text-[9px] font-black uppercase tracking-widest text-muted-foreground/40">
                        <Clock size={12} />
                        Documented {formatDistanceToNow(new Date(generatedAt))} ago
                    </div>
                )}
            </div>
          </div>

          <article className="prose prose-sm max-w-none 
            text-foreground/80
            prose-headings:text-foreground prose-headings:italic prose-headings:uppercase prose-headings:tracking-tighter prose-headings:font-black
            prose-p:leading-relaxed prose-p:text-base
            prose-strong:text-foreground prose-strong:font-black
            prose-blockquote:border-l-primary prose-blockquote:italic prose-blockquote:text-muted-foreground prose-blockquote:bg-muted/10 prose-blockquote:py-2 prose-blockquote:rounded-r-xl
            prose-li:text-foreground/70">
            <ReactMarkdown skipHtml>{insight}</ReactMarkdown>
          </article>
        </div>
      )}
      
      {error && (
        <div className="p-6 bg-destructive/5 rounded-3xl border border-destructive/10 animate-pulse">
            <p className="text-center text-[10px] font-black uppercase tracking-widest text-destructive">{error}</p>
        </div>
      )}
    </div>
  )
}