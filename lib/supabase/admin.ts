import { createClient } from '@supabase/supabase-js'

// Service-role client — bypasses RLS. Only use for server-side admin operations.
// Never expose the service role key to the browser. Safe by construction: the key
// is read from a non-NEXT_PUBLIC_ env var, so it is undefined in a client bundle and
// this factory throws rather than embedding a key.
export function createAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY

  if (!url || !key) {
    throw new Error('Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY')
  }

  return createClient(url, key, {
    auth: { autoRefreshToken: false, persistSession: false },
  })
}
