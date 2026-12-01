'use server'

import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { BREW_HISTORY_MAX, type BrewHistoryItem } from '@/lib/brew-history'
import {
  SAVED_PER_COFFEE_MAX, SAVED_TOTAL_MAX, SAVED_NOTE_MAX, coffeeKey, toSaved, savedForPrompt, type SavedRecipe,
} from '@/lib/saved-recipes'
import { google } from '@ai-sdk/google'
import { generateText } from 'ai'
import { canUse } from '@/lib/access'
import { extractJson, checkExtractionRateLimit } from '@/lib/coffee-extract'
import { splitList, settingOf, toRatingNum } from '@/lib/palate'
import {
  buildBrewPrompt, sanitizeRecipe, cleanText, NotACoffeeError,
  EQUIPMENT_MAX, CONDITIONS_MAX, BREW_DESCRIPTION_MIN, BREW_DESCRIPTION_MAX,
  BREW_MAX_IMAGES, BREW_MAX_IMAGE_CHARS, BREW_MAX_PAST,
  type BrewRecipe, type BrewCoffee, type PastBrew,
} from '@/lib/brew-buddy'

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const BASE64_RE = /^[A-Za-z0-9+/]+={0,2}$/

/** Signed in, approved, and allowed Brew Buddy (Beta Tester or admin). */
async function getBrewUser() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { supabase, user: null, profile: null, error: 'Not signed in.' }
  const { data: profile } = await supabase.from('profiles')
    .select('approved, is_admin, access_tier, brew_equipment').eq('id', user.id).single()
  if (!profile?.approved) return { supabase, user: null, profile: null, error: 'Account pending approval.' }
  if (!canUse(profile, 'brewBuddy')) return { supabase, user: null, profile: null, error: "Brew Buddy isn't enabled for your account." }
  return { supabase, user, profile, error: null }
}

export async function saveBrewEquipment(text: string): Promise<{ ok: true; equipment: string | null } | { error: string }> {
  const { supabase, user, error } = await getBrewUser()
  if (!user) return { error: error! }
  if (typeof text !== 'string') return { error: 'Invalid input.' }
  const trimmed = text.trim()
  const cleaned = trimmed === '' ? null : cleanText(trimmed, EQUIPMENT_MAX)
  if (trimmed !== '' && cleaned === null) return { error: `Keep it under ${EQUIPMENT_MAX} characters.` }
  const { error: saveErr } = await supabase.from('profiles')
    .update({ brew_equipment: cleaned, updated_at: new Date().toISOString() }).eq('id', user.id)
  if (saveErr) return { error: "Couldn't save your gear. Please try again." }
  revalidatePath('/settings'); revalidatePath('/brew')
  return { ok: true, equipment: cleaned }
}

export type BrewInput =
  | { source: 'text'; description: string; conditions?: string }
  | { source: 'photo'; images: string[]; conditions?: string }
  | { source: 'entry'; entryId: string; conditions?: string }

export type BrewResponse =
  | { recipe: BrewRecipe; saved: BrewHistoryItem | null; error?: undefined }
  | { error: string; recipe?: undefined; saved?: undefined }

/**
 * Save a recipe and delete the user's older ones beyond the newest two.
 * Best effort: a storage failure never loses the recipe the user is looking at.
 */
async function saveRecipe(userId: string, recipe: BrewRecipe, conditions: string | null): Promise<BrewHistoryItem | null> {
  try {
    const admin = createAdminClient()
    const { data: row, error } = await admin.from('brew_recipes')
      .insert({ user_id: userId, recipe, conditions }).select('id, created_at').single()
    if (error || !row) { console.error('Brew recipe save failed:', error?.message); return null }
    const { data: all } = await admin.from('brew_recipes').select('id, created_at')
      .eq('user_id', userId).order('created_at', { ascending: false })
    const old = (all ?? []).slice(BREW_HISTORY_MAX).map(r => r.id as string)
    if (old.length) {
      const { error: delErr } = await admin.from('brew_recipes').delete().eq('user_id', userId).in('id', old)
      if (delErr) console.error('Brew recipe prune failed:', delErr.message)
    }
    return { id: row.id as string, at: row.created_at as string, conditions, recipe }
  } catch (err) {
    console.error('Brew recipe save failed:', err instanceof Error ? err.message : err)
    return null
  }
}

const key = (roaster: unknown, name: unknown) =>
  `${String(roaster ?? '').trim().toLowerCase()}|${String(name ?? '').trim().toLowerCase()}`

