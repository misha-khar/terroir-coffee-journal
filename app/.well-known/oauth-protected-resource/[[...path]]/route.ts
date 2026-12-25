// Tells Claude which sign-in service protects the connector (RFC 9728).
// Public by design: it holds addresses only.

import { authServerUrl, connectorUrl } from '@/lib/connector-auth'

export async function GET(request: Request, { params }: { params: Promise<{ path?: string[] }> }) {
  const path = (await params).path?.join('/') ?? ''
  if (path !== '' && path !== 'api/mcp') return new Response(null, { status: 404 })
  return Response.json({
    resource: connectorUrl(request.headers),
    authorization_servers: [authServerUrl()],
    scopes_supported: ['email'],
    bearer_methods_supported: ['header'],
    resource_name: 'The Coffee Journal',
  })
}
