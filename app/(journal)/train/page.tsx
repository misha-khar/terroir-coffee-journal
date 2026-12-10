import { createClient } from '@/lib/supabase/server'
import { canUse, isAdmin } from '@/lib/access'
import { redirect } from 'next/navigation'
import TrainSession from '@/components/TrainSession'
import TrainHistoryView from '@/components/TrainHistoryView'
import DialInSession from '@/components/DialInSession'
import { getTrainHistory } from '@/app/actions/train-history'

export default async function TrainPage({
  searchParams,
}: {
  searchParams: Promise<{ view?: string }>
}) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/')

  const { data: profile } = await supabase
    .from('profiles')
    .select('access_tier, is_admin, approved')
    .eq('id', user.id)
    .single()

  if (profile?.approved !== true) {
    redirect('/pending')
  }
  if (!canUse(profile, 'train')) {
    redirect('/dashboard?error=Access+Restricted')
  }

  const params = await searchParams
  // Dial-in is admin-only; anyone else asking for it gets the normal Train view.
  const admin = isAdmin(profile)
  const view = params.view === 'history' ? 'history' : params.view === 'dial-in' && admin ? 'dial-in' : 'new'

  const historyData = view === 'history' ? await getTrainHistory() : null

  return (
    <main className="min-h-screen bg-[#FAFAFA] p-4 md:p-8 pb-24 font-sans">
      {view === 'history' && historyData ? (
        <TrainHistoryView groups={historyData.groups} coffeeNames={historyData.coffeeNames} showDialIn={admin} />
      ) : view === 'dial-in' ? (
        <DialInSession />
      ) : (
        <TrainSession showDialIn={admin} />
      )}
    </main>
  )
}