export async function suggestBrewRecipe(input: BrewInput): Promise<BrewResponse> {
  const { supabase, user, profile, error } = await getBrewUser()
  if (!user || !profile) return { error: error! }

  const raw = (typeof input === 'object' && input !== null && !Array.isArray(input) ? input : {}) as Record<string, unknown>

  // Optional conditions for this brew.
  let conditions: string | null = null
  if (raw.conditions !== undefined && raw.conditions !== null && String(raw.conditions).trim() !== '') {
    conditions = cleanText(raw.conditions, CONDITIONS_MAX)
    if (!conditions) return { error: `Keep your notes for this brew under ${CONDITIONS_MAX} characters.` }
  }

  // Exactly one way of giving the coffee.
  let images: string[] = []
  let description: string | undefined
  let entryId: string | undefined
  if (raw.source === 'text') {
    const d = cleanText(raw.description, BREW_DESCRIPTION_MAX, BREW_DESCRIPTION_MIN)
    if (!d) return { error: `Describe the coffee in a few words (up to ${BREW_DESCRIPTION_MAX} characters).` }
    description = d
  } else if (raw.source === 'photo') {
    if (!Array.isArray(raw.images) || raw.images.length === 0 || raw.images.length > BREW_MAX_IMAGES) {
      return { error: 'Add one or two photos of the bag.' }
    }
    for (const img of raw.images) {
      if (typeof img !== 'string' || img.length === 0 || img.length > BREW_MAX_IMAGE_CHARS || !BASE64_RE.test(img)) {
        return { error: 'That photo is too large or unreadable — try another.' }
      }
    }
    images = raw.images as string[]
  } else if (raw.source === 'entry') {
    if (typeof raw.entryId !== 'string' || !UUID_RE.test(raw.entryId)) return { error: 'Pick a coffee from your journal.' }
    entryId = raw.entryId
  } else {
    return { error: 'Describe the coffee, add a photo, or pick one from your journal.' }
  }

  const limited = await checkExtractionRateLimit(supabase, user.id)
  if (limited) return { error: limited }

  // The chosen journal entry (must be the caller's own) and their past brews of it.
  let entry: BrewCoffee | undefined
  let past: PastBrew[] = []
  let saved: SavedRecipe[] = []
  if (entryId) {
    const { data: e } = await supabase.from('coffee_entries')
      .select('coffee_name, roaster_name, origin_country, flavor_notes, metadata')
      .eq('id', entryId).eq('user_id', user.id).maybeSingle()
    if (!e) return { error: "Couldn't find that coffee in your journal." }
    const meta = (e.metadata ?? {}) as Record<string, unknown>
    entry = {
      name: e.coffee_name ?? null, roaster: e.roaster_name ?? null,
      origin: splitList(e.origin_country, 4), process: splitList(meta.process, 3),
      variety: splitList(meta.variety, 4), flavor_notes: splitList(Array.isArray(e.flavor_notes) ? e.flavor_notes : [], 8),
    }
    const { data: rows } = await supabase.from('coffee_entries')
      .select('coffee_name, roaster_name, brewing_type, entry_type, rating, notes, logged_at, created_at')
      .eq('user_id', user.id).order('created_at', { ascending: false }).limit(500)
    const k = key(e.roaster_name, e.coffee_name)
    const { data: savedRows } = await supabase.from('saved_recipes')
      .select('id, entry_id, created_at, note, conditions, coffee_name, roaster_name, recipe')
      .eq('user_id', user.id).order('created_at', { ascending: false }).limit(SAVED_TOTAL_MAX)
    saved = toSaved(savedRows ?? []).filter(s => coffeeKey(s.roaster, s.coffeeName) === coffeeKey(e.roaster_name, e.coffee_name))
    past = (rows ?? []).filter(r => key(r.roaster_name, r.coffee_name) === k).slice(0, BREW_MAX_PAST).map(r => ({
      method: r.brewing_type ?? null,
      setting: settingOf(r.entry_type),
      rating: toRatingNum(r.rating),
      notes: typeof r.notes === 'string' ? r.notes.slice(0, 400) : null,
      date: String(r.logged_at ?? r.created_at ?? '').slice(0, 10) || null,
    }))
  }

  // Their palate profile, if one exists (read only; never rebuilt here).
  const { data: palateRow } = await supabase.from('palate_profiles').select('profile').eq('user_id', user.id).maybeSingle()
  const pp = (palateRow?.profile ?? null) as { headline?: string | null; loves?: string[]; less_keen?: string[] } | null
  const palate = pp ? { headline: pp.headline ?? null, loves: pp.loves ?? [], less_keen: pp.less_keen ?? [] } : null

  const prompt = buildBrewPrompt({
    source: raw.source as 'text' | 'photo' | 'entry',
    description, entry, past, saved: savedForPrompt(saved),
    equipment: (profile.brew_equipment as string | null) ?? null,
    conditions, palate,
  })

  let text: string
  try {
    ;({ text } = await generateText({
      model: google('gemini-3.5-flash-lite'),
      maxRetries: 0,
      messages: [{
        role: 'user',
        content: [
          ...images.map(b64 => ({ type: 'image' as const, image: b64, mimeType: 'image/jpeg' as const })),
          { type: 'text' as const, text: prompt },
        ],
      }],
    }))
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err)
    if (msg.includes('429') || /resource.?exhausted|rate.?limit/i.test(msg)) {
      return { error: 'The AI service is busy right now — please wait a moment and try again.' }
    }
    console.error('Brew Buddy error:', msg)
    return { error: 'Something went wrong — please try again.' }
  }

  // Count the call against the shared budget whether or not the reply is usable.
  await supabase.from('image_extract_log').insert({ user_id: user.id })

  try {
    const recipe = sanitizeRecipe(JSON.parse(extractJson(text)))
    return { recipe, saved: await saveRecipe(user.id, recipe, conditions) }
  } catch (err) {
    if (err instanceof NotACoffeeError) {
      return { error: raw.source === 'photo'
        ? "Couldn't find a coffee bag in that photo — try a clear shot of the label."
        : "Couldn't tell which coffee that is — add the roaster or origin." }
    }
    return { error: "Couldn't put a recipe together this time — please try again." }
  }
}

