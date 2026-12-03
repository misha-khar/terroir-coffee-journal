'use server'

import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { google } from "@ai-sdk/google";
import { generateText } from "ai";

// Cost guard for the AI call: per entry and per user, per hour. Runs are
// counted from normalization_logs (admin-only to users, so read with the
// service role after the ownership check). Fails closed.
const MAX_RUNS_PER_ENTRY_PER_HOUR = 3
const MAX_RUNS_PER_USER_PER_HOUR = 30

async function underNormalizationLimit(userId: string, entryId: string): Promise<boolean> {
  try {
    const admin = createAdminClient()
    const since = new Date(Date.now() - 3_600_000).toISOString()
    const [perEntry, perUser] = await Promise.all([
      admin.from('normalization_logs').select('id', { count: 'exact', head: true })
        .eq('entry_id', entryId).gte('created_at', since),
      admin.from('normalization_logs').select('id, coffee_entries!inner(user_id)', { count: 'exact', head: true })
        .eq('coffee_entries.user_id', userId).gte('created_at', since),
    ])
    if (perEntry.error || perUser.error) {
      console.error('Normalization limit check failed:', perEntry.error?.message ?? perUser.error?.message)
      return false
    }
    return (perEntry.count ?? 0) < MAX_RUNS_PER_ENTRY_PER_HOUR && (perUser.count ?? 0) < MAX_RUNS_PER_USER_PER_HOUR
  } catch {
    return false
  }
}

const slugify = (str: string) =>
  str.toLowerCase()
    .trim()
    .replace(/[^a-z0-9]/g, '-')
    .replace(/-+/g, '-'); // Prevent double hyphens

export async function ghostClerkNormalize(entryId: string, rawData: {
  coffee_name: string;
  roaster_name: string;
  origin_country: string;
  metadata: { variety?: string | null; process?: string | null } | null;
}) {
  const supabase = await createClient();

  try {
    // 0. AuthZ: this is an exported server action, so it is a directly-callable
    // endpoint. Only the authenticated owner of the entry may trigger normalization —
    // otherwise an attacker could burn AI quota and write to shared/admin tables.
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    if (!UUID_RE.test(entryId)) return;

    const { data: owned } = await supabase
      .from('coffee_entries')
      .select('id')
      .eq('id', entryId)
      .eq('user_id', user.id)
      .maybeSingle();
    if (!owned) return;

    // Bound the free-text roaster name before it reaches the model.
    const rawRoaster = (rawData.roaster_name || '').slice(0, 120);
    if (!rawRoaster) return;

    // 1. Fetch Master List for Context
    const { data: roasters } = await supabase.from('roasters').select('name');
    const masterList = roasters?.map(r => r.name) || [];

    // Already exactly a known roaster: nothing to normalise, no AI call.
    if (masterList.includes(rawRoaster)) return;

    // Cost guard before the AI call (skips quietly; the entry is already saved).
    if (!(await underNormalizationLimit(user.id, entryId))) return;

    // 2. Intelligence: Refined Prompt for stricter matching
    const { text: canonicalName } = await generateText({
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

    const cleanedName = canonicalName.trim();
    // Guard against an empty/garbage model response corrupting the roaster name.
    if (!cleanedName) return;
    const wasChanged = cleanedName !== rawRoaster;

    // 1. LOG THE EVENT: Record the AI's decision in the feed table
    await supabase.from('normalization_logs').insert({
      entry_id: entryId,
      original_name: rawData.roaster_name,
      normalized_name: cleanedName,
      was_changed: wasChanged
    });

    if (wasChanged) {
      const newSlug = [
        `r:${slugify(cleanedName)}`,
        `c:${slugify(rawData.coffee_name)}`,
        `o:${slugify(rawData.origin_country)}`,
        `v:${slugify(rawData.metadata?.variety || 'na')}`,
        `p:${slugify(rawData.metadata?.process || 'na')}`
      ].join('|');

      await supabase
        .from('coffee_entries')
        .update({ 
          roaster_name: cleanedName,
          canonical_slug: newSlug 
        })
        .eq('id', entryId);
    }

    // 2. UPSERT ROASTER: Now including an 'is_verified' flag for the UI
    await supabase.from('roasters').upsert({ 
      name: cleanedName,
      is_verified: true // AI processed this roaster
    }, { onConflict: 'name' });

  } catch (error) {
    console.error("Ghost Clerk background task failed:", error);
  }
}
