'use server'

import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'

const SCORE_ATTRS = ['aroma', 'flavor', 'aftertaste', 'acidity', 'body', 'balance', 'sweetness', 'mouthfeel', 'overall'] as const
const WEIGHTED_ATTRS = new Set(['acidity', 'body', 'balance'])

function parseScore(value: FormDataEntryValue | null): number {
  const n = parseFloat(String(value ?? '0'))
  return isNaN(n) ? 0 : Math.min(9, Math.max(0, n))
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

function buildSide(formData: FormData, side: 'a' | 'b', scoringMode: string) {
  const brew_notes = String(formData.get(`brew_notes_${side}`) ?? '')
  if (scoringMode === 'brewers_cup') {
    return { brew_notes, scores: buildScores(formData, side) }
  }
  return { brew_notes, results: String(formData.get(`results_${side}`) ?? '') }
}

export async function saveTrainSession(formData: FormData) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/')

  const { data: profile } = await supabase
    .from('profiles')
    .select('is_tester')
    .eq('id', user.id)
    .single()

  if (profile?.is_tester !== true) {
    redirect('/dashboard?error=Access+Restricted')
  }

  const entry_mode = String(formData.get('entry_mode') ?? 'single')
  const multi_type = formData.get('multi_type') ? String(formData.get('multi_type')) : null
  const scoring_mode = String(formData.get('scoring_mode') ?? 'simple')
  const coffee_a_id = formData.get('coffee_a_id') ? String(formData.get('coffee_a_id')) : null
  const coffee_b_raw = formData.get('coffee_b_id')
  const coffee_b_id = entry_mode === 'multi' && coffee_b_raw ? String(coffee_b_raw) : null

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
