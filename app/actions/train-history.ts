'use server'

import { createClient } from '@/lib/supabase/server'
import { canUse } from '@/lib/access'
import { redirect } from 'next/navigation'

export interface TrainSideData {
  brew_notes?: string
  scores?: Record<string, number>
  sensory?: Record<string, number | string>
  results?: string
}

export type TrainHistorySession =
  | {
      kind: 'train'
      id: string
      created_at: string
      entry_mode: 'single' | 'multi'
      multi_type: string | null
      scoring_mode: 'simple' | 'sensory_card' | 'brewers_cup' | 'dial_in'
      coffeeAId: string | null
      coffeeBId: string | null
      sessionData: { a?: TrainSideData; b?: TrainSideData; dial_in?: unknown }
    }
  | {
      kind: 'flavor'
      id: string
      created_at: string
      coffeeId: string | null
      brewNotes: string | null
      flavors: string[]
    }

export interface TrainHistoryGroup {
  coffeeId: string | null // null = the "General Sessions" bucket
  coffeeName: string
  roasterName: string | null
  sessions: TrainHistorySession[] // sorted created_at desc
}

export interface TrainHistoryData {
  groups: TrainHistoryGroup[]
  // coffeeId -> display name, so the UI can resolve "vs {other coffee}" for a
  // two-different-coffee session without re-fetching or duplicating session objects.
  coffeeNames: Record<string, string>
}

const GENERAL_BUCKET = '__general__'

export async function getTrainHistory(): Promise<TrainHistoryData> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/')

  const { data: profile } = await supabase
    .from('profiles')
    .select('access_tier, is_admin, approved')
    .eq('id', user.id)
    .single()

  if (profile?.approved !== true) redirect('/pending')
  if (!canUse(profile, 'train')) redirect('/dashboard?error=Access+Restricted')

  // Every query below is explicitly scoped to this user's own id — not just
  // relying on RLS — matching the defense-in-depth convention used across the
  // rest of the app's server actions.
  const [{ data: trainRows }, { data: flavorRows }] = await Promise.all([
    supabase
      .from('train_sessions')
      .select('id, entry_mode, multi_type, scoring_mode, coffee_a_id, coffee_b_id, session_data, created_at')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false }),
    supabase
      .from('flavor_training_sessions')
      .select('id, coffee_id, brew_notes, flavors, created_at')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false }),
  ])

  const trainSessions: TrainHistorySession[] = (trainRows ?? []).map(r => ({
    kind: 'train' as const,
    id: r.id,
    created_at: r.created_at,
    entry_mode: r.entry_mode,
    multi_type: r.multi_type,
    scoring_mode: r.scoring_mode,
    coffeeAId: r.coffee_a_id,
    coffeeBId: r.coffee_b_id,
    sessionData: r.session_data,
  }))

  const flavorSessions: TrainHistorySession[] = (flavorRows ?? []).map(r => ({
    kind: 'flavor' as const,
    id: r.id,
    created_at: r.created_at,
    coffeeId: r.coffee_id,
    brewNotes: r.brew_notes,
    flavors: Array.isArray(r.flavors) ? r.flavors : [],
  }))

  // Collect every distinct coffee id referenced, then resolve names in one
  // query scoped to this user — if an id doesn't belong to (or no longer
  // exists for) this user, it simply won't resolve and falls back to the
  // general bucket rather than ever surfacing another user's coffee data.
  const referencedIds = new Set<string>()
  for (const s of trainSessions) {
    if (s.kind === 'train') {
      if (s.coffeeAId) referencedIds.add(s.coffeeAId)
      if (s.coffeeBId) referencedIds.add(s.coffeeBId)
    }
  }
  for (const s of flavorSessions) {
    if (s.kind === 'flavor' && s.coffeeId) referencedIds.add(s.coffeeId)
  }

  const coffeeMap = new Map<string, { coffee_name: string | null; roaster_name: string }>()
  if (referencedIds.size > 0) {
    const { data: coffees } = await supabase
      .from('coffee_entries')
      .select('id, coffee_name, roaster_name')
      .eq('user_id', user.id)
      .in('id', Array.from(referencedIds))

    for (const c of coffees ?? []) {
      coffeeMap.set(c.id, { coffee_name: c.coffee_name, roaster_name: c.roaster_name })
    }
  }

  const groups = new Map<string, TrainHistoryGroup>()

  const ensureGroup = (coffeeId: string): TrainHistoryGroup => {
    let group = groups.get(coffeeId)
    if (!group) {
      if (coffeeId === GENERAL_BUCKET) {
        group = { coffeeId: null, coffeeName: 'General Sessions', roasterName: null, sessions: [] }
      } else {
        const info = coffeeMap.get(coffeeId)
        group = {
          coffeeId,
          coffeeName: info?.coffee_name || info?.roaster_name || 'Unknown Coffee',
          roasterName: info?.roaster_name ?? null,
          sessions: [],
        }
      }
      groups.set(coffeeId, group)
    }
    return group
  }

  for (const s of trainSessions) {
    if (s.kind !== 'train') continue
    const linkedIds = [s.coffeeAId, s.coffeeBId].filter(
      (id): id is string => !!id && coffeeMap.has(id)
    )
    if (linkedIds.length === 0) {
      ensureGroup(GENERAL_BUCKET).sessions.push(s)
    } else {
      for (const id of linkedIds) ensureGroup(id).sessions.push(s)
    }
  }

  for (const s of flavorSessions) {
    if (s.kind !== 'flavor') continue
    if (s.coffeeId && coffeeMap.has(s.coffeeId)) {
      ensureGroup(s.coffeeId).sessions.push(s)
    } else {
      ensureGroup(GENERAL_BUCKET).sessions.push(s)
    }
  }

  for (const group of groups.values()) {
    group.sessions.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
  }

  const result = Array.from(groups.values())
  result.sort((a, b) => {
    if (a.coffeeId === null) return 1
    if (b.coffeeId === null) return -1
    const aLatest = new Date(a.sessions[0].created_at).getTime()
    const bLatest = new Date(b.sessions[0].created_at).getTime()
    return bLatest - aLatest
  })

  const coffeeNames: Record<string, string> = {}
  for (const [id, info] of coffeeMap.entries()) {
    coffeeNames[id] = info.coffee_name || info.roaster_name || 'Unknown Coffee'
  }

  return { groups: result, coffeeNames }
}
