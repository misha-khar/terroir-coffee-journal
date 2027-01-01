// app/terms/page.tsx
import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Terms of Service" };

export default function TermsPage() {
  return (
    <div className="max-w-2xl mx-auto px-6 py-20 font-sans text-zinc-800">
      <Link
        href="/"
        className="inline-flex items-center gap-2 text-sm font-bold uppercase tracking-widest text-zinc-500 hover:text-zinc-800 transition-colors mb-12"
      >
        ← Back to Home
      </Link>

      <h1 className="text-3xl font-black italic mb-8 uppercase tracking-tighter">Terms of Service</h1>
      <p className="text-sm text-zinc-500 mb-8 font-bold uppercase tracking-widest">Last Updated: January 1, 2027</p>

      <div className="space-y-8 leading-relaxed">
        <p>These terms cover your use of Terroir. By creating an account, you agree to them.</p>

        <section className="space-y-4">
          <h2 className="text-lg font-black uppercase tracking-tight">1. Your account</h2>
          <p>You must be at least 13, or older if your country requires it to use online services on your own. Keep your sign-in details to yourself. We may limit how many new accounts open each day, so you might have to wait for approval, and we may turn down a request.</p>
        </section>

        <section className="space-y-4">
          <h2 className="text-lg font-black uppercase tracking-tight">2. Using Terroir fairly</h2>
          <p>Terroir is a personal tool for logging coffee. Please don&apos;t:</p>
          <ul className="list-disc ml-6 space-y-2 text-zinc-600">
            <li>break the law, or upload content you don&apos;t have the right to use</li>
            <li>try to access other people&apos;s accounts or data</li>
            <li>overload the service, get around its limits, or use it through bots we haven&apos;t provided</li>
            <li>share offensive content in names or share codes</li>
          </ul>
          <p>We may block or close accounts that do.</p>
        </section>

        <section className="space-y-4">
          <h2 className="text-lg font-black uppercase tracking-tight">3. Your content</h2>
          <p>What you add stays yours. You allow us to store and process it only to run Terroir, as described in our <Link href="/privacy" className="underline underline-offset-2">Privacy Policy</Link>. You can delete your logs or your account at any time.</p>
        </section>

        <section className="space-y-4">
          <h2 className="text-lg font-black uppercase tracking-tight">4. AI features</h2>
          <p>Scans, insights, matches and recipes are suggestions made by AI and can be wrong. Don&apos;t rely on them for allergies, caffeine or other health decisions. AI features have daily limits.</p>
        </section>

        <section className="space-y-4">
          <h2 className="text-lg font-black uppercase tracking-tight">5. Cost and changes</h2>
          <p>Terroir is free for now. Features may change, have limits or stop. If we ever charge for something, we&apos;ll tell you first, and you won&apos;t be charged unless you agree.</p>
        </section>

        <section className="space-y-4">
          <h2 className="text-lg font-black uppercase tracking-tight">6. Disclaimer</h2>
          <p>Terroir is provided &ldquo;as is&rdquo;, without warranty. As far as the law allows, we aren&apos;t responsible for data loss, interruptions or other losses from using it. Nothing here limits rights you have by law.</p>
        </section>

        <section className="space-y-4">
          <h2 className="text-lg font-black uppercase tracking-tight">7. Questions</h2>
          <p>Use the &ldquo;Submit Feedback / Report Bug&rdquo; button in the app. If these terms change in a way that matters, we&apos;ll update the date above and say so in the app.</p>
        </section>
      </div>
    </div>
  )
}
