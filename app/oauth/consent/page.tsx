import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/server'
import { canConnectClaude } from '@/lib/access'
import { isClaudeCallback } from '@/lib/connector-auth'
import ConnectClaude from '@/components/ConnectClaude'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = { title: 'Connect Claude', robots: { index: false } }

function Notice({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <main className="min-h-svh flex items-center justify-center px-6 py-12">
      <div className="w-full max-w-md rounded-[2.5rem] border border-border bg-card p-8 space-y-4">
        <h1 className="text-3xl font-black italic uppercase tracking-tighter text-foreground">{title}</h1>
        <p className="text-sm text-muted-foreground">{children}</p>
        <Link href="/dashboard" className="inline-block text-sm font-bold text-foreground underline">Go to your journal</Link>
      </div>
    </main>
  )
}

// Supabase sends people here to approve an app that asks to connect.
export default async function ConsentPage({ searchParams }: { searchParams: Promise<{ authorization_id?: string | string[] }> }) {
  const { authorization_id: id } = await searchParams
  if (typeof id !== 'string' || !/^[\w-]{1,100}$/.test(id)) return <Notice title="Nothing to connect">Start from Claude: add the connector there, and it will bring you back here.</Notice>

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) {
    redirect(`/?message=${encodeURIComponent('Sign in to connect Claude to your journal.')}&next=${encodeURIComponent(`/oauth/consent?authorization_id=${id}`)}`)
  }

  const { data: profile } = await supabase.from('profiles').select('approved, is_admin, access_tier').eq('id', user.id).single()
  if (profile?.approved !== true || !canConnectClaude(profile)) return <Notice title="Not available yet">The Claude connector isn&apos;t enabled for your account.</Notice>

  const { data, error } = await supabase.auth.oauth.getAuthorizationDetails(id)
  if (error || !data) return <Notice title="Request expired">Go back to Claude and connect again.</Notice>
  // Already approved before: Supabase answers with the way back to Claude.
  if (!('authorization_id' in data) || !data.authorization_id) {
    if (!isClaudeCallback(data.redirect_url)) return <Notice title="Can't connect">Only Claude can be connected to your journal.</Notice>
    redirect(data.redirect_url!)
  }
  if (!isClaudeCallback((data as { redirect_uri?: unknown }).redirect_uri ?? data.redirect_url)) {
    return <Notice title="Can't connect">Only Claude can be connected to your journal, and this request came from somewhere else.</Notice>
  }
  return <ConnectClaude authorizationId={id} email={user.email ?? 'your account'} />
}
