import { createClient } from '@/lib/supabase/server'
import { canUse } from '@/lib/access'
import { redirect } from 'next/navigation'
import ComparisonForm from '@/components/ComparisonForm'

export default async function ComparisonPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) redirect('/')

  // Compares the caller's own coffees (ownership enforced in saveComparisonAction).
  // Available from AI & Advanced Logging up.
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
      <ComparisonForm />
    </main>
  )
}