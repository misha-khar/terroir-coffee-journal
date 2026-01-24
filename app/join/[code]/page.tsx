import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'

// 1. Update the type to reflect that params is now a Promise
export default async function JoinPage({ 
  params 
}: { 
  params: Promise<{ code: string }> 
}) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  
  // 2. Await the params before accessing the code
  const resolvedParams = await params
  const shareCode = resolvedParams.code.toUpperCase()

  if (!user) {
    // Redirect to login but keep the destination in the 'next' param
    // We encode the URI to ensure the redirect string remains valid
    const nextPath = encodeURIComponent(`/dashboard?import=${shareCode}`)
    redirect(`/login?next=${nextPath}`)
  }

  // If already logged in, go straight to the dashboard with the trigger
  redirect(`/dashboard?import=${shareCode}`)
}