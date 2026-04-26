// app/page.tsx
import Link from "next/link";
import AuthButtons from "@/components/AuthButtons";
import { Coffee, Share2, BarChart3, Sparkles, Info } from "lucide-react";
import { redirect } from "next/navigation";

export default async function Home(props: {
  searchParams: Promise<{ message?: string; error?: string; code?: string; next?: string }>
}) {
  const searchParams = await props.searchParams;

  // Supabase sometimes lands the auth callback on the root URL instead of /auth/callback.
  // Forward the code so the exchange route handles it properly.
  if (searchParams.code) {
    const next = searchParams.next ? `&next=${encodeURIComponent(searchParams.next)}` : ''
    redirect(`/auth/callback?code=${encodeURIComponent(searchParams.code)}${next}`)
  }

  return (
    <div className="flex flex-col min-h-[100dvh] bg-background selection:bg-zinc-900 selection:text-white">
      <main className="flex-1">
        <section className="w-full py-20 md:py-32 lg:py-48 border-b">
          <div className="container px-4 md:px-6 mx-auto">
            <div className="flex flex-col items-center space-y-12 text-center">
              
              <div className="space-y-4">
                <div className="flex flex-col items-center">
                  <div className="group relative cursor-help">
                    <h1 className="text-6xl sm:text-8xl md:text-9xl lg:text-[10rem] font-black italic tracking-tighter uppercase leading-none border-b-4 border-transparent hover:border-zinc-100 transition-all">
                      Terroir
                    </h1>
                    <div className="absolute left-1/2 -translate-x-1/2 -top-14 opacity-0 group-hover:opacity-100 transition-all duration-300 bg-zinc-900 text-white text-[10px] md:text-xs py-2.5 px-4 rounded-xl whitespace-nowrap pointer-events-none shadow-2xl z-50">
                      <span className="italic">/ter-wahr/</span> — the unique character given to a coffee by its environment.
                      <div className="absolute -bottom-1 left-1/2 -translate-x-1/2 w-2 h-2 bg-zinc-900 rotate-45" />
                    </div>
                  </div>
                  <h2 className="text-2xl sm:text-3xl md:text-4xl lg:text-5xl font-black uppercase tracking-[0.3em] text-zinc-900 leading-none pt-4">
                    The Coffee Journal
                  </h2>
                </div>
                
                <p className="mx-auto max-w-[500px] md:max-w-[800px] text-muted-foreground text-base md:text-2xl px-4 pt-6 leading-relaxed font-medium">
                  Document your journey through the world of specialty coffee. From origin notes to flavor profiles, keep a permanent record of the beans that define your palate.
                </p>
              </div>
              
              <div className="w-full max-w-[340px] md:max-w-[420px] px-4 pt-4">
                <AuthButtons variant="prominent" searchParams={searchParams} />
              </div>
            </div>
          </div>
        </section>

        {/* Feature Grid: Refocused on Journaling */}
        <section className="w-full py-16 md:py-32 bg-zinc-50/50">
          <div className="container px-4 md:px-6 mx-auto max-w-4xl lg:max-w-6xl">
            <div className="grid gap-12 md:gap-24 grid-cols-2">
              
              <div className="flex flex-col items-center text-center space-y-6">
                <div className="p-4 bg-white rounded-2xl shadow-sm border md:scale-125">
                  <Coffee className="w-6 h-6 md:w-8 md:h-8 text-zinc-800" />
                </div>
                <div className="space-y-2">
                  <h3 className="text-sm md:text-2xl font-black uppercase tracking-tight">Log Every Bag</h3>
                  <p className="text-[11px] md:text-base text-muted-foreground leading-relaxed px-1">
                    Keep a detailed history of roasters, varieties, and processes in one central archive.
                  </p>
                </div>
              </div>

              <div className="flex flex-col items-center text-center space-y-6">
                <div className="p-4 bg-white rounded-2xl shadow-sm border md:scale-125">
                  <Share2 className="w-6 h-6 md:w-8 md:h-8 text-blue-600" />
                </div>
                <div className="space-y-2">
                  <h3 className="text-sm md:text-2xl font-black uppercase tracking-tight">Trade Notes</h3>
                  <p className="text-[11px] md:text-base text-muted-foreground leading-relaxed px-1">
                    Swap your favorite finds with other enthusiasts using private 5-digit entry codes.
                  </p>
                </div>
              </div>

              <div className="flex flex-col items-center text-center space-y-6">
                <div className="p-4 bg-white rounded-2xl shadow-sm border md:scale-125">
                  <BarChart3 className="w-6 h-6 md:w-8 md:h-8 text-green-600" />
                </div>
                <div className="space-y-2">
                  <h3 className="text-sm md:text-2xl font-black uppercase tracking-tight">Palate Patterns</h3>
                  <p className="text-[11px] md:text-base text-muted-foreground leading-relaxed px-1">
                    See how your tastes evolve over time through visual statistics and flavor trends.
                  </p>
                </div>
              </div>

              <div className="flex flex-col items-center text-center space-y-6">
                <div className="p-4 bg-white rounded-2xl shadow-sm border md:scale-125">
                  <Sparkles className="w-6 h-6 md:w-8 md:h-8 text-amber-500" />
                </div>
                <div className="space-y-2">
                  <h3 className="text-sm md:text-2xl font-black uppercase tracking-tight">Taste Wisdom</h3>
                  <p className="text-[11px] md:text-base text-muted-foreground leading-relaxed px-1">
                    Discover new bags you&apos;ll love with opt-in AI suggestions curated to your history.
                  </p>
                </div>
              </div>

            </div>
          </div>
        </section>
      </main>
    </div>
  );
}