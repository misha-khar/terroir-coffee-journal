// Who is calling the Claude connector. Server only.
//
// Supabase Auth is the OAuth server; it checks the token's signature and that
// the connection hasn't been revoked. On top of that, only tokens issued to a
// connected app count here: an ordinary browser session is refused, and the
// database refuses connector tokens everywhere else (refuse_connector_tokens).

import { createClient } from '@supabase/supabase-js'
import type { SupabaseClient } from '@supabase/supabase-js'
import { canConnectClaude } from '@/lib/access'

/**
 * The site's address as the visitor reached it. Claude requires the connector's
 * address to match what the user typed exactly, and a redirect (the bare domain
 * goes to www) would drop its sign-in, so this follows the request rather than a
 * setting. Vercel sets these headers itself, and only for the site's own domains.
 */
function siteOrigin(headers: Headers): string {
  const host = headers.get('x-forwarded-host') ?? headers.get('host') ?? ''
  if (!/^[a-z0-9.-]+(:\d+)?$/i.test(host)) return new URL(process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000').origin
  return `${headers.get('x-forwarded-proto') === 'http' ? 'http' : 'https'}://${host.toLowerCase()}`
}

export const connectorUrl = (headers: Headers) => `${siteOrigin(headers)}/api/mcp`
export const metadataUrl = (headers: Headers) => `${siteOrigin(headers)}/.well-known/oauth-protected-resource/api/mcp`
export const authServerUrl = () => new URL('/auth/v1', process.env.NEXT_PUBLIC_SUPABASE_URL!).href

// Only Claude's own address may receive an approval, whatever an app calls itself.
const CLAUDE_CALLBACKS = new Set(['https://claude.ai/api/mcp/auth_callback', 'https://claude.com/api/mcp/auth_callback'])

export function isClaudeCallback(value: unknown): boolean {
  if (typeof value !== 'string') return false
  try {
    const u = new URL(value)
    return !u.username && !u.password && CLAUDE_CALLBACKS.has(u.origin + u.pathname)
  } catch { return false }
}

const MAX_TOKEN_CHARS = 8_000

/** The app a token was issued to. Unverified: only meaningful once Supabase has accepted the token. */
function clientIdOf(token: string): string | null {
  try {
    const claims = JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString('utf8'))
    return typeof claims?.client_id === 'string' && claims.client_id ? claims.client_id : null
  } catch { return null }
}

export type Caller =
  | { ok: true; userId: string; gear: string | null }
  | { ok: false; status: 401 | 403 | 503; message: string }

export async function identifyCaller(authorization: string | null, admin: SupabaseClient): Promise<Caller> {
  const signIn = { ok: false, status: 401, message: 'Sign in to connect your journal.' } as const
  const token = /^Bearer ([\w-]+\.[\w-]+\.[\w-]+)$/i.exec(authorization ?? '')?.[1]
  if (!token || token.length > MAX_TOKEN_CHARS || !clientIdOf(token)) return signIn

  const auth = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  }).auth
  const { data, error } = await auth.getUser(token)
  if (error || !data.user) {
    // A 401 makes Claude ask the user to sign in again, so keep it for a token
    // that was really refused, not for an outage.
    const refused = !error || (typeof error.status === 'number' && error.status >= 400 && error.status < 500 && error.status !== 429)
    return refused ? signIn : { ok: false, status: 503, message: 'Temporarily unavailable. Please try again shortly.' }
  }

  const { data: profile, error: profileError } = await admin.from('profiles')
    .select('approved, is_admin, access_tier, brew_equipment').eq('id', data.user.id).maybeSingle()
  if (profileError) return { ok: false, status: 503, message: 'Temporarily unavailable. Please try again shortly.' }
  if (profile?.approved !== true || !canConnectClaude(profile)) {
    return { ok: false, status: 403, message: "The Claude connector isn't enabled for this account." }
  }
  return { ok: true, userId: data.user.id, gear: (profile.brew_equipment as string | null) ?? null }
}
