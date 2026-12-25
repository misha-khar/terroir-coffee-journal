import { createClient } from '@/lib/supabase/server'
import SettingsForm from '@/components/SettingsForm'
import BrewEquipmentForm from '@/components/BrewEquipmentForm'
import PinnedFeaturesSettings from '@/components/PinnedFeaturesSettings'
import { visibleFeatures, resolvePins } from '@/lib/features'
import ConnectorSettings from '@/components/ConnectorSettings'
import { connectorUrl } from '@/lib/connector-auth'
import { canConnectClaude, canUse } from '@/lib/access'
import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import Link from 'next/link'
import { ChevronLeft } from 'lucide-react'

export const dynamic = 'force-dynamic'
export const revalidate = 0

export default async function SettingsPage({ searchParams }: { searchParams: Promise<{ pins?: string }> }) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) redirect('/login')
  const pinsOpen = (await searchParams).pins === 'open'

  const { data: profile } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', user.id)
    .single()

  // Connected apps. Empty when the OAuth server is off or can't be reached.
  const connector = profile?.approved === true && canConnectClaude(profile)
  const grants = connector ? (await supabase.auth.oauth.listGrants()).data ?? [] : []

  return (
    <div className="max-w-3xl mx-auto py-12 px-6">
      {/* Back to Hub Navigation */}
      <nav className="mb-8">
        <Link 
          href="/dashboard" 
          className="group inline-flex items-center gap-2 text-[11px] font-black uppercase tracking-[0.3em] text-muted-foreground hover:text-primary transition-colors italic"
        >
          <div className="flex h-6 w-6 items-center justify-center rounded-full border border-border group-hover:border-primary/30 group-hover:bg-primary/10 transition">
            <ChevronLeft size={12} />
          </div>
          Home
        </Link>
      </nav>

      <header className="mb-12 space-y-2">
        <h1 className="text-5xl font-black italic uppercase tracking-tighter text-foreground">
          Settings
        </h1>
        <p className="text-[11px] font-black uppercase tracking-[0.4em] text-muted-foreground italic">
          Profile, appearance and privacy
        </p>
      </header>

      <SettingsForm 
        currentScreenName={profile?.screen_name || ''}
        currentExp={profile?.experience_level || 'Beginner'}
        globalRoasterSearch={!!profile?.global_roaster_search}
        currentTheme={profile?.theme || 'default'}
        currentIsPublic={!!profile?.is_public_archive}
      />

      {profile?.approved === true && (() => {
        const visible = visibleFeatures(profile)
        return (
          <div className="mt-6">
            <PinnedFeaturesSettings
              visible={visible}
              initialPins={resolvePins(profile.pinned_features, visible)}
              usingDefaults={profile.pinned_features == null}
              defaultOpen={pinsOpen}
            />
          </div>
        )
      })()}

      {canUse(profile, 'brewBuddy') && (
        <div className="mt-6">
          <BrewEquipmentForm initial={(profile?.brew_equipment as string | null) ?? null} />
        </div>
      )}

      {connector && (
        <div className="mt-6">
          <ConnectorSettings
            url={connectorUrl(await headers())}
            apps={grants.map(g => ({
              id: g.client.id, name: g.client.name || 'Claude',
              since: new Date(g.granted_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }),
            }))}
          />
        </div>
      )}
    </div>
  )
}