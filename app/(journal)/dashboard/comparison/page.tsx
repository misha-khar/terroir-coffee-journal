import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import ComparisonForm from '@/components/ComparisonForm'

export default async function ComparisonPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) redirect('/')

  // This is a per-user tool (compares the caller's own coffees, enforced by
  // ownership checks in saveComparisonAction) — gate on approval, not admin status.
  const { data: profile } = await supabase
    .from('profiles')
    .select('approved')
    .eq('id', user.id)
    .single()

  if (profile?.approved !== true) {
    redirect('/pending')
  }

  return (
    <main className="min-h-screen bg-[#FAFAFA] p-4 md:p-8 pb-24 font-sans">
      <ComparisonForm />
    </main>
  )
}