// app/privacy/page.tsx
import Link from "next/link";

export default function PrivacyPage() {
  return (
    <div className="max-w-2xl mx-auto px-6 py-20 font-sans text-zinc-800">
      {/* Back to Home Link */}
      <Link 
        href="/" 
        className="inline-flex items-center gap-2 text-sm font-bold uppercase tracking-widest text-zinc-500 hover:text-zinc-800 transition-colors mb-12"
      >
        ← Back to Home
      </Link>

      <h1 className="text-3xl font-black italic mb-8 uppercase tracking-tighter">Privacy Policy</h1>
      <p className="text-sm text-zinc-500 mb-8 font-bold uppercase tracking-widest">Last Updated: January 2026</p>
      
      <div className="space-y-8 leading-relaxed">
        <section className="space-y-4">
          <h2 className="text-lg font-black uppercase tracking-tight">1. Data Collection</h2>
          <p>Terroir collects your email address and name via Google OAuth or manual registration solely for the purpose of creating and maintaining your personal coffee journal.</p>
        </section>

        <section className="space-y-4">
          <h2 className="text-lg font-black uppercase tracking-tight">2. Coffee Log Data</h2>
          <p>The roast data, flavor notes, and technical metadata you input are stored securely in Supabase. This data is private by default and is not shared with or sold to third parties.</p>
        </section>

        <section className="space-y-4">
          <h2 className="text-lg font-black uppercase tracking-tight">3. Security</h2>
          <p>We use industry-standard encryption and Row Level Security (RLS) to ensure that your coffee logs are only accessible by you.</p>
        </section>
      </div>
    </div>
  )
}