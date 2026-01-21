// app/actions.ts
"use server";

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import BadWordsNext from 'bad-words-next'
import en from 'bad-words-next/lib/en'
import { google } from "@ai-sdk/google";
import { generateText } from "ai";

const badwords = new BadWordsNext({ data: en });

/**
 * AUTHENTICATION ACTIONS
 */

export async function login(formData: FormData) {
  const supabase = await createClient()
  const email = formData.get('email') as string
  const password = formData.get('password') as string

  const { error } = await supabase.auth.signInWithPassword({
    email,
    password,
  })

  if (error) {
    redirect('/?error=Invalid credentials')
  }

  revalidatePath('/', 'layout')
  redirect('/dashboard')
}

export async function signup(formData: FormData) {
  const supabase = await createClient()
  const email = formData.get('email') as string
  const password = formData.get('password') as string
  const confirmPassword = formData.get('confirm_password') as string

  if (password !== confirmPassword) {
    redirect(`/?error=${encodeURIComponent("Passwords do not match.")}`)
  }

  const { error } = await supabase.auth.signUp({
    email,
    password,
  })

  if (error) {
    let message = error.message
    if (error.message.includes("already registered")) {
      message = "This email is already associated with an archive."
    } else if (error.message.includes("at least 6 characters")) {
      message = "Password must be at least 6 characters."
    }
    redirect(`/?error=${encodeURIComponent(message)}`)
  }

  redirect('/? message=Check your email to verify your identity.')
}

export async function signInWithGoogle() {
  const supabase = await createClient()
  const origin = process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000'

  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: {
      redirectTo: `${origin}/auth/callback`,
    },
  })

  if (data?.url) redirect(data.url)
}

export async function signOut() {
  const supabase = await createClient()
  await supabase.auth.signOut()
  revalidatePath('/', 'layout')
  redirect('/')
}

/**
 * USER PROFILE & SETTINGS
 */

export async function updateProfile(prevState: any, formData: FormData) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: "Identify yourself to update credentials." }

  const screenName = formData.get('screen_name') as string
  const experienceLevel = formData.get('experience_level') as string
  
  // HTML Checkboxes send "on" if checked, otherwise they are null
  const globalRoasterSearch = formData.get('global_roaster_search') === 'on'

  if (badwords.check(screenName)) {
    return { error: "Please choose a more appropriate screen name." }
  }

  const { error } = await supabase.auth.updateUser({
    data: {
      screen_name: screenName,
      experience_level: experienceLevel,
      global_roaster_search: globalRoasterSearch // ENSURE THIS IS SAVED
    }
  })

  if (error) return { error: error.message }

  revalidatePath('/settings')
  
  // Return the new value so the UI can confirm it
  return { 
    success: "Archive profile synchronized.",
    newGlobalSearch: globalRoasterSearch 
  }
}

export async function deleteUserAccount() {
  const supabase = await createClient()
  const { error } = await supabase.rpc('delete_user_account')

  if (error) {
    console.error("Error deleting account:", error.message)
    redirect("/settings?error=Failed to delete account")
  }

  await supabase.auth.signOut()
  revalidatePath("/", "layout")
  redirect("/")
}

/**
 * COFFEE LOG LOGIC
 * Handles both the creation of new entries and updates to existing ones.
 * Includes a fuzzy matching check for the community roasters table.
 */
export async function upsertCoffeeLog(id: string | null, prevState: any, formData: FormData) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  
  if (!user) return { error: "Unauthorized" }

  const roasterName = formData.get('roaster_name') as string

  // GLOBAL ROASTER CHECK WITH FUZZY MATCHING
  // This prevents the 'roasters' table from being polluted with slight variations
  // of the same name while keeping the shared autocomplete list clean.
  if (roasterName) {
    // We call the custom RPC function created in Supabase to check for high-similarity matches
    const { data: isCloseMatch } = await supabase
      .rpc('check_roaster_similarity', { 
        input_name: roasterName,
        threshold: 0.6 // 60% similarity threshold to detect near-duplicates
      })

    // Only insert into the global table if no "close enough" roaster exists
    if (!isCloseMatch) {
      await supabase.from('roasters').insert({ name: roasterName })
    }
  }

  // Construct the entry payload
  const payload = {
    user_id: user.id,
    coffee_name: (formData.get('coffee_name') as string) || null,
    roaster_name: roasterName,
    origin_country: formData.get('origin_country') as string,
    entry_type: formData.get('entry_type') as string,
    cafe_name: (formData.get('cafe_name') as string) || null,
    brewing_type: (formData.get('brewing_type') as string) || null,
    logged_at: (formData.get('logged_at') as string) || new Date().toISOString().split('T')[0],
    buy_again: (formData.get('buy_again') as string) || null,
    rating: parseFloat(formData.get('rating') as string),
    flavor_notes: formData.getAll('flavor_notes') as string[],
    notes: (formData.get('notes') as string) || '',
    metadata: {
      variety: (formData.get('variety') as string) || null,
      elevation: (formData.get('elevation') as string) || null,
      process: (formData.get('process') as string) || null,
      caffeine: (formData.get('caffeine') as string) || '4',
    }
  }

  // Decide between UPDATE (for existing logs) and INSERT (for new logs)
  const query = id
    ? supabase.from('coffee_entries').update(payload).eq('id', id).eq('user_id', user.id)
    : supabase.from('coffee_entries').insert(payload)

  const { error } = await query
  
  if (error) return { error: error.message }

  // Clear cache for the dashboard to show new data in real-time
  revalidatePath('/dashboard')
  
  // If it was a new entry, send the user back to the dashboard view
  if (!id) redirect('/dashboard')
  
  return { success: true }
}

