// app/privacy/page.tsx
import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Privacy Policy" };

export default function PrivacyPage() {
  return (
    <div className="max-w-2xl mx-auto px-6 py-20 font-sans text-zinc-800">
      <Link
        href="/"
        className="inline-flex items-center gap-2 text-sm font-bold uppercase tracking-widest text-zinc-500 hover:text-zinc-800 transition-colors mb-12"
      >
        ← Back to Home
      </Link>

      <h1 className="text-3xl font-black italic mb-8 uppercase tracking-tighter">Privacy Policy</h1>
      <p className="text-sm text-zinc-500 mb-8 font-bold uppercase tracking-widest">Last Updated: January 1, 2027</p>

      <div className="space-y-8 leading-relaxed">
        <p>Terroir is a small, independent coffee journal. This page explains what we keep, who helps us run the app, and what you control.</p>

        <section className="space-y-4">
          <h2 className="text-lg font-black uppercase tracking-tight">1. What we collect</h2>
          <ul className="list-disc ml-6 space-y-2 text-zinc-600">
            <li><strong>Your account:</strong> your email address. If you sign in with Google, Google also gives us your name and profile picture. If you use a password, we only store it in scrambled (hashed) form.</li>
            <li><strong>Your journal:</strong> the coffees, ratings, notes, cafés, brews, recipes, equipment and training results you add, and your settings.</li>
            <li><strong>Use of some features:</strong> when you use an AI feature or send feedback, so we can apply fair limits.</li>
            <li><strong>Blocked accounts:</strong> if we block an account for misuse, we keep a scrambled (hashed) copy of its email address, even after it&apos;s deleted, so it can&apos;t simply sign up again.</li>
            <li><strong>Technical records:</strong> our hosting and sign-in providers keep short-term logs, such as IP address and browser type, for security and fixing problems.</li>
          </ul>
          <p>We don&apos;t sell your data, show ads, or use advertising or analytics trackers.</p>
        </section>

        <section className="space-y-4">
          <h2 className="text-lg font-black uppercase tracking-tight">2. Who can see your journal</h2>
          <p>Other users can&apos;t browse your journal. A few things are shared:</p>
          <ul className="list-disc ml-6 space-y-2 text-zinc-600">
            <li><strong>Share codes:</strong> each coffee has a 5-character code. Another signed-in user who has the code can see that coffee&apos;s name, roaster, origin, flavor notes, process, variety, elevation and caffeine level. They can&apos;t see who you are, your rating or your written notes. Share codes work by default on new accounts. To turn them all off, switch off &ldquo;Public Archive Sharing&rdquo; in Settings.</li>
            <li><strong>Roaster names:</strong> a roaster you add may join the list of suggestions everyone sees, without your name. On Standard accounts, that only happens once a few people have logged it.</li>
            <li><strong>Running the app:</strong> the person who runs Terroir can see account details and how many coffees you&apos;ve logged, and can access stored data when needed to fix a problem. They also see combined totals for coffees across all journals.</li>
          </ul>
        </section>

        <section className="space-y-4">
          <h2 className="text-lg font-black uppercase tracking-tight">3. AI features</h2>
          <p>Some features send information to an AI service to do their job. That&apos;s Google&apos;s Gemini, or Cloudflare for some bag photos and roaster names:</p>
          <ul className="list-disc ml-6 space-y-2 text-zinc-600">
            <li><strong>When you choose to use them:</strong> bag photos you scan, voice recordings, text from a roaster&apos;s page you link to, and, for insights, matches and recipes, the relevant parts of your journal such as ratings, notes and equipment.</li>
            <li><strong>Automatically:</strong> when you save a coffee from a roaster we don&apos;t recognize, the roaster&apos;s name is checked for typos.</li>
          </ul>
          <p>We don&apos;t send your name or email address with these requests, so please don&apos;t put personal details in your notes, photos or recordings. We don&apos;t keep the photos or recordings after they&apos;re read. Google handles what it receives under the <a href="https://ai.google.dev/gemini-api/terms" className="underline underline-offset-2" target="_blank" rel="noreferrer">Gemini API terms</a>. Cloudflare <a href="https://developers.cloudflare.com/workers-ai/platform/data-usage/" className="underline underline-offset-2" target="_blank" rel="noreferrer">doesn&apos;t use what it receives to train AI</a>. AI can be wrong, so check what it fills in.</p>
        </section>

        <section className="space-y-4">
          <h2 className="text-lg font-black uppercase tracking-tight">4. Services that help us run Terroir</h2>
          <ul className="list-disc ml-6 space-y-2 text-zinc-600">
            <li><strong>Supabase:</strong> stores accounts and journals, and handles sign-in.</li>
            <li><strong>Vercel:</strong> hosts the website.</li>
            <li><strong>Resend:</strong> delivers account emails, such as confirmations and password resets.</li>
            <li><strong>Cloudflare:</strong> checks that sign-ins come from people, not bots, by looking at technical details of your browser and connection. It also reads some bag photos and roaster names, as described above.</li>
            <li><strong>Google:</strong> provides Google sign-in, if you use it, and the AI features above.</li>
            <li><strong>Discord:</strong> delivers private alerts to the person who runs Terroir. They include your email address when you sign up, ask for AI access or send feedback, along with your message.</li>
            <li><strong>Claude, by Anthropic:</strong> only if this feature is available to you and you connect it. It can then read and add to your journal until you disconnect it in Settings.</li>
          </ul>
        </section>

        <section className="space-y-4">
          <h2 className="text-lg font-black uppercase tracking-tight">5. Cookies and storage</h2>
          <p>We use cookies to keep you signed in, and your browser&apos;s storage to remember small things such as messages you&apos;ve closed. Cloudflare may also use them for its robot check.</p>
        </section>

        <section className="space-y-4">
          <h2 className="text-lg font-black uppercase tracking-tight">6. Keeping and deleting your data</h2>
          <p>We keep your data while your account is open. You can delete single coffees at any time, or your whole account under &ldquo;Danger Zone&rdquo; in Settings. Deleting your account removes your profile and journal from our database straight away.</p>
          <p>A few things can remain: backup copies until they&apos;re replaced, short-term provider logs, usage counts that no longer identify you, the scrambled address of a blocked account, roaster names on the shared list, and alerts already sent to our private Discord. You can ask us to delete those alerts, but do so before you delete your account.</p>
        </section>

        <section className="space-y-4">
          <h2 className="text-lg font-black uppercase tracking-tight">7. Questions and requests</h2>
          <p>To ask a question, or to get a copy of your data or have something corrected or deleted, use the &ldquo;Submit Feedback / Report Bug&rdquo; button in the app. If this policy changes in a way that matters, we&apos;ll update the date above and say so in the app.</p>
        </section>
      </div>
    </div>
  )
}
