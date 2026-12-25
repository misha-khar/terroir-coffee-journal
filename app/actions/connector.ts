'use server'

import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { canConnectClaude } from '@/lib/access'
import { isClaudeCallback } from '@/lib/connector-auth'
import { isUuid } from '@/lib/brews-server'

async function getConnectorUser() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return null
  const { data: profile } = await supabase.from('profiles').select('approved, is_admin, access_tier').eq('id', user.id).single()
  return profile?.approved === true && canConnectClaude(profile) ? { supabase, user } : null
}

/** Allow or refuse a request to connect. Returns where to send the browser next. */
export async function answerConnection(authorizationId: string, allow: boolean): Promise<{ url: string; error?: undefined } | { error: string }> {
  const who = await getConnectorUser()
  if (!who) return { error: "The Claude connector isn't enabled for your account." }
  if (typeof authorizationId !== 'string' || !/^[\w-]{1,100}$/.test(authorizationId)) return { error: 'That request has expired. Start again from Claude.' }
  const { oauth } = who.supabase.auth
  if (allow === true) {
    // Check who is asking before approving, not only on the page.
    const { data: details, error } = await oauth.getAuthorizationDetails(authorizationId)
    if (error || !details) return { error: 'That request has expired. Start again from Claude.' }
    if (!isClaudeCallback((details as { redirect_uri?: unknown }).redirect_uri ?? details.redirect_url)) return { error: 'Only Claude can be connected.' }
  }
  const { data, error } = allow === true
    ? await oauth.approveAuthorization(authorizationId, { skipBrowserRedirect: true })
    : await oauth.denyAuthorization(authorizationId, { skipBrowserRedirect: true })
  if (error || !data) return { error: 'That request has expired. Start again from Claude.' }
  // The approval travels in this address, so it must only ever go to Claude.
  if (!isClaudeCallback(data.redirect_url)) return { error: 'Only Claude can be connected.' }
  return { url: data.redirect_url }
}

export async function disconnectApp(clientId: string): Promise<{ ok: true; error?: undefined } | { error: string }> {
  // Anyone signed in may disconnect, even if they've since lost access to the connector.
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user || !isUuid(clientId)) return { error: "Couldn't disconnect. Please try again." }
  const { error } = await supabase.auth.oauth.revokeGrant({ clientId })
  if (error) { console.error('Disconnect failed:', error.message); return { error: "Couldn't disconnect. Please try again." } }
  revalidatePath('/settings')
  return { ok: true }
}
