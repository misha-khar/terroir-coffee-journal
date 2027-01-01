// The approval email's link ends with the new session after a "#", which
// browsers never send to a server, so the page has to read it itself.

export interface WelcomeLink { accessToken: string; refreshToken: string; email: string | null }

/** Returns null when the link has expired, was already used, or isn't a sign-in link. */
export function readWelcomeLink(hash: string): WelcomeLink | null {
  const params = new URLSearchParams(hash.replace(/^#/, ''))
  const accessToken = params.get('access_token')
  const refreshToken = params.get('refresh_token')
  if (!accessToken || !refreshToken) return null
  return { accessToken, refreshToken, email: emailIn(accessToken) }
}

/** For display only. Supabase checks the token itself when it's used. */
function emailIn(token: string): string | null {
  try {
    const part = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')
    const json = new TextDecoder().decode(Uint8Array.from(atob(part), c => c.charCodeAt(0)))
    const email = (JSON.parse(json) as { email?: unknown }).email
    return typeof email === 'string' && email ? email : null
  } catch { return null }
}
