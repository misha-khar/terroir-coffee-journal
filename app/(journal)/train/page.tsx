import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import TrainSession from '@/components/TrainSession'

export default async function TrainPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/')

  const { data: profile } = await supabase
    .from('profiles')
    .select('is_tester')
    .eq('id', user.id)
    .single()

  if (profile?.is_tester !== true) {
    redirect('/dashboard?error=Access+Restricted')
  }

  return (
    <main className="min-h-screen bg-[#FAFAFA] p-4 md:p-8 pb-24 font-sans">
      <TrainSession />
    </main>
  )
}
