// The Claude connector: an MCP server for the user's own journal.
// Each request is checked on its own; nothing is kept between requests.

import { createMcpHandler } from '@modelcontextprotocol/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { identifyCaller, metadataUrl } from '@/lib/connector-auth'
import { buildConnector } from '@/lib/connector-tools'

export const dynamic = 'force-dynamic'
export const maxDuration = 30

const MAX_BODY_BYTES = 200_000

async function handle(request: Request): Promise<Response> {
  let caller, admin
  try {
    admin = createAdminClient()
    caller = await identifyCaller(request.headers.get('authorization'), admin)
  } catch (err) {
    console.error('Connector sign-in check failed:', err instanceof Error ? err.message : err)
    return Response.json({ error: 'Temporarily unavailable. Please try again shortly.' }, { status: 503 })
  }
  if (!caller.ok) {
    return Response.json({ error: caller.message }, {
      status: caller.status,
      headers: {
        'cache-control': 'no-store',
        // Tells Claude where to sign in.
        ...(caller.status === 401 && { 'www-authenticate': `Bearer resource_metadata="${metadataUrl(request.headers)}"` }),
      },
    })
  }
  const { userId, gear } = caller
  const db = admin
  const handler = createMcpHandler(() => buildConnector(db, { userId, gear }), {
    maxRequestBodySize: MAX_BODY_BYTES,
    maxSubscriptions: 0,   // a listening client would hold the function open until it times out
    onerror: err => console.error('Connector request failed:', err.message),
  })
  const response = await handler.fetch(request)
  response.headers.set('cache-control', 'no-store')
  return response
}

export { handle as GET, handle as POST, handle as DELETE }
