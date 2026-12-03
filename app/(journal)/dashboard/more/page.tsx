import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import MoreFeatures from '@/components/MoreFeatures'
import { visibleFeatures, resolvePins } from '@/lib/features'

export const dynamic = 'force-dynamic'

// "View more": every feature this user can see that isn't pinned, with a
// one-tap way back to the home screen and pin buttons.
export default async function MorePage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/')

  const { data: profile } = await supabase
    .from('profiles')
    .select('approved, access_tier, is_admin, pinned_features')
    .eq('id', user.id)
    .single()
  if (profile?.approved !== true) redirect('/pending')

  const visible = visibleFeatures(profile)
  const pins = resolvePins(profile.pinned_features, visible)

  return <MoreFeatures visible={visible} initialPins={pins} />
}