// ── Saved ("starred") recipes ───────────────────────────────────────────────

export type SaveRecipeResponse = { saved: SavedRecipe; error?: undefined } | { error: string; saved?: undefined }

/**
 * Star a recipe onto one of the user's own journal coffees. The recipe is
 * re-checked here (it comes from the browser), and the limits are enforced:
 * 5 per coffee, 100 in total.
 */
export async function saveRecipeToCoffee(input: { recipe: unknown; entryId: string; conditions?: string | null; note?: string | null }): Promise<SaveRecipeResponse> {
  const { supabase, user, error } = await getBrewUser()
  if (!user) return { error: error! }
  const raw = (typeof input === 'object' && input !== null ? input : {}) as Record<string, unknown>
  if (typeof raw.entryId !== 'string' || !UUID_RE.test(raw.entryId)) return { error: 'Pick a coffee from your journal.' }

  let recipe: BrewRecipe
  try { recipe = sanitizeRecipe(raw.recipe) } catch { return { error: "That recipe couldn't be saved." } }

  let note: string | null = null
  if (raw.note !== undefined && raw.note !== null && String(raw.note).trim() !== '') {
    note = cleanText(raw.note, SAVED_NOTE_MAX)
    if (!note) return { error: `Keep the note under ${SAVED_NOTE_MAX} characters.` }
  }
  let conditions: string | null = null
  if (raw.conditions !== undefined && raw.conditions !== null && String(raw.conditions).trim() !== '') {
    conditions = cleanText(raw.conditions, CONDITIONS_MAX)
  }

  const { data: entry } = await supabase.from('coffee_entries')
    .select('id, coffee_name, roaster_name').eq('id', raw.entryId).eq('user_id', user.id).maybeSingle()
  if (!entry) return { error: "Couldn't find that coffee in your journal." }

  const { data: mine, error: listErr } = await supabase.from('saved_recipes')
    .select('id, coffee_name, roaster_name').eq('user_id', user.id).limit(SAVED_TOTAL_MAX + 1)
  if (listErr) return { error: "Couldn't save right now — try again." }
  if ((mine ?? []).length >= SAVED_TOTAL_MAX) return { error: `You have ${SAVED_TOTAL_MAX} saved recipes. Remove some to save more.` }
  const k = coffeeKey(entry.roaster_name, entry.coffee_name)
  if ((mine ?? []).filter(m => coffeeKey(m.roaster_name, m.coffee_name) === k).length >= SAVED_PER_COFFEE_MAX) {
    return { error: `You already have ${SAVED_PER_COFFEE_MAX} saved recipes for this coffee. Remove one to save another.` }
  }

  const { data: row, error: insErr } = await createAdminClient().from('saved_recipes').insert({
    user_id: user.id, entry_id: entry.id, coffee_name: entry.coffee_name ?? null, roaster_name: entry.roaster_name ?? null,
    note, conditions, recipe,
  }).select('id, created_at').single()
  if (insErr || !row) {
    // The database enforces the limits too (parallel requests can't slip past).
    if (insErr?.message?.includes('saved_recipes_limit_per_coffee')) {
      return { error: `You already have ${SAVED_PER_COFFEE_MAX} saved recipes for this coffee. Remove one to save another.` }
    }
    if (insErr?.message?.includes('saved_recipes_limit_total')) {
      return { error: `You have ${SAVED_TOTAL_MAX} saved recipes. Remove some to save more.` }
    }
    return { error: "Couldn't save right now — try again." }
  }
  revalidatePath('/brew'); revalidatePath('/archive')
  return { saved: {
    id: row.id as string, entryId: entry.id as string, at: row.created_at as string, note, conditions,
    coffeeName: entry.coffee_name ?? null, roaster: entry.roaster_name ?? null, recipe,
  } }
}

export async function removeSavedRecipe(id: string): Promise<{ ok: true } | { error: string }> {
  const { user, error } = await getBrewUser()
  if (!user) return { error: error! }
  if (typeof id !== 'string' || !UUID_RE.test(id)) return { error: 'Invalid recipe.' }
  const { error: delErr } = await createAdminClient().from('saved_recipes').delete().eq('id', id).eq('user_id', user.id)
  if (delErr) return { error: "Couldn't remove it — try again." }
  revalidatePath('/brew'); revalidatePath('/archive')
  return { ok: true }
}
