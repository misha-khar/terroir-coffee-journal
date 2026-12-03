import { createClient } from '@/lib/supabase/server'
import { canUse } from '@/lib/access'
import { redirect } from 'next/navigation'
import ComparisonForm from '@/components/ComparisonForm'

export default async function ComparisonPage({ searchParams }: { searchParams: Promise<{ error?: string | string[] }> }) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) redirect('/')

  // Compares the caller's own coffees (ownership enforced in saveComparisonAction).
  // Beta Tester and up for now.
  const { data: profile } = await supabase
    .from('profiles')
    .select('approved, access_tier, is_admin')
    .eq('id', user.id)
    .single()

  if (profile?.approved !== true) {
    redirect('/pending')
  }
  if (!canUse(profile, 'comparison')) {
    redirect('/dashboard?error=Access+Restricted')
  }

  return (
    <main className="min-h-screen bg-[#FAFAFA] p-4 md:p-8 pb-24 font-sans">
      {/* Fixed text only; the query value is just a flag */}
      {(await searchParams).error && (
        <p role="alert" className="mx-auto mb-4 max-w-2xl rounded-2xl border border-amber-200 bg-amber-50 px-5 py-3 text-sm font-bold text-amber-900">
          Couldn&apos;t save that comparison. Please try again.
        </p>
      )}
      <ComparisonForm />
    </main>
  )
}