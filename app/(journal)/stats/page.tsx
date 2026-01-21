import { createClient } from '@/lib/supabase/server'
import Link from 'next/link'
import { 
  ArrowLeft, BarChart3, Globe, 
  Beaker, Tag, Coffee, Activity 
} from 'lucide-react'
import PalateWheel from '@/components/PalateWheel'
import { SCA_FLAVOR_MAP } from '@/lib/coffee-data'

export default async function StatsPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  
  // Ensure user is authenticated
  if (!user) return null;

  // FIX: Added .eq('user_id', user.id) to scope statistics to your archive
  const { data: logs } = await supabase
    .from('coffee_entries')
    .select('*')
    .eq('user_id', user.id)
    .order('logged_at', { ascending: false })

  const totalLogs = logs?.length || 0

  // Aggregation Containers
  const originCounts: Record<string, number> = {}
  const processCounts: Record<string, number> = {}
  const varietyCounts: Record<string, number> = {}
  const flavorCounts: Record<string, number> = {}
  const categoryScores: Record<string, { score: number, color: string, notes: Set<string> }> = {}

  logs?.forEach(log => {
    // 1. Geography
    originCounts[log.origin_country] = (originCounts[log.origin_country] || 0) + 1
    
    // 2. Processing
    const p = log.metadata?.process
    if (p) processCounts[p] = (processCounts[p] || 0) + 1
    
    // 3. Variety
    const v = log.metadata?.variety
    if (v) varietyCounts[v] = (varietyCounts[v] || 0) + 1

    // 4. Flavor Nuance (SCA Filtering & Weighting)
    log.flavor_notes.forEach((note: string) => {
      // General frequency for the "Top Flavor" tile
      flavorCounts[note] = (flavorCounts[note] || 0) + 1
      
      // SCA Classification for the Visualization
      const scaInfo = SCA_FLAVOR_MAP[note]
      if (scaInfo) {
        if (!categoryScores[scaInfo.category]) {
          categoryScores[scaInfo.category] = { 
            score: 0, 
            color: scaInfo.color, 
            notes: new Set() 
          }
        }
        // Weight: higher ratings expand the segment size
        categoryScores[scaInfo.category].score += (log.rating || 5)
        categoryScores[scaInfo.category].notes.add(note)
      }
    })
  })

  // Sort and pick top metrics
  const topOrigin = Object.entries(originCounts).sort((a, b) => b[1] - a[1])[0]
  const topProcess = Object.entries(processCounts).sort((a, b) => b[1] - a[1])[0]
  const topVariety = Object.entries(varietyCounts).sort((a, b) => b[1] - a[1])[0]
  const topFlavor = Object.entries(flavorCounts).sort((a, b) => b[1] - a[1])[0]

  // Prepare data for the Interactive Wheel
  const wheelData = Object.entries(categoryScores).map(([category, data]) => ({
    category,
    color: data.color,
    score: data.score,
    notes: Array.from(data.notes)
  }))

  return (
    <div className="min-h-screen bg-[#FAFAFA] text-zinc-900 font-sans pb-20 selection:bg-zinc-900 selection:text-white">
      <nav className="sticky top-0 z-40 bg-white/80 backdrop-blur-xl border-b border-zinc-100 px-6 py-5">
        <div className="mx-auto max-w-2xl flex items-center justify-between">
          <Link 
            href="/dashboard" 
            className="group flex items-center gap-3 bg-white border border-zinc-200 px-5 py-2.5 rounded-2xl hover:bg-zinc-900 hover:border-zinc-900 transition-all shadow-sm active:scale-95"
          >
            <ArrowLeft size={18} strokeWidth={3} className="text-zinc-400 group-hover:text-white transition-colors" />
            <span className="text-[10px] font-black uppercase tracking-[0.2em] text-zinc-900 group-hover:text-white transition-colors">Hub</span>
          </Link>
          <div className="flex items-center gap-2 text-zinc-300">
            <Activity size={14} />
            <span className="text-[10px] font-black uppercase tracking-[0.3em] italic">Archive Analysis</span>
          </div>
        </div>
      </nav>

      <main className="mx-auto max-w-2xl px-6 py-12 md:py-24">
        <header className="mb-16 space-y-4">
          <h1 className="text-6xl md:text-8xl font-black italic uppercase tracking-tighter leading-[0.85]">
            Archive<br />Insights
          </h1>
          <p className="text-zinc-400 text-[10px] font-black uppercase tracking-[0.4em] italic">A summary of your logged coffee attributes</p>
        </header>

        <section className="flex flex-col gap-6">
          {/* INTERACTIVE VISUALIZATION */}
          <div className="p-10 bg-white border border-zinc-100 rounded-[3rem] shadow-sm">
            <div className="flex justify-between items-center mb-4">
              <span className="text-[9px] font-black uppercase tracking-widest text-zinc-300 italic flex items-center gap-2">
                <div className="h-1.5 w-1.5 bg-red-500 rounded-full animate-pulse" />
                Flavor Profile (SCA Weighted)
              </span>
            </div>
            <PalateWheel data={wheelData} />
            <div className="mt-8 space-y-2 text-center">
              <p className="text-[10px] font-bold uppercase tracking-widest text-zinc-300 max-w-xs mx-auto leading-relaxed">
                Segments are weighted by the ratings of your discovered coffees.
              </p>
            </div>
          </div>

          {/* TOTAL LOGS HERO */}
          <div className="p-10 bg-white border border-zinc-100 rounded-[3rem] shadow-sm flex flex-col gap-8">
            <div className="flex justify-between items-start">
              <div className="h-12 w-12 bg-zinc-900 rounded-2xl flex items-center justify-center text-white">
                <BarChart3 size={24} />
              </div>
              <span className="text-[10px] font-black uppercase tracking-widest text-zinc-300 italic">Total Records</span>
            </div>
            <div>
              <span className="text-6xl md:text-8xl font-black italic uppercase tracking-tighter text-zinc-900">
                {totalLogs}
              </span>
              <p className="text-[10px] font-black uppercase tracking-[0.4em] text-zinc-400 mt-2">
                Coffees documented in your journal
              </p>
            </div>
          </div>

          {/* ATTRIBUTE GRID */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Preferred Regions */}
            <div className="p-8 bg-white border border-zinc-100 rounded-[2.5rem] shadow-sm flex flex-col gap-6 transition-all hover:border-zinc-200">
               <div className="flex items-center gap-3 text-zinc-300">
                 <Globe size={16} />
                 <span className="text-[9px] font-black uppercase tracking-widest">Preferred Regions</span>
               </div>
               <div>
                 <span className="text-2xl font-black italic uppercase tracking-tighter text-zinc-900">
                   {topOrigin ? topOrigin[0] : 'None logged'}
                 </span>
                 <p className="text-[8px] font-black uppercase tracking-[0.3em] text-zinc-400 mt-1">
                   {topOrigin ? `Appears in ${topOrigin[1]} of your logs` : 'Explore more regions to see trends'}
                 </p>
               </div>
            </div>

            {/* Preparation Style */}
            <div className="p-8 bg-zinc-900 text-white rounded-[2.5rem] shadow-xl flex flex-col gap-6 transition-all hover:scale-[1.02]">
               <div className="flex items-center gap-3 text-zinc-500">
                 <Beaker size={16} />
                 <span className="text-[9px] font-black uppercase tracking-widest">Preparation Style</span>
               </div>
               <div>
                 <span className="text-2xl font-black italic uppercase tracking-tighter">
                   {topProcess ? topProcess[0] : 'None logged'}
                 </span>
                 <p className="text-[8px] font-black uppercase tracking-[0.3em] text-zinc-500 mt-1">
                   The processing method recorded most often
                 </p>
               </div>
            </div>

            {/* Common Bag Notes */}
            <div className="p-8 bg-white border border-zinc-100 rounded-[2.5rem] shadow-sm flex flex-col gap-6">
               <div className="flex items-center gap-3 text-zinc-300">
                 <Tag size={16} />
                 <span className="text-[9px] font-black uppercase tracking-widest">Common Bag Notes</span>
               </div>
               <div>
                 <span className="text-2xl font-black italic uppercase tracking-tighter text-zinc-900">
                   {topFlavor ? topFlavor[0] : 'None logged'}
                 </span>
                 <p className="text-[8px] font-black uppercase tracking-[0.3em] text-zinc-400 mt-1">
                   A flavor nuance frequently noted by roasters
                 </p>
               </div>
            </div>

            {/* Common Bean Types */}
            <div className="p-8 bg-white border border-zinc-100 rounded-[2.5rem] shadow-sm flex flex-col gap-6">
               <div className="flex items-center gap-3 text-zinc-300">
                 <Coffee size={16} />
                 <span className="text-[9px] font-black uppercase tracking-widest">Common Bean Types</span>
               </div>
               <div>
                 <span className="text-2xl font-black italic uppercase tracking-tighter text-zinc-900">
                   {topVariety ? topVariety[0] : 'None logged'}
                 </span>
                 <p className="text-[8px] font-black uppercase tracking-[0.3em] text-zinc-400 mt-1">
                   The botanical variety you record most often
                 </p>
               </div>
            </div>
          </div>

        <footer className="mt-12 p-10 bg-zinc-50 border border-zinc-100 rounded-[3rem] border-dashed flex flex-col items-center justify-center py-12 text-center">
          <Activity className="text-zinc-200 mb-4" size={32} />
          <p className="text-[10px] font-black uppercase tracking-[0.4em] text-zinc-300 italic max-w-xs leading-relaxed">
            These insights reflect the official attributes of the coffees you choose to document in your journal.
          </p>
        </footer>
        </section>
      </main>
    </div>
  )
}