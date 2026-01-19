// app/page.tsx
import Link from "next/link";
import AuthButtons from "@/components/AuthButtons";
import { Coffee, Search, Zap, BarChart3 } from "lucide-react";

export default async function Home(props: { 
  searchParams: Promise<{ message?: string; error?: string }> 
}) {
  const searchParams = await props.searchParams;

  return (
    <div className="flex flex-col min-h-[100dvh] bg-background selection:bg-zinc-900 selection:text-white">
      <main className="flex-1">
        {/* Hero Section */}
        <section className="w-full py-16 md:py-24 lg:py-32 border-b">
          <div className="container px-4 md:px-6 mx-auto">
            <div className="flex flex-col items-center space-y-6 text-center">
              <div className="space-y-3">
                <h1 className="text-4xl font-black italic tracking-tighter sm:text-5xl md:text-6xl lg:text-7xl uppercase">
                  Terroir
                </h1>
                <p className="mx-auto max-w-[600px] text-muted-foreground text-lg md:text-xl px-2">
                  Stop worrying about grind size and water temp. Start remembering 
                  the coffee that actually matters.
                </p>
              </div>
              
              <div className="w-full max-w-sm px-4 pt-4">
                <AuthButtons variant="prominent" searchParams={searchParams} />
              </div>
              
              <p className="text-xs text-muted-foreground uppercase tracking-widest font-bold">
                A discovery journal for the modern palate
              </p>
            </div>
          </div>
        </section>

        {/* Feature Highlights */}
        <section className="w-full py-16 md:py-24 bg-zinc-50/50">
          <div className="container px-4 md:px-6 mx-auto">
            <div className="grid gap-12 md:grid-cols-3">
              
              {/* Feature 1: Logging */}
              <div className="flex flex-col items-center text-center space-y-4">
                <div className="p-3 bg-white rounded-2xl shadow-sm border">
                  <Coffee className="w-6 h-6 text-zinc-800" />
                </div>
                <h2 className="text-xl font-black uppercase tracking-tight">Log the Origin</h2>
                <p className="text-sm text-muted-foreground leading-relaxed">
                  Focus on the roaster, the variety, and the terroir. 
                  Quickly capture flavor notes and ratings without the distraction 
                  of technical brewing variables.
                </p>
              </div>

              {/* Feature 2: Patterns (COMING SOON) */}
              <div className="flex flex-col items-center text-center space-y-4 relative">
                <div className="absolute -top-4 px-3 py-1 bg-zinc-900 text-white text-[8px] font-black uppercase tracking-[0.2em] rounded-full shadow-lg">
                  Coming Soon
                </div>
                <div className="p-3 bg-white rounded-2xl shadow-sm border opacity-60">
                  <BarChart3 className="w-6 h-6 text-zinc-800" />
                </div>
                <h2 className="text-xl font-black uppercase tracking-tight opacity-60">Find Your Pattern</h2>
                <p className="text-sm text-muted-foreground leading-relaxed opacity-60">
                  Terroir analyzes your history to uncover what you truly love. 
                  Whether it's Ethiopian naturals or high-elevation pacamaras, 
                  we find the common thread in your favorites.
                </p>
              </div>

              {/* Feature 3: Suggestions (COMING SOON) */}
              <div className="flex flex-col items-center text-center space-y-4 relative">
                <div className="absolute -top-4 px-3 py-1 bg-zinc-900 text-white text-[8px] font-black uppercase tracking-[0.2em] rounded-full shadow-lg">
                  Coming Soon
                </div>
                <div className="p-3 bg-white rounded-2xl shadow-sm border opacity-60">
                  <Zap className="w-6 h-6 text-zinc-800" />
                </div>
                <h2 className="text-xl font-black uppercase tracking-tight opacity-60">Smart Suggestions</h2>
                <p className="text-sm text-muted-foreground leading-relaxed opacity-60">
                  Get personalized recommendations for what to buy or try next. 
                  Based on your unique palate, we suggest coffees that match 
                  your established flavor profile.
                </p>
              </div>

            </div>
          </div>
        </section>
      </main>
      
      <footer className="flex flex-col gap-4 py-10 w-full shrink-0 items-center px-4 md:px-6 border-t bg-white">
        <nav className="flex gap-6">
          <Link className="text-xs font-bold uppercase tracking-widest text-zinc-500 hover:text-zinc-800" href="/terms">
            Terms
          </Link>
          <Link className="text-xs font-bold uppercase tracking-widest text-zinc-500 hover:text-zinc-800" href="/privacy">
            Privacy
          </Link>
        </nav>
        <p className="text-[10px] text-zinc-400 uppercase tracking-[0.2em] font-medium">
          © 2026 Terroir Coffee Journal
        </p>
      </footer>
    </div>
  );
}