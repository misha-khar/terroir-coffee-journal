// app/terms/page.tsx
import Link from "next/link";

export default function TermsPage() {
  return (
    <div className="max-w-2xl mx-auto px-6 py-20 font-sans text-zinc-800">
      {/* Back to Home Link */}
      <Link 
        href="/" 
        className="inline-flex items-center gap-2 text-sm font-bold uppercase tracking-widest text-zinc-500 hover:text-zinc-800 transition-colors mb-12"
      >
        ← Back to Home
      </Link>

      <h1 className="text-3xl font-black italic mb-8 uppercase tracking-tighter">Terms of Service</h1>
      
      <div className="space-y-8 leading-relaxed">
        <section className="space-y-4">
          <h2 className="text-lg font-black uppercase tracking-tight">1. Use of Service</h2>
          <p>Terroir is a personal tool for logging coffee discoveries. You agree to use this service only for its intended purpose and not for any illegal activities.</p>
        </section>

        <section className="space-y-4">
          <h2 className="text-lg font-black uppercase tracking-tight">2. Data Ownership</h2>
          <p>You retain full ownership of the data you input. You may delete your logs or your account at any time.</p>
        </section>

        <section className="space-y-4">
          <h2 className="text-lg font-black uppercase tracking-tight">3. Disclaimer</h2>
          <p>Terroir is provided &ldquo;as is&rdquo; without warranty. We are not responsible for any data loss resulting from service interruptions or user error.</p>
        </section>
      </div>
    </div>
  )
}