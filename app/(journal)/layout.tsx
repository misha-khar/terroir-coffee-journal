import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'

export default async function JournalLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/')

  const { data: profile } = await supabase
    .from('profiles')
    .select('approved')
    .eq('id', user.id)
    .single()

  if (!profile || profile.approved !== true) redirect('/pending')

  return <>{children}</>
}
