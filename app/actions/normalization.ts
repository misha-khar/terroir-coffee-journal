'use server'

import { createClient } from '@/lib/supabase/server'
import { google } from "@ai-sdk/google";
import { generateText } from "ai";
import { revalidatePath } from 'next/cache';

const slugify = (str: string) =>
  str.toLowerCase()
    .trim()
    .replace(/[^a-z0-9]/g, '-')
    .replace(/-+/g, '-'); // Prevent double hyphens

/**
 * Ghost Clerk: Background Neural Normalization & Re-Indexing
 */
export async function ghostClerkNormalize(entryId: string, rawData: {
  coffee_name: string;
  roaster_name: string;
  origin_country: string;
  metadata: any;
}) {
  const supabase = await createClient();

  try {
    // 1. Fetch Master List for Context
    const { data: roasters } = await supabase.from('roasters').select('name');
    const masterList = roasters?.map(r => r.name) || [];

    // 2. Intelligence: Gemini 1.5 Flash
    const { text: canonicalName } = await generateText({
      model: google("gemini-2.0-flash-lite"),
      system: `You are a data normalizer for a specialty coffee database. Your job is to deduplicate roaster names.`,
      prompt: `Input: "${rawData.roaster_name}"
               Master List: [${masterList.join(', ')}]
               Task: If the input matches an item in the list (considering 'The' prefixes, typos, or casing), return the EXACT name from the list.
               Otherwise, return the input exactly. 
               Respond with the name ONLY.`,
    });

    const cleanedName = canonicalName.trim();
    const wasChanged = cleanedName !== rawData.roaster_name;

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