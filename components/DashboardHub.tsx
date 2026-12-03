'use client'

import { useState, useEffect } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { User } from '@supabase/supabase-js'
import LogEntryForm from './LogEntryForm'
import { Plus } from 'lucide-react'
import { FeatureTile, ViewMoreTile, PinHintTile } from './FeatureTile'
import type { TileData } from '@/lib/features'

interface DashboardHubProps {
  user: User | null
  experienceLevel: string
  /** Pinned tiles, already filtered to what this user can see (server-side). */
  pinned: TileData[]
  /** How many other features are in "View more". */
  moreCount: number
  /** Admin tile for admins (verified on the server), else null. */
  admin: TileData | null
}

export default function DashboardHub({ experienceLevel, pinned, moreCount, admin }: DashboardHubProps) {
  const router = useRouter()
  const searchParams = useSearchParams()
  const [isLogging, setIsLogging] = useState(false)
  const [importCode, setImportCode] = useState<string | null>(null)

  // --- DEEP LINK LISTENER ---
  useEffect(() => {
    const code = searchParams.get('import')
    if (code) {
      setImportCode(code.toUpperCase())
      setIsLogging(true)

      const params = new URLSearchParams(searchParams.toString())
      params.delete('import')
      const newUrl = `${window.location.pathname}${params.toString() ? `?${params.toString()}` : ''}`
      router.replace(newUrl)
    }
  }, [searchParams, router])

  return (
    <div className="flex flex-col gap-6 w-full transition-colors duration-300">
      {/* Action 01: Log Coffee */}
      <button
        onClick={() => {
          setImportCode(null)
          setIsLogging(true)
        }}
        className="group relative w-full aspect-[16/6] md:aspect-[16/4] overflow-hidden rounded-[2.5rem] bg-primary p-8 text-primary-foreground shadow-2xl transition-all hover:scale-[1.01] active:scale-[0.99] flex flex-col justify-center items-start text-left"
      >
        <Plus className="absolute top-1/2 -translate-y-1/2 right-12 text-primary-foreground/20 group-hover:text-primary-foreground transition-colors" size={40} strokeWidth={3} />
        <div className="space-y-1">
          <h2 className="text-3xl md:text-4xl font-black italic uppercase tracking-tighter leading-none">Log a Coffee</h2>
        </div>
      </button>

      {/* Pinned features (0–3, in the user's order) */}
      {pinned.map(t => <FeatureTile key={t.id} tile={t} />)}
      {pinned.length === 0 && <PinHintTile />}

      {/* Everything else */}
      <ViewMoreTile count={moreCount} />

      {/* Admins: always last, never pinnable */}
      {admin && <FeatureTile tile={admin} />}

      {isLogging && (
        <div className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-background/60 backdrop-blur-md p-4 animate-in fade-in duration-300">
          <LogEntryForm
            experienceLevel={experienceLevel}
            initialImportCode={importCode}
            onClose={() => {
              setIsLogging(false)
              setImportCode(null)
            }}
          />
        </div>
      )}
    </div>
  )
}