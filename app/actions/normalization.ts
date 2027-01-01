'use server'

import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { google } from "@ai-sdk/google";
import { generateText } from "ai";
import { isPlainRoasterName } from '@/lib/coffee-extract'
import { ACCESS_TIER, isAdmin, toAccessTier } from '@/lib/access'
import { claimUsage } from '@/lib/usage-limit'

// Cost guard for the AI call: per entry, per hour, counted from
// normalization_logs (admin-only to users, so read with the service role after
// the ownership check). claimUsage adds the per-person and daily limits.
const MAX_RUNS_PER_ENTRY_PER_HOUR = 3

async function underEntryLimit(admin: ReturnType<typeof createAdminClient>, entryId: string): Promise<boolean> {
  const since = new Date(Date.now() - 3_600_000).toISOString()
  const { count, error } = await admin.from('normalization_logs').select('id', { count: 'exact', head: true })
    .eq('entry_id', entryId).gte('created_at', since)
  if (error) console.error('Normalization limit check failed:', error.message)
  return !error && (count ?? 0) < MAX_RUNS_PER_ENTRY_PER_HOUR
}

const PEOPLE_TO_LIST_ROASTER = 3

async function loggedByEnough(admin: ReturnType<typeof createAdminClient>, roaster: string): Promise<boolean> {
  const { data, error } = await admin.from('coffee_entries').select('user_id').eq('roaster_name', roaster).limit(1000)
  if (error) console.error('Roaster check failed:', error.message)
  return new Set((data ?? []).map(r => r.user_id)).size >= PEOPLE_TO_LIST_ROASTER
}

const slugify = (str: string) =>
  str.toLowerCase()
    .trim()
    .replace(/[^a-z0-9]/g, '-')
    .replace(/-+/g, '-'); // Prevent double hyphens

export async function ghostClerkNormalize(entryId: string) {
  const supabase = await createClient();

  try {
    // 0. AuthZ: this is an exported server action, so it is a directly-callable
    // endpoint. Only an approved owner of the entry may trigger normalization, and
    // the names come from the saved entry, never from the caller.
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    if (!UUID_RE.test(entryId)) return;

    const { data: me } = await supabase.from('profiles').select('approved, is_admin, access_tier').eq('id', user.id).single();
    if (me?.approved !== true) return;

    const { data: entry } = await supabase
      .from('coffee_entries')
      .select('coffee_name, roaster_name, origin_country, metadata')
      .eq('id', entryId)
      .eq('user_id', user.id)
      .maybeSingle();
    // Only plain, short names reach the model or the shared list.
    if (!entry || !isPlainRoasterName(entry.roaster_name)) return;
    const rawRoaster = entry.roaster_name;
    if (rawRoaster.trim().toLowerCase() === 'unknown') return; // no roaster given

    // 1. Fetch Master List for Context
    const { data: roasters } = await supabase.from('roasters').select('name');
    const masterList = (roasters ?? []).map(r => r.name).filter(isPlainRoasterName);

    // Already exactly a known roaster: nothing to normalise, no AI call.
    if (masterList.includes(rawRoaster)) return;

    // Cost guard before the AI call (skips quietly; the entry is already saved).
    const admin = createAdminClient();
    if (!(await underEntryLimit(admin, entryId))) return;
    if (await claimUsage(user.id, 'roaster')) return;

    // 2. Intelligence: Refined Prompt for stricter matching
    const { text } = await generateText({
      model: google("gemini-3.5-flash-lite"),
      system: `You are a precision data normalizer for a specialty coffee database.
               Your job is to deduplicate entries ONLY when they are clear typos or casing errors.`,
      prompt: `Input: "${rawRoaster}"
               Master List: [${masterList.join(', ')}]
               
               Task: 
               1. If the input matches an item in the list (ignoring 'The', typos, or casing), return the EXACT name from the list.
               2. CRITICAL: If the input is a DISTINCT BRAND that just looks or sounds similar (e.g., "Vigilante" vs "Vignette"), 
                  return the input exactly as provided. Do NOT merge distinct specialty coffee brands.
               
               Return the name ONLY.`,
    });

    // The model may only pick a name already on the list. Anything else means
    // "no match", and the name stays as the user typed it.
    const answer = text.trim().replace(/^"(.*)"$/, '$1');
    const cleanedName = masterList.find(n => n === answer) ?? rawRoaster;
    const wasChanged = cleanedName !== rawRoaster;

    // 1. LOG THE EVENT: Record the AI's decision in the feed table
    // (written by the server: users can't write to it or to the roaster list)
    const { error: logError } = await admin.from('normalization_logs').insert({
      entry_id: entryId,
      original_name: rawRoaster,
      normalized_name: cleanedName,
      was_changed: wasChanged
    });
    if (logError) console.error('Normalization log failed:', logError.message);

    if (wasChanged) {
      const meta = entry.metadata as { variety?: string | null; process?: string | null } | null;
      const newSlug = [
        `r:${slugify(cleanedName)}`,
        `c:${slugify(entry.coffee_name || 'unknown')}`,
        `o:${slugify(entry.origin_country || 'unknown')}`,
        `v:${slugify(meta?.variety || 'na')}`,
        `p:${slugify(meta?.process || 'na')}`
      ].join('|');

      await supabase
        .from('coffee_entries')
        .update({ 
          roaster_name: cleanedName,
          canonical_slug: newSlug 
        })
        .eq('id', entryId)
        .eq('user_id', user.id);
    }

    // A name the list doesn't have would be suggested to everyone. From a Standard
    // account, which anyone can open, it waits until a few people have logged it.
    if (!masterList.includes(cleanedName) && !isAdmin(me) && toAccessTier(me.access_tier) === ACCESS_TIER.GLOBAL && !(await loggedByEnough(admin, cleanedName))) return;

    // 2. UPSERT ROASTER: Now including an 'is_verified' flag for the UI
    const { error: roasterError } = await admin.from('roasters').upsert({ 
      name: cleanedName,
      is_verified: true // AI processed this roaster
    }, { onConflict: 'name' });
    if (roasterError) console.error('Roaster list update failed:', roasterError.message);

  } catch (error) {
    console.error("Ghost Clerk background task failed:", error);
  }
}
