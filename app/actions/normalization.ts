'use server'

import { createClient } from '@/lib/supabase/server'
import { google } from "@ai-sdk/google";
import { generateText } from "ai";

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

    // 3. Forensic Re-Indexing: If the name changed, we MUST update the slug
    if (cleanedName !== rawData.roaster_name) {
      // Re-run your slugify logic on the new name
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

    // 4. Update the Master List so the AI remembers this for future logs
    await supabase.from('roasters').upsert({ name: cleanedName }, { onConflict: 'name' });

  } catch (error) {
    console.error("Ghost Clerk background task failed:", error);
  }
}