export async function deleteCoffeeLog(id: string) {
  const supabase = await createClient()
  const { error } = await supabase.from('coffee_entries').delete().eq('id', id)
  if (error) throw new Error(error.message)
  revalidatePath('/dashboard')
}

/**
 * SUPPORT & FEEDBACK (Discord Webhook Approach)
 */
export async function submitSupportRequest(formData: FormData) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) return { error: "Identify yourself to submit feedback." };

  const type = formData.get('type') as string;
  const description = formData.get('description') as string;
  const webhookUrl = process.env.DISCORD_WEBHOOK_URL;

  if (!webhookUrl) return { error: "System configuration error." };

  try {
    const discordPayload = {
      embeds: [{
        title: `🆕 ${type}`,
        color: type === 'Bug Report' ? 0xff4b4b : 0x7289da,
        fields: [
          { name: "User Identity", value: user.email, inline: true },
          { name: "Category", value: type, inline: true },
          { name: "Description", value: description }
        ],
        timestamp: new Date().toISOString(),
        footer: { text: "Terroir Archive Transmission System" }
      }]
    };

    const response = await fetch(webhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(discordPayload),
    });

    if (!response.ok) throw new Error('Network response was not ok');

    return { success: true };
  } catch (error: any) {
    console.error("Transmission error:", error);
    return { error: "Failed to send transmission." };
  }
}

/**
 * ANALYZE COFFEE ARCHIVE (Buying & Ordering Focus)
 */
export async function analyzePalateMetrics() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  // 1. Authentication & Feature Gate
  if (!user) return { error: "Identify yourself to unlock insights." };

  const isTester = user.user_metadata?.is_tester === true;
  if (!isTester) {
    return { error: "Access Restricted: You are not currently in the testing cohort." };
  }

  // 2. Resolve Experience Level & Sensory Instructions
  // Mapping specific tiers to retail-focused LLM guidance
  type ExperienceLevel = 'Beginner' | 'Home Pro' | 'Barista';
  const experienceLevel = (user.user_metadata?.experience_level as ExperienceLevel) || 'Beginner';

  const levelInstructions: Record<ExperienceLevel, string> = {
    'Beginner': `Focus on "Profile Buying." Recommend broad flavor categories (e.g., 'Smooth & Nutty') found on standard retail labels. Explain regions simply (e.g., 'Central American coffees are often like chocolate'). Avoid technical jargon.`,
    'Home Pro': `Focus on "Retail Nuance." Discuss processing methods (Honey, Natural, Washed) and elevation. Help them identify roaster styles (e.g., 'Nordic Light' vs. 'Modern Medium') and specific botanical varietals.`,
    'Barista': `Focus on "Advanced Curation." Discuss micro-lot specificities, rare varietals (Sidra, Gesha, Wush Wush), and experimental fermentation. Focus on navigating "Competition Series" or "Limited Release" retail menus with high sensory precision.`
  };

  const selectedInstructions = levelInstructions[experienceLevel];

  // 3. Data Extraction (Intrinsic Sensory Attributes Only)
  const { data: logs } = await supabase
    .from('coffee_entries')
    .select('origin_country, rating, flavor_notes, notes, metadata')
    .eq('user_id', user.id);

  if (!logs || logs.length < 3) {
    return { error: "Log at least 3 coffees to calibrate the curation engine." };
  }

  try {
    // 4. LLM Generation
    const { text } = await generateText({
      model: google("gemini-2.0-flash"),
      prompt: `Act as a professional Coffee Curator and Retail Consultant. 
      Your audience is a coffee ${experienceLevel}.
      
      CORE DIRECTIVE: Generate a "Buying & Ordering Guide" based on their log history. 
      DO NOT discuss brewing equipment, techniques, or recipes. Focus exclusively on what they should BUY or ORDER.
      
      ADAPT SENSORY DEPTH: ${selectedInstructions}
  
      Format strictly in Markdown:
      1. ## Your Buying Profile (Summary of the 'Bag Attributes' they gravitate toward based on 3 distinct patterns)
      2. ## Next Retail Discovery (2-3 specific coffee regions, producers, or varietals to look for on their next bag purchase)
      3. ## The Cafe Order (Specific descriptors or origins to ask for when ordering at a multi-roaster shop to ensure they get something they love)
      
      Tone: Editorial, sophisticated, and tailored for a ${experienceLevel}.
      Do not include images, links, or external references.
      Logs: ${JSON.stringify(logs)}`,
    });

    const generatedAt = new Date().toISOString();

    // SUCCESS: Save to the DB Table, NOT Metadata
    const { error: dbError } = await supabase
      .from('ai_insights')
      .upsert({ 
        user_id: user.id, 
        content: text, 
        generated_at: generatedAt,
        experience_level: experienceLevel 
      }, { onConflict: 'user_id' });

    if (dbError) throw dbError;

    revalidatePath('/recs');
    revalidatePath('/stats');
    return { analysis: text, generatedAt };
  } catch (error: any) {
    console.error("AI Analysis Error:", error);
    return { error: "Analysis failed. Please try again." };
  }
}


