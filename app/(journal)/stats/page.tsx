import { createClient } from '@/lib/supabase/server'
import Link from 'next/link'
import { 
  ArrowLeft, BarChart3, Globe, 
  Beaker, Tag, Coffee, Activity 
} from 'lucide-react'
import PalateWheel from '@/components/PalateWheel'
import WorldMap from '@/components/WorldMap'
import { SCA_FLAVOR_MAP } from '@/lib/coffee-data'
import { resolveCountryId } from '@/lib/world-map'

export default async function StatsPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  
  if (!user) return null;

  const { data: logs } = await supabase
    .from('coffee_entries')
    .select('*')
    .eq('user_id', user.id)
    .order('logged_at', { ascending: false })

  const totalLogs = logs?.length || 0

  const originCounts: Record<string, number> = {}
  const processCounts: Record<string, number> = {}
  const varietyCounts: Record<string, number> = {}
  const flavorCounts: Record<string, number> = {}
  const categoryScores: Record<string, { score: number, color: string, notes: Set<string> }> = {}

  // origin_country/process/variety can be comma-joined multi-select strings —
  // split so each value is counted individually rather than as one combined key.
  const splitValues = (value: string | null | undefined) =>
    (value || '').split(',').map(v => v.trim()).filter(Boolean)

  logs?.forEach(log => {
    splitValues(log.origin_country).forEach((origin: string) => {
      originCounts[origin] = (originCounts[origin] || 0) + 1
    })

    splitValues(log.metadata?.process).forEach((p: string) => {
      processCounts[p] = (processCounts[p] || 0) + 1
    })

    splitValues(log.metadata?.variety).forEach((v: string) => {
      varietyCounts[v] = (varietyCounts[v] || 0) + 1
    })

    ;(log.flavor_notes || []).forEach((note: string) => {
      flavorCounts[note] = (flavorCounts[note] || 0) + 1
      const scaInfo = SCA_FLAVOR_MAP[note]
      if (scaInfo) {
        if (!categoryScores[scaInfo.category]) {
          categoryScores[scaInfo.category] = { 
            score: 0, 
            color: scaInfo.color, 
            notes: new Set() 
          }
        }
        categoryScores[scaInfo.category].score += (log.rating || 5)
        categoryScores[scaInfo.category].notes.add(note)
      }
    })
  })

  const topOrigin = Object.entries(originCounts).sort((a, b) => b[1] - a[1])[0]
  const topProcess = Object.entries(processCounts).sort((a, b) => b[1] - a[1])[0]
  const topVariety = Object.entries(varietyCounts).sort((a, b) => b[1] - a[1])[0]
  const topFlavor = Object.entries(flavorCounts).sort((a, b) => b[1] - a[1])[0]

  const wheelData = Object.entries(categoryScores).map(([category, data]) => ({
    category,
    color: data.color,
    score: data.score,
    notes: Array.from(data.notes)
  }))

  // Resolve each logged origin string to a map country id, merging any that resolve
  // to the same country (e.g. "USA" and "United States" logged separately).
  const mapCountryCounts: Record<string, number> = {}
  Object.entries(originCounts).forEach(([origin, count]) => {
    const countryId = resolveCountryId(origin)
    if (countryId) mapCountryCounts[countryId] = (mapCountryCounts[countryId] || 0) + count
  })

  return (
    <div className="min-h-screen bg-background text-foreground transition-colors duration-300 pb-20 selection:bg-primary selection:text-primary-foreground">
      {/* Navigation */}
      <nav className="sticky top-0 z-40 bg-background/80 backdrop-blur-xl border-b border-border px-6 py-5">
        <div className="mx-auto max-w-2xl flex items-center justify-between">
          <Link 
            href="/dashboard" 
            className="group flex items-center gap-3 bg-card border border-border px-5 py-2.5 rounded-2xl hover:bg-primary hover:border-primary transition-all shadow-sm active:scale-95"
          >
            <ArrowLeft size={18} strokeWidth={3} className="text-muted-foreground group-hover:text-primary-foreground transition-colors" />
            <span className="text-[10px] font-black uppercase tracking-[0.2em] group-hover:text-primary-foreground transition-colors">Hub</span>
          </Link>
          <div className="flex items-center gap-2 text-muted-foreground/40">
            <Activity size={14} />
            <span className="text-[10px] font-black uppercase tracking-[0.3em] italic">Archive Analysis</span>
          </div>
        </div>
      </nav>

      <main className="mx-auto max-w-2xl px-6 py-12 md:py-24">
        <header className="mb-16 space-y-4">
          <h1 className="text-6xl md:text-8xl font-black italic uppercase tracking-tighter leading-[0.85] text-foreground">
            Archive<br />Insights
          </h1>
          <p className="text-muted-foreground/60 text-[10px] font-black uppercase tracking-[0.4em] italic">A summary of your logged coffee attributes</p>
        </header>

        <section className="flex flex-col gap-6">
          {/* INTERACTIVE VISUALIZATION */}
          <div className="p-10 bg-card border border-border rounded-[3rem] shadow-sm">
            <div className="flex justify-between items-center mb-10">
              <span className="text-[9px] font-black uppercase tracking-widest text-muted-foreground/60 italic flex items-center gap-2">
                <div className="h-1.5 w-1.5 bg-primary rounded-full animate-pulse" />
                Flavor Profile (SCA Weighted)
              </span>
            </div>
            <PalateWheel data={wheelData} />
            <div className="mt-8 space-y-2 text-center">
              <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground/40 max-w-xs mx-auto leading-relaxed">
                Segments are weighted by the ratings of your discovered coffees.
              </p>
            </div>
          </div>

          {/* ORIGIN MAP */}
          <div className="p-10 bg-card border border-border rounded-[3rem] shadow-sm">
            <div className="flex justify-between items-center mb-10">
              <span className="text-[9px] font-black uppercase tracking-widest text-muted-foreground/60 italic flex items-center gap-2">
                <div className="h-1.5 w-1.5 bg-primary rounded-full animate-pulse" />
                Origin Map
              </span>
            </div>
            <WorldMap countryCounts={mapCountryCounts} />
          </div>

          {/* TOTAL LOGS HERO */}
          <div className="p-10 bg-card border border-border rounded-[3rem] shadow-sm flex flex-col gap-8 transition-all hover:border-primary/20">
            <div className="flex justify-between items-start">
              <div className="h-12 w-12 bg-primary rounded-2xl flex items-center justify-center text-primary-foreground">
                <BarChart3 size={24} />
              </div>
              <span className="text-[10px] font-black uppercase tracking-widest text-muted-foreground/40 italic">Total Records</span>
            </div>
            <div>
              <span className="text-6xl md:text-8xl font-black italic uppercase tracking-tighter text-foreground">
                {totalLogs}
              </span>
              <p className="text-[10px] font-black uppercase tracking-[0.4em] text-muted-foreground/60 mt-2">
                Coffees documented in your journal
              </p>
            </div>
          </div>

          {/* ATTRIBUTE GRID */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            
            {/* Preferred Regions */}
            <div className="p-8 bg-card border border-border rounded-[2.5rem] shadow-sm flex flex-col gap-8 transition-all hover:border-primary/20">
               <div className="flex justify-between items-start">
                 <div className="h-10 w-10 bg-muted rounded-xl flex items-center justify-center text-primary/60">
                   <Globe size={20} />
                 </div>
                 <span className="text-[9px] font-black uppercase tracking-widest text-muted-foreground/40 italic">Origins</span>
               </div>
               <div>
                 <span className="text-2xl font-black italic uppercase tracking-tighter text-foreground">
                   {topOrigin ? topOrigin[0] : 'None logged'}
                 </span>
                 <p className="text-[8px] font-black uppercase tracking-[0.3em] text-muted-foreground/60 mt-1">
                   {topOrigin ? `Appears in ${topOrigin[1]} of your logs` : 'Explore more regions'}
                 </p>
               </div>
            </div>

            {/* Preparation Style */}
            <div className="p-8 bg-card border border-border rounded-[2.5rem] shadow-sm flex flex-col gap-8 transition-all hover:border-primary/20">
               <div className="flex justify-between items-start">
                 <div className="h-10 w-10 bg-muted rounded-xl flex items-center justify-center text-primary/60">
                   <Beaker size={20} />
                 </div>
                 <span className="text-[9px] font-black uppercase tracking-widest text-muted-foreground/40 italic">Process</span>
               </div>
               <div>
                 <span className="text-2xl font-black italic uppercase tracking-tighter text-foreground">
                   {topProcess ? topProcess[0] : 'None logged'}
                 </span>
                 <p className="text-[8px] font-black uppercase tracking-[0.3em] text-muted-foreground/60 mt-1">
                   {topProcess ? `Top method used across logs` : 'Record processing details'}
                 </p>
               </div>
            </div>

            {/* Common Bag Notes */}
            <div className="p-8 bg-card border border-border rounded-[2.5rem] shadow-sm flex flex-col gap-8 transition-all hover:border-primary/20">
               <div className="flex justify-between items-start">
                 <div className="h-10 w-10 bg-muted rounded-xl flex items-center justify-center text-primary/60">
                   <Tag size={20} />
                 </div>
                 <span className="text-[9px] font-black uppercase tracking-widest text-muted-foreground/40 italic">Nuance</span>
               </div>
               <div>
                 <span className="text-2xl font-black italic uppercase tracking-tighter text-foreground">
                   {topFlavor ? topFlavor[0] : 'None logged'}
                 </span>
                 <p className="text-[8px] font-black uppercase tracking-[0.3em] text-muted-foreground/60 mt-1">
                   {topFlavor ? `Frequently noted by roasters` : 'Track more flavor notes'}
                 </p>
               </div>
            </div>

            {/* Common Bean Types */}
            <div className="p-8 bg-card border border-border rounded-[2.5rem] shadow-sm flex flex-col gap-8 transition-all hover:border-primary/20">
               <div className="flex justify-between items-start">
                 <div className="h-10 w-10 bg-muted rounded-xl flex items-center justify-center text-primary/60">
                   <Coffee size={20} />
                 </div>
                 <span className="text-[9px] font-black uppercase tracking-widest text-muted-foreground/40 italic">Varieties</span>
               </div>
               <div>
                 <span className="text-2xl font-black italic uppercase tracking-tighter text-foreground">
                   {topVariety ? topVariety[0] : 'None logged'}
                 </span>
                 <p className="text-[8px] font-black uppercase tracking-[0.3em] text-muted-foreground/60 mt-1">
                   {topVariety ? ` botanical variety recorded` : 'Document more bean types'}
                 </p>
               </div>
            </div>
          </div>

        <footer className="mt-12 p-10 bg-muted border border-border rounded-[3rem] border-dashed flex flex-col items-center justify-center py-12 text-center">
          <Activity className="text-muted-foreground/20 mb-4" size={32} />
          <p className="text-[10px] font-black uppercase tracking-[0.4em] text-muted-foreground/40 italic max-w-xs leading-relaxed">
            These insights reflect the official attributes of the coffees you choose to document in your journal.
          </p>
        </footer>
        </section>
      </main>
    </div>
  )
}