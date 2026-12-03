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
          <h2 className="text-lg font-black uppercase tracking-tight">1. Data Collection & Access</h2>
          <p>Terroir collects information to provide a better experience for all our users. When you use our service, we may access the following:</p>
          <ul className="list-disc ml-6 space-y-2 text-zinc-600">
            <li><strong>Google User Data:</strong> If you choose to sign in with Google, we access your <strong>primary Google email address</strong> and <strong>basic profile information</strong> (specifically your name and profile picture URL).</li>
            <li><strong>Manual Registration:</strong> If you register manually, we collect the email address and password you provide.</li>
          </ul>
        </section>

        <section className="space-y-4">
          <h2 className="text-lg font-black uppercase tracking-tight">2. Data Usage</h2>
          <p>We use the data we access for the following specific purposes:</p>
          <ul className="list-disc ml-6 space-y-2 text-zinc-600">
            <li><strong>Account Identification:</strong> Your Google email address is used as a unique identifier to create and secure your Terroir account.</li>
            <li><strong>Personalization:</strong> Your name and profile picture are used to personalize your &ldquo;Vault Access&rdquo; dashboard and user settings.</li>
            <li><strong>Service Provision:</strong> This data is processed solely to maintain your personal coffee journal and provide the core functionality of the application.</li>
            <li><strong>Security:</strong> We do not share, sell, or provide your Google user data to third-party ad networks or unrelated services.</li>
          </ul>
        </section>

        <section className="space-y-4">
          <h2 className="text-lg font-black uppercase tracking-tight">3. Coffee Log Data</h2>
          <p>The roast data, flavor notes, and technical metadata you input are stored securely in Supabase. This data is private by default and is restricted to your authenticated session using Row Level Security (RLS).</p>
        </section>

        <section className="space-y-4">
          <h2 className="text-lg font-black uppercase tracking-tight">4. Data Retention and Deletion</h2>
          <p>We retain your data for as long as your account is active. You may delete your account and all associated coffee logs at any time through the &ldquo;Settings&rdquo; page, which will trigger an immediate and permanent removal of your data from our active databases.</p>
        </section>

        <section className="space-y-4">
          <h2 className="text-lg font-black uppercase tracking-tight">5. Security</h2>
          <p>We use industry-standard encryption and secure authentication protocols to ensure that your data remains protected and accessible only to you.</p>
        </section>
      </div>
    </div>
  )
}