/**
 * GENERAL SUGGESTIONS ENGINE
 */
export async function getGlobalSuggestions(searchTerm: string, attribute: string) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user || searchTerm.length < 2) return [];

  // Check user preference for community discovery
  const isGlobalEnabled = user.user_metadata?.global_roaster_search !== false;

  if (isGlobalEnabled && attribute === 'roaster_name') {
    // 1. Search the community 'roasters' table (Fuzzy ILIKE)
    const { data } = await supabase
      .from('roasters')
      .select('name')
      .ilike('name', `%${searchTerm}%`)
      .limit(8);
    
    return data?.map(d => d.name) || [];
  } else {
    // 2. Fallback: Search only the current user's personal history
    const { data } = await supabase
      .from('coffee_entries')
      .select(attribute)
      .eq('user_id', user.id)
      .ilike(attribute, `%${searchTerm}%`);
    
    const unique = Array.from(new Set(data?.map((d: any) => d[attribute])));
    return unique.slice(0, 8);
  }
}

/**
 * ADMIN OVERSIGHT ACTIONS
 */

// app/actions.ts

export async function getAdminUserStats() {
  const supabase = await createClient();
  const { data: { user: adminUser } } = await supabase.auth.getUser();

  // Guard clause
  if (adminUser?.user_metadata?.is_admin !== true) return [];

  // Fetch profiles with a join to coffee_entries for the count
  const { data: profiles, error } = await supabase
    .from('profiles')
    .select(`
      id,
      email,
      screen_name,
      is_tester,
      coffee_entries:coffee_entries(count)
    `)
    .order('created_at', { ascending: false });

  if (error) {
    console.error("Supabase Admin Fetch Error:", error.message);
    return [];
  }

  return profiles.map(p => ({
    id: p.id,
    email: p.email,
    name: p.screen_name || 'Anonymous Explorer',
    isTester: p.is_tester,
    // Accessing the count from the joined alias
    entryCount: p.coffee_entries?.[0]?.count || 0
  }));
}

export async function getRecentRoasters() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  // Ensure only admins can see the intake log
  if (user?.user_metadata?.is_admin !== true) return [];

  const { data, error } = await supabase
    .from('roasters')
    .select('id, name, created_at') // Add 'id' here
    .order('created_at', { ascending: false })
    .limit(20); // You might want to increase this limit for the admin panel

  if (error) return [];
  return data;
}

/**
 * Fetches unique cafe names previously entered by the user.
 */
export async function getUserCafeSuggestions() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) return [];

  const { data, error } = await supabase
    .from('coffee_entries')
    .select('cafe_name')
    .eq('user_id', user.id)
    .not('cafe_name', 'is', null);

  if (error) return [];

  // Return a unique list of non-null cafe names
  return Array.from(new Set(data.map(item => item.cafe_name))) as string[];
}

// app/actions.ts

export async function deleteRoaster(roasterId: string) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  // Security Gate: Ensure only admins can delete global records
  if (user?.user_metadata?.is_admin !== true) {
    throw new Error("Unauthorized: Admin privileges required.");
  }

  const { error } = await supabase
    .from('roasters')
    .delete()
    .eq('id', roasterId);

  if (error) {
    console.error("Error deleting roaster:", error.message);
    return { error: "Failed to purge roaster from global list." };
  }

  revalidatePath('/admin');
  return { success: true };
}