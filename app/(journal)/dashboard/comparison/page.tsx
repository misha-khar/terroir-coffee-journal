import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import ComparisonForm from '@/components/ComparisonForm'

export default async function ComparisonPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) redirect('/')

  // SECURE CHECK: Verify admin status from profiles table
  const { data: profile } = await supabase
    .from('profiles')
    .select('is_admin')
    .eq('id', user.id)
    .single()

  if (profile?.is_admin !== true) {
    redirect('/dashboard?error=Unauthorized+Access')
  }

  return (
    <main className="min-h-screen bg-[#FAFAFA] p-4 md:p-8 pb-24 font-sans">
      <ComparisonForm />
    </main>
  )
}