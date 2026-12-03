import { createClient } from '@/lib/supabase/server'
import SettingsForm from '@/components/SettingsForm'
import BrewEquipmentForm from '@/components/BrewEquipmentForm'
import PinnedFeaturesSettings from '@/components/PinnedFeaturesSettings'
import { visibleFeatures, resolvePins } from '@/lib/features'
import { canUse } from '@/lib/access'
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

  return (
    <div className="max-w-3xl mx-auto py-12 px-6">
      {/* Back to Hub Navigation */}
      <nav className="mb-8">
        <Link 
          href="/dashboard" 
          className="group inline-flex items-center gap-2 text-[10px] font-black uppercase tracking-[0.3em] text-muted-foreground/40 hover:text-primary transition-colors italic"
        >
          <div className="flex h-6 w-6 items-center justify-center rounded-full border border-border group-hover:border-primary/30 group-hover:bg-primary/10 transition-all">
            <ChevronLeft size={12} />
          </div>
          Back to Home
        </Link>
      </nav>

      <header className="mb-12 space-y-2">
        <h1 className="text-5xl font-black italic uppercase tracking-tighter text-foreground">
          Archive Settings
        </h1>
        <p className="text-[10px] font-black uppercase tracking-[0.4em] text-muted-foreground/40 italic">
          Identity / Aesthetic / Sovereignty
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
    </div>
  )
}