import { createClient } from '@/lib/supabase/server'
import { canUse, isAdmin } from '@/lib/access'
import { redirect } from 'next/navigation'
import TrainSession from '@/components/TrainSession'
import TrainHistoryView from '@/components/TrainHistoryView'
import DialInSession from '@/components/DialInSession'
import { getTrainHistory } from '@/app/actions/train-history'
import { getDialInSession, getLatestInProgressDialIn } from '@/app/actions/dial-in'

export default async function TrainPage({
  searchParams,
}: {
  searchParams: Promise<{ view?: string; session?: string }>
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
  // Reopening a saved dial-in session from history (own sessions only).
  const opened = view === 'dial-in' && params.session ? await getDialInSession(params.session) : null
  // Starting fresh: offer to continue the latest session saved halfway through.
  const inProgress = view === 'dial-in' && !params.session ? await getLatestInProgressDialIn() : null

  return (
    <main className="min-h-screen bg-[#FAFAFA] p-4 md:p-8 pb-24 font-sans">
      {view === 'history' && historyData ? (
        <TrainHistoryView groups={historyData.groups} coffeeNames={historyData.coffeeNames} showDialIn={admin} />
      ) : view === 'dial-in' ? (
        <DialInSession
          key={opened?.id ?? 'new'}
          saved={opened ? { id: opened.id, createdAt: opened.createdAt, record: opened.record } : null}
          notFound={!!params.session && !opened}
          inProgress={inProgress}
        />
      ) : (
        <TrainSession showDialIn={admin} />
      )}
    </main>
  )
}
