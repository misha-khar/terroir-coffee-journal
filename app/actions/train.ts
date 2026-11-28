'use server'

import { createClient } from '@/lib/supabase/server'
import { canUse } from '@/lib/access'
import { redirect } from 'next/navigation'

const SCORE_ATTRS = ['aroma', 'flavor', 'aftertaste', 'acidity', 'body', 'balance', 'sweetness', 'mouthfeel', 'overall'] as const
const WEIGHTED_ATTRS = new Set(['acidity', 'body', 'balance'])
const SENSORY_ATTRS = ['aroma', 'acidity', 'body', 'sweetness', 'finish', 'overall'] as const

const VALID_ENTRY_MODES  = new Set(['single', 'multi'])
const VALID_SCORING_MODES = new Set(['simple', 'sensory_card', 'brewers_cup'])
const VALID_MULTI_TYPES  = new Set(['same_coffee_diff_variables', 'two_different_coffees'])
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

function parseScore(value: FormDataEntryValue | null): number {
  const n = parseFloat(String(value ?? '0'))
  return isNaN(n) ? 0 : Math.min(9, Math.max(0, n))
}

function parseUuid(value: FormDataEntryValue | null): string | null {
  if (!value) return null
  const s = String(value)
  return UUID_RE.test(s) ? s : null
}

function buildScores(formData: FormData, side: 'a' | 'b') {
  const scores: Record<string, number> = {}
  let raw_total = 0
  for (const attr of SCORE_ATTRS) {
    const val = parseScore(formData.get(`score_${attr}_${side}`))
    scores[attr] = val
    raw_total += WEIGHTED_ATTRS.has(attr) ? val * 2 : val
  }
  scores.raw_total = Math.round(raw_total * 100) / 100
  return scores
}

function buildSensory(formData: FormData, side: 'a' | 'b') {
  const sensory: Record<string, number | string> = {}
  for (const attr of SENSORY_ATTRS) {
    const raw = parseFloat(String(formData.get(`sensory_${attr}_${side}`) ?? '0'))
    sensory[attr] = isNaN(raw) ? 0 : Math.min(5, Math.max(0, Math.round(raw)))
  }
  sensory.notes = String(formData.get(`sensory_notes_${side}`) ?? '').slice(0, 500)
  return sensory
}

function buildSide(formData: FormData, side: 'a' | 'b', scoringMode: string) {
  const brew_notes = String(formData.get(`brew_notes_${side}`) ?? '')
  if (scoringMode === 'brewers_cup') {
    return { brew_notes, scores: buildScores(formData, side) }
  }
  if (scoringMode === 'sensory_card') {
    return { brew_notes, sensory: buildSensory(formData, side) }
  }
  return { brew_notes, results: String(formData.get(`results_${side}`) ?? '') }
}

export async function saveTrainSession(formData: FormData) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/')

  const { data: profile } = await supabase
    .from('profiles')
    .select('access_tier, is_admin, approved')
    .eq('id', user.id)
    .single()

  if (profile?.approved !== true) {
    redirect('/pending')
  }
  if (!canUse(profile, 'train')) {
    redirect('/dashboard?error=Access+Restricted')
  }

  const entry_mode  = String(formData.get('entry_mode')  ?? '')
  const scoring_mode = String(formData.get('scoring_mode') ?? '')
  const multi_type_raw = String(formData.get('multi_type') ?? '')

  if (!VALID_ENTRY_MODES.has(entry_mode) || !VALID_SCORING_MODES.has(scoring_mode)) {
    redirect('/train?error=Invalid+request')
  }

  const multi_type = VALID_MULTI_TYPES.has(multi_type_raw) ? multi_type_raw : null

  if (entry_mode === 'multi' && !multi_type) {
    redirect('/train?error=Invalid+request')
  }

  const coffee_a_id = parseUuid(formData.get('coffee_a_id'))
  const coffee_b_id = entry_mode === 'multi' ? parseUuid(formData.get('coffee_b_id')) : null

  // Verify referenced coffee entries belong to the current user
  const coffeeIds = [coffee_a_id, coffee_b_id].filter(Boolean) as string[]
  if (coffeeIds.length > 0) {
    const { data: owned } = await supabase
      .from('coffee_entries')
      .select('id')
      .in('id', coffeeIds)
      .eq('user_id', user.id)
    const ownedIds = new Set(owned?.map(r => r.id) ?? [])
    if (coffeeIds.some(id => !ownedIds.has(id))) {
      redirect('/train?error=Invalid+request')
    }
  }

  const session_data: Record<string, unknown> = { a: buildSide(formData, 'a', scoring_mode) }
  if (entry_mode === 'multi') {
    session_data.b = buildSide(formData, 'b', scoring_mode)
  }

  const { error } = await supabase.from('train_sessions').insert({
    user_id: user.id,
    entry_mode,
    multi_type,
    scoring_mode,
    coffee_a_id,
    coffee_b_id,
    session_data,
  })

  if (error) {
    redirect('/train?error=Failed+to+save+session')
  }

  redirect('/dashboard?message=Training+Session+Saved')
}
