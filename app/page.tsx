import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'

export default async function RootPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) {
    // If not logged in, send to login
    redirect('/login')
  }

  // If logged in, send to dashboard
  redirect('/dashboard')
}