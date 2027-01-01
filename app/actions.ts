"use server";

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { notifyNewUser } from '@/lib/discord';
import { createAdminClient } from '@/lib/supabase/admin';
import { google } from "@ai-sdk/google";
import { generateText } from "ai";
import { User } from '@supabase/supabase-js';
import { generateCleanCode, slugify } from '@/lib/utils';
import { canUse, parseAccessTier, toAccessTier, AI_ACCESS_MIN_ENTRIES } from '@/lib/access';
import { waitUntil } from '@vercel/functions';
import { ghostClerkNormalize } from './actions/normalization';
import { CLOUDFLARE_AI_MODES, type AiServiceStatus, type CloudflareAiMode } from '@/lib/ai-settings';
import { ensurePalateProfile } from '@/lib/palate-server';
import { indexEntries, highlightIds } from '@/lib/palate';
import { profileContext } from '@/lib/palate-ai';
import { BREW_METHODS } from '@/lib/coffee-data';
import { validateProfileSettings } from '@/lib/profile-settings';
import type { CoffeePreset } from '@/lib/coffee-presets';
import { claimUsage } from '@/lib/usage-limit';
import { coffeeTooLong, storageLimitMessage } from '@/lib/coffee-limits';
import { safeNextPath } from '@/lib/safe-next-path';
import { SUPPORT_MESSAGE_MAX, SUPPORT_TYPES } from '@/lib/support';


// --- CONFIG & CONSTANTS ---

interface ActionResponse {
  success?: boolean | string;
  error?: string;
  newGlobalSearch?: boolean;
  analysis?: string;
  generatedAt?: string;
}

// --- INTERNAL HELPERS ---

/**
 * Fetches and validates the current authenticated user.
 */
async function getAuthUser(): Promise<User> {
  const supabase = await createClient();
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error || !user) throw new Error("Unauthorized: Identity required.");
  return user;
}

/**
 * SECURE: Ensures the user has admin privileges by checking the database profile.
 */
/** Trim, cap, and use the standard spelling when it matches a known method. Blank → null. */
function normalizeBrewMethod(v: FormDataEntryValue | null): string | null {
  if (typeof v !== 'string') return null
  const s = v.replace(/\s+/g, ' ').trim().slice(0, 40)
  if (!s) return null
  return BREW_METHODS.find(m => m.toLowerCase() === s.toLowerCase()) ?? s
}

async function ensureAdmin(user: User): Promise<void> {
  const supabase = await createClient();
  const { data: profile } = await supabase
    .from('profiles')
    .select('is_admin')
    .eq('id', user.id)
    .single();

  if (!profile || profile.is_admin !== true) {
    throw new Error("Unauthorized: Admin privileges required.");
  }
}

async function ensureApproved(user: User): Promise<void> {
  const supabase = await createClient();
  const { data: profile } = await supabase
    .from('profiles')
    .select('approved')
    .eq('id', user.id)
    .single();

  if (!profile || profile.approved !== true) {
    throw new Error("Unauthorized: Account pending approval.");
  }
}


// --- AUTHENTICATION ACTIONS ---

const ROBOT_CHECK_FAILED = 'Robot check failed. Please try again.'

/** The answer from components/RobotCheck.tsx, which Supabase verifies. */
function robotCheckAnswer(formData: FormData): string | undefined {
  const answer = formData.get('cf-turnstile-response')
  return typeof answer === 'string' && answer.length <= 2048 ? answer || undefined : undefined
}

export async function login(formData: FormData): Promise<never> {
  const supabase = await createClient();
  const email = formData.get('email') as string;
  const password = formData.get('password') as string;

  const next = safeNextPath(formData.get('next'))

  const { error } = await supabase.auth.signInWithPassword({
    email, password, options: { captchaToken: robotCheckAnswer(formData) },
  });

  // Keep the destination, so a mistyped password doesn't lose it.
  const reason = error?.code === 'captcha_failed' ? ROBOT_CHECK_FAILED : 'Invalid credentials';
  if (error) redirect(`/?error=${encodeURIComponent(reason)}${next === '/dashboard' ? '' : `&next=${encodeURIComponent(next)}`}`);

  revalidatePath('/', 'layout');
  redirect(next);
}

export async function signup(formData: FormData): Promise<never> {
  const supabase = await createClient();
  const email = formData.get('email') as string;
  const password = formData.get('password') as string;
  const confirmPassword = formData.get('confirm_password') as string;

  const next = safeNextPath(formData.get('next'))

  if (password !== confirmPassword) {
    redirect(`/?error=${encodeURIComponent('Passwords do not match.')}`)
  }

  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      captchaToken: robotCheckAnswer(formData),
      emailRedirectTo: `${process.env.NEXT_PUBLIC_SITE_URL}/auth/callback?next=${encodeURIComponent(next)}`
    }
  });

  if (error) {
    let message = error.code === 'captcha_failed' ? ROBOT_CHECK_FAILED : error.message
    if (message.toLowerCase().includes('already registered') || message.toLowerCase().includes('user already exists')) {
      message = 'An account with this email already exists. Try signing in instead.'
    }
    redirect(`/?error=${encodeURIComponent(message)}`)
  }

  // Guard against Supabase silently re-sending confirmation to an already-registered
  // unconfirmed user (returns no error but created_at will be minutes/hours old).
  const createdRecently = data.user?.created_at &&
    Date.now() - new Date(data.user.created_at).getTime() < 60_000
  if (createdRecently) {
    notifyNewUser(email, 'Email', 'confirming')
  }

  redirect('/?message=Check your email to confirm your account.');
}

export async function signOut(): Promise<never> {
  const supabase = await createClient(); //

  // 1. End this browser's session only. The default ends every session the
  // person has, which would also disconnect Claude and their other devices.
  await supabase.auth.signOut({ scope: 'local' });

  // 2. PURGE CACHE: This ensures the Dashboard and Archive 
  // don't show old data if a different user logs in immediately.
  revalidatePath('/', 'layout'); //

  // 3. EXIT: Send the user back to the landing page
  redirect('/'); //
}

export async function resetPassword(
  _prevState: unknown,
  formData: FormData
): Promise<{ error?: string; success?: string }> {
  const supabase = await createClient()
  const email = (formData.get('email') as string)?.trim()
  if (!email) return { error: 'Email is required.' }

  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${process.env.NEXT_PUBLIC_SITE_URL}/auth/callback?next=${encodeURIComponent('/auth/update-password')}`,
    captchaToken: robotCheckAnswer(formData),
  })

  // Says nothing about whether the email is registered, so it's safe to show.
  if (error?.code === 'captcha_failed') return { error: ROBOT_CHECK_FAILED }
  if (error) console.error('Password reset error:', error.message)
  // Generic message regardless of outcome — prevents email enumeration
  return { success: 'If that email is registered, a reset link is on its way.' }
}

export async function updatePassword(formData: FormData): Promise<never> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/')

  const password = formData.get('password') as string
  const confirmPassword = formData.get('confirm_password') as string

  if (!password || password.length < 6) {
    redirect(`/auth/update-password?error=${encodeURIComponent('Password must be at least 6 characters.')}`)
  }
  if (password !== confirmPassword) {
    redirect(`/auth/update-password?error=${encodeURIComponent('Passwords do not match.')}`)
  }

  const { error } = await supabase.auth.updateUser({ password })
  if (error) {
    redirect(`/auth/update-password?error=${encodeURIComponent(error.message)}`)
  }

  redirect('/dashboard?message=Password+updated+successfully.')
}

// --- ACCOUNT & PROFILE ACTIONS ---

export async function updateProfile(_prevState: unknown, formData: FormData) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: "Please sign in again." }

  const { data: approvalCheck } = await supabase.from('profiles').select('approved').eq('id', user.id).single()
  if (!approvalCheck?.approved) return { error: "Account pending approval." }

  // 1. Extract values exactly as named in the form
  const isPublic = formData.get('is_public_archive') === 'true'
  const isGlobal = formData.get('global_roaster_search') === 'true'
  const checked = validateProfileSettings({
    screenName: formData.get('screen_name'),
    experienceLevel: formData.get('experience_level'),
    theme: formData.get('theme'),
  })
  if (!checked.ok) return { error: checked.error }

  // 2. Perform the Update
  const { error } = await supabase
    .from('profiles')
    .update({
      ...checked.value,
      global_roaster_search: isGlobal,
      is_public_archive: isPublic,
      updated_at: new Date().toISOString()
    })
    .eq('id', user.id)

  if (error) {
    console.error("Supabase Error:", error)
    return { error: "Couldn't save settings. Please try again." }
  }

  // 3. Force UI Refresh
  revalidatePath('/settings')

  return {
    success: "Settings saved.",
    newIsPublic: isPublic,
    newGlobalSearch: isGlobal
  }
}


export async function deleteAccount() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) return { error: "Please sign in again." };

  // Call the RPC we created earlier
  const { error } = await supabase.rpc('delete_user_account');

  if (error) {
    console.error("Purge Error:", error);
    return { error: "Couldn't delete your account. Please try again." };
  }

  // The account is gone; clear this browser's sign-in too.
  await supabase.auth.signOut({ scope: 'local' });
  revalidatePath('/', 'layout');
  redirect(`/?message=${encodeURIComponent('Your account and journal have been deleted.')}`);
}

// --- JOURNAL (COFFEE LOG) ACTIONS ---
// app/actions.ts

/**
 * Updates or inserts a coffee log entry.
 * Refactored for multi-select Origin, Variety, and Process, and removal of Elevation.
 */
export async function upsertCoffeeLog(
  id: string | null,
  _prevState: unknown,
  formData: FormData
) {
  const supabase = await createClient();

  // 1. Identity Verification
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: "Authentication Required. Session may have expired." };

  const { data: approvalCheck } = await supabase.from('profiles').select('approved').eq('id', user.id).single()
  if (!approvalCheck?.approved) return { error: "Account pending approval." };

  // 1b. On edit, validate the id and confirm ownership before upserting.
  // RLS also enforces this, but failing here gives a clean error instead of a DB fault.
  if (id) {
    const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    if (!UUID_RE.test(id)) return { error: "Invalid entry ID." };
    const { data: existing } = await supabase
      .from('coffee_entries')
      .select('id')
      .eq('id', id)
      .eq('user_id', user.id)
      .maybeSingle();
    if (!existing) return { error: "Entry not found." };
  }

  // 2. Security & Data Extraction
  // "Haven't tasted yet": no score and no buy-again, so it can't skew stats or
  // the palate profile until the user rates it.
  const untasted = formData.get('untasted') === 'true';
  let rating: number | null = null;
  if (!untasted) {
    const r = Number(formData.get('rating'));
    if (!Number.isFinite(r) || r < 1 || r > 10) return { error: "Add a score between 1 and 10, or mark it as not tasted yet." };
    rating = Math.round(r * 2) / 2;
  }

  const coffeeName = formData.get('coffee_name') as string || 'unknown';
  const roasterName = formData.get('roaster_name') as string || 'unknown';
  
  // HANDLE MULTI-SELECT: Aggregating arrays into comma-separated strings
  const originArray = formData.getAll('origin_country').map(o => String(o));
  const originString = originArray.length > 0 ? originArray.join(', ') : 'unknown';

  const varietyArray = formData.getAll('variety').map(v => String(v));
  const varietyString = varietyArray.length > 0 ? varietyArray.join(', ') : 'na';

  const processArray = formData.getAll('process').map(p => String(p));
  const processString = processArray.length > 0 ? processArray.join(', ') : 'na';

  // 3. Share Code Preservation Logic
  let finalShareCode = formData.get('share_code') as string | null;
  if (!id && !finalShareCode) {
    finalShareCode = generateCleanCode(5);
  }

  // 4. Generate Fingerprint (Updated with multi-select aggregated strings)
  const canonicalSlug = [
    `r:${slugify(roasterName)}`,
    `c:${slugify(coffeeName)}`,
    `o:${slugify(originString)}`,
    `v:${slugify(varietyString)}`,
    `p:${slugify(processString)}`
  ].join('|');

  const logPayload = {
    id: id || undefined,
    user_id: user.id,
    coffee_name: coffeeName,
    roaster_name: roasterName,
    origin_country: originString,
    entry_type: formData.get('entry_type'),
    cafe_name: formData.get('cafe_name') || null,
    brewing_type: normalizeBrewMethod(formData.get('brewing_type')),
    buy_again: untasted ? null : (formData.get('buy_again') || null),
    rating: rating,
    notes: formData.get('notes'),
    flavor_notes: formData.getAll('flavor_notes').map(n => String(n)),
    metadata: {
      process: processString !== 'na' ? processString : null,
      variety: varietyString !== 'na' ? varietyString : null,
      caffeine: formData.get('caffeine') || '4',
      // Elevation removed per requirements
    },
    share_code: finalShareCode,
    canonical_slug: canonicalSlug,
    logged_at: formData.get('logged_at') || new Date().toISOString(),
    updated_at: new Date().toISOString(),
  };

  const tooLong = coffeeTooLong(logPayload);
  if (tooLong) return { error: tooLong };

  // 5. Database Transaction (Save immediately)
  const { data: newEntry, error } = await supabase
    .from('coffee_entries')
    .upsert(logPayload)
    .select('id')
    .single();

  if (error) {
    console.error('Coffee save failed:', error.message);
    return { error: storageLimitMessage(error) ?? "Couldn't save — please try again." };
  }

  // 6. GHOST CLERK TRIGGER: Run AI in the background
  if (newEntry) {
    waitUntil(ghostClerkNormalize(newEntry.id));
  }

  // 7. Cache Invalidation
  revalidatePath('/archive');
  revalidatePath('/dashboard');

  return {
    success: true,
    newShareCode: finalShareCode,
    entryId: newEntry?.id as string | undefined,
  };
}


export async function deleteCoffeeLog(id: string): Promise<void> {
  const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
  if (!UUID_RE.test(id)) throw new Error('Invalid entry ID.')
  const supabase = await createClient();
  const user = await getAuthUser();
  await ensureApproved(user);
  const { error } = await supabase.from('coffee_entries').delete().eq('id', id).eq('user_id', user.id);
  if (error) throw new Error('Failed to delete entry. Please try again.')
  revalidatePath('/dashboard');
}

export async function fetchCoffeeByCode(code: string) {
  const supabase = await createClient();

  // 1. Sanitization & Input Validation
  const sanitizedCode = code?.trim().toUpperCase();
  if (!sanitizedCode || sanitizedCode.length !== 5) {
    return { error: "Invalid share code format." };
  }

  // 2. The Secure Query
  // get_shared_entry() returns only the fields below, for this one code, and
  // only when the owner's archive is public. Reading coffee_entries directly
  // would need an RLS rule that exposes every shared entry to every user.
  const { data, error } = await supabase
    .rpc('get_shared_entry', { code: sanitizedCode })
    .maybeSingle<{
      coffee_name: string | null;
      roaster_name: string | null;
      origin_country: string | null;
      flavor_notes: unknown;
      metadata: Record<string, string> | null;
    }>();

  // 3. Error Handling
  if (error) {
    console.error("Vault Lookup Error:", error.message);
    return { error: "System error during archive lookup." };
  }

  // If data is null, it means the code doesn't exist OR the profile is private.
  // We keep the error message generic to prevent "User Enumeration" (guessing valid codes).
  if (!data) return { error: "Coffee not found or is set to private." };

  // 4. Safe Payload Extraction
  // We explicitly map the data to ensure internal DB IDs or PII aren't leaked.
  const bagData = {
    coffee_name: data.coffee_name || 'Unknown Coffee',
    roaster_name: data.roaster_name || 'Unknown Roaster',
    origin_country: data.origin_country || 'Unknown Origin',
    process: data.metadata?.process || 'N/A',
    variety: data.metadata?.variety || 'N/A',
    elevation: data.metadata?.elevation || 'N/A',
    caffeine: data.metadata?.caffeine || '4',
    flavor_notes: Array.isArray(data.flavor_notes) ? data.flavor_notes : [],
  };

  return {
    success: true,
    data: bagData
  };
}

// --- AI & ANALYSIS ACTIONS ---
/**
 * A generalized function to execute AI curation requests using a Supabase prompt registry.
 * Reverted to a non-web search version while maintaining dynamic prompt injection.
 */
export async function executeAIRequest(requestType: string): Promise<ActionResponse> {
  const VALID_REQUEST_TYPES = new Set(['palate-analysis', 'drink-recommendation', 'bean-recommendation'])
  if (!VALID_REQUEST_TYPES.has(requestType)) {
    return { error: 'Invalid request type.' }
  }

  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) return { error: "Identity required." };

    // SECURE CHECK: Fetch cohort status and level from profiles table
    const { data: profile } = await supabase
      .from('profiles')
      .select('access_tier, is_admin, experience_level, approved')
      .eq('id', user.id)
      .single();

    if (profile?.approved !== true) {
      return { error: "Access Restricted: Account pending approval." };
    }
    if (!canUse(profile, 'aiInsights')) {
      return { error: "Access Restricted: AI insights aren't enabled for your account." };
    }

    const experienceLevel = profile?.experience_level || 'Beginner';

    // 1. The saved palate profile, rebuilt only if the journal changed.
    const ensured = await ensurePalateProfile(supabase, createAdminClient(), user.id, experienceLevel);
    if (!ensured.ok) {
      return { error: ensured.reason === 'not_enough'
        ? "Calibration required: Document at least 3 coffees to begin curation."
        : ensured.message };
    }
    const { profile: palate, entries } = ensured.bundle;

    let text: string;
    let generatedAt: string;

    if (requestType === 'palate-analysis') {
      // The Palate Analysis IS the profile: no extra AI call.
      text = palate.summary;
      generatedAt = palate.generated_at;
    } else {
      // 2. Recommendations work from the profile, the numbers and a selection of
      //    coffees instead of every raw log.
      const slugs = [
        `level-${experienceLevel.toLowerCase().replace(' ', '-')}`,
        `query-${requestType}`,
        `general-instructions`
      ];
      const { data: promptParts } = await supabase
        .from('prompts')
        .select('slug, content')
        .in('slug', slugs);

      if (!promptParts || promptParts.length < slugs.length) {
        throw new Error("Registry error: Failed to retrieve curation directives.");
      }
      const promptMap = Object.fromEntries(promptParts.map(p => [p.slug, p.content]));

      const coffees = indexEntries(entries, palate.note_tags, highlightIds(entries, palate.note_tags))
        .filter(e => e.flavors !== undefined);
      const context = JSON.stringify(profileContext(palate, coffees));

      const finalPrompt = `
      ${promptMap['general-instructions']}

      VOICE/EXPERIENCE LEVEL:
      ${promptMap[`level-${experienceLevel.toLowerCase().replace(' ', '-')}`]}

      SPECIFIC TASK:
      ${promptMap[`query-${requestType}`]}
    `.replace(/\{\{(coffee_logs|palate_profile)\}\}/g, () => context);

      const limited = await claimUsage(user.id, 'recommendation');
      if (limited) return { error: limited };

      const result = await generateText({
        model: google("gemini-3.5-flash-lite"),
        prompt: finalPrompt,
        maxRetries: 0,
      });
      text = result.text;
      generatedAt = new Date().toISOString();
    }

    // 3. Upsert per (user_id, request_type) — one row per mode per user
    const { error: upsertError } = await supabase
      .from('ai_insights')
      .upsert({
        user_id: user.id,
        content: text,
        generated_at: generatedAt,
        experience_level: experienceLevel,
        request_type: requestType
      }, { onConflict: 'user_id,request_type' });

    if (upsertError) throw upsertError;

    // Trigger cache revalidation for the UI
    revalidatePath('/recs');

    return { analysis: text, generatedAt };
  } catch (err) {
    console.error("AI Curation Error:", err);
    const msg = err instanceof Error ? err.message : String(err);
    if (msg.includes('429') || /resource.?exhausted|rate.?limit/i.test(msg)) {
      return { error: "The AI service is busy right now — please wait a moment and try again." };
    }
    return { error: "Something went wrong generating your summary. Please try again." };
  }
}

// --- DISCOVERY & SUGGESTION ACTIONS ---

const ALLOWED_SUGGESTION_ATTRS = new Set(['roaster_name', 'cafe_name', 'coffee_name', 'origin_country'])

export async function getGlobalSuggestions(searchTerm: string, attribute: string): Promise<string[]> {
  try {
    if (!ALLOWED_SUGGESTION_ATTRS.has(attribute)) return [];

    const supabase = await createClient();
    const user = await getAuthUser();
    if (searchTerm.length < 2) return [];
    // Bound length and strip PostgREST/LIKE operator chars (consistent with searchCoffees/getGlobalCatalog).
    const safeTerm = searchTerm.slice(0, 100).replace(/[()|.,%_\\]/g, '').trim();
    if (safeTerm.length < 2) return [];

    // 1. Fetch the preference from the profiles table, not metadata
    const { data: profile } = await supabase
      .from('profiles')
      .select('global_roaster_search, approved')
      .eq('id', user.id)
      .single();

    if (!profile?.approved) return [];

    // 2. Determine if global search is actually enabled
    const isGlobalEnabled = profile?.global_roaster_search === true;

    if (isGlobalEnabled && attribute === 'roaster_name') {
      // Return suggestions from the global roasters index
      const { data } = await supabase
        .from('roasters')
        .select('name')
        .ilike('name', `%${safeTerm}%`)
        .limit(8);
      return data?.map(d => d.name) || [];
    } else {
      // FALLBACK: Return only roasters/attributes this specific user has logged
      const { data } = await supabase
        .from('coffee_entries')
        .select(attribute)
        .eq('user_id', user.id)
        .ilike(attribute, `%${safeTerm}%`);

      return Array.from(
        new Set(
          data?.map((d) => {
            const item = d as unknown as Record<string, string | null>;
            return item[attribute];
          })
        )
      ).filter(Boolean) as string[];
    }
  } catch {
    return [];
  }
}

export async function getUserCafeSuggestions(): Promise<string[]> {
  try {
    const supabase = await createClient();
    const user = await getAuthUser();
    await ensureApproved(user);
    const { data } = await supabase.from('coffee_entries').select('cafe_name').eq('user_id', user.id).not('cafe_name', 'is', null);
    return Array.from(new Set(data?.map(item => item.cafe_name))).filter(Boolean) as string[];
  } catch {
    return [];
  }
}

/**
 * Returns unique coffee names paired with their most recent brew method.
 */
export async function getUserCoffeeNames(): Promise<{ name: string; method: string | null }[]> {
  try {
    const supabase = await createClient();
    const user = await getAuthUser();
    await ensureApproved(user);

    // Fetch name and method, ordered by date so the top of the list is most recent
    const { data } = await supabase
      .from('coffee_entries')
      .select('coffee_name, brewing_type')
      .eq('user_id', user.id)
      .not('coffee_name', 'is', null)
      .order('logged_at', { ascending: false });

    if (!data) return [];

    // Use a Map to keep only the first (latest) occurrence of each coffee name
    const uniqueMap = new Map<string, string | null>();
    data.forEach(item => {
      if (!uniqueMap.has(item.coffee_name)) {
        uniqueMap.set(item.coffee_name, item.brewing_type);
      }
    });

    return Array.from(uniqueMap.entries()).map(([name, method]) => ({
      name,
      method
    }));
  } catch {
    return [];
  }
}

/**
 * Shared coffee presets (e.g. the PGH '26 Advent calendar) for the Name box.
 * Small list, so it's fetched once and matched in the browser. RLS also limits
 * reads to approved users.
 */
export async function getCoffeePresets(): Promise<CoffeePreset[]> {
  try {
    const supabase = await createClient();
    const user = await getAuthUser();
    await ensureApproved(user);
    const { data, error } = await supabase
      .from('coffee_presets')
      .select('id, collection, sort_order, coffee_name, roaster_name, origin_countries, varieties, processes, flavor_notes, notes')
      .order('collection')
      .order('sort_order')
      .limit(500);
    if (error || !data) return [];
    return data as CoffeePreset[];
  } catch {
    return [];
  }
}

/**
 * Fetches the most recent entry for a specific coffee name to pre-fill a re-log.
 */
// --- FEEDBACK ACTIONS ---

export async function submitSupportRequest(formData: FormData): Promise<ActionResponse> {
  const FAILED = "Couldn't send your message. Please try again.";
  try {
    const user = await getAuthUser();
    await ensureApproved(user);
    const type = SUPPORT_TYPES.find(t => t === formData.get('type'));
    const description = String(formData.get('description') ?? '').replace(/\r\n/g, '\n').trim();
    if (!type) return { error: 'Pick a request type.' };
    if (!description) return { error: 'Add a short description.' };
    if (description.length > SUPPORT_MESSAGE_MAX) {
      return { error: `Keep your message under ${SUPPORT_MESSAGE_MAX.toLocaleString('en-US')} characters.` };
    }
    const webhookUrl = process.env.DISCORD_WEBHOOK_URL;
    if (!webhookUrl) throw new Error('DISCORD_WEBHOOK_URL is not set');

    const limited = await claimUsage(user.id, 'support', 0);
    if (limited) return { error: limited };

    const response = await fetch(webhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        embeds: [{
          title: `🆕 ${type}`,
          description,
          fields: [{ name: "User", value: user.email }],
          timestamp: new Date().toISOString()
        }]
      }),
    });

    if (!response.ok) throw new Error(`Discord replied ${response.status}`);
    return { success: true };
  } catch (err) {
    console.error('Support request failed:', err instanceof Error ? err.message : err);
    return { error: FAILED };
  }
}

export type AIAccessRequestResult =
  | { status: 'requested' | 'already_requested'; requestedAt: string }
  | { status: 'has_access' }
  | { error: string; entryCount?: number };

/**
 * A Standard user asks for AI & Advanced Logging. Eligible once they've logged
 * AI_ACCESS_MIN_ENTRIES coffees; the admin grants access by hand on the admin page.
 * Idempotent: a second request doesn't notify again.
 */
export async function requestAIAccess(): Promise<AIAccessRequestResult> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: 'Not signed in.' };

  const { data: profile } = await supabase
    .from('profiles')
    .select('approved, access_tier, is_admin, ai_access_requested_at')
    .eq('id', user.id)
    .single();
  if (!profile?.approved) return { error: 'Account pending approval.' };
  if (canUse(profile, 'aiInsights')) return { status: 'has_access' };
  if (profile.ai_access_requested_at) {
    return { status: 'already_requested', requestedAt: profile.ai_access_requested_at as string };
  }

  // Count on the server; the client's number is only for display.
  const { count, error: countError } = await supabase
    .from('coffee_entries')
    .select('id', { count: 'exact', head: true })
    .eq('user_id', user.id);
  if (countError) return { error: "Couldn't check your logs — try again." };
  const entryCount = count ?? 0;
  if (entryCount < AI_ACCESS_MIN_ENTRIES) {
    return { error: `Log at least ${AI_ACCESS_MIN_ENTRIES} coffees to request access.`, entryCount };
  }

  // Users can't write this column themselves; record it with the service role.
  // Only set it if it's still empty, so a double tap can't notify twice.
  const requestedAt = new Date().toISOString();
  const adminClient = createAdminClient();
  const { data: updated, error: updateError } = await adminClient
    .from('profiles')
    .update({ ai_access_requested_at: requestedAt })
    .eq('id', user.id)
    .is('ai_access_requested_at', null)
    .select('id');
  if (updateError) return { error: "Couldn't send your request — try again." };
  if (!updated?.length) {
    const { data: again } = await supabase.from('profiles').select('ai_access_requested_at').eq('id', user.id).single();
    return { status: 'already_requested', requestedAt: (again?.ai_access_requested_at as string) ?? requestedAt };
  }

  // Best-effort heads-up. The request is already recorded and shows on the admin page.
  const webhookUrl = process.env.DISCORD_WEBHOOK_URL;
  if (webhookUrl) {
    try {
      await fetch(webhookUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          embeds: [{
            title: '🆕 Access Request: AI & Advanced Logging',
            fields: [
              { name: 'User', value: user.email ?? 'unknown' },
              { name: 'Coffees logged', value: String(entryCount) },
            ],
            timestamp: requestedAt,
          }],
        }),
      });
    } catch {
      // Ignore: the admin page still lists the request.
    }
  }

  revalidatePath('/recs');
  revalidatePath('/admin');
  return { status: 'requested', requestedAt };
}

// --- ADMIN OVERSIGHT ACTIONS ---

export async function getAdminUserStats() {
  const supabase = await createClient();
  const user = await getAuthUser();
  await ensureAdmin(user);

  // Try with waitlist_ignored first; fall back if the column doesn't exist yet
  type Row = Record<string, unknown>
  const primary = await supabase
    .from('profiles')
    .select(`id, email, screen_name, access_tier, is_admin, approved, waitlist_ignored, blocked_at, ai_access_requested_at, coffee_entries:coffee_entries(count)`)
    .order('created_at', { ascending: false })

  const fallback = primary.error
    ? await supabase
        .from('profiles')
        .select(`id, email, screen_name, access_tier, is_admin, approved, ai_access_requested_at, coffee_entries:coffee_entries(count)`)
        .order('created_at', { ascending: false })
    : null

  const rows = (fallback?.data ?? primary.data) as Row[] | null
  if (!rows) return [];

  return rows.map(p => ({
    id: p.id as string,
    email: p.email as string,
    name: (p.screen_name as string | null) || 'Anonymous Explorer',
    accessTier: toAccessTier(p.access_tier),
    isAdmin: p.is_admin === true,
    aiRequestedAt: (p.ai_access_requested_at as string | null) ?? null,
    approved: p.approved as boolean ?? false,
    waitlistIgnored: p.waitlist_ignored as boolean ?? false,
    blocked: p.blocked_at != null,
    entryCount: ((p.coffee_entries as { count: number }[] | null)?.[0]?.count) ?? 0,
  }));
}

const USER_ID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/**
 * Emails an approved user their sign-in link. Returns false if it wasn't sent.
 *
 * Sent with the server key: there's no robot check to pass on someone else's
 * behalf, and the link then works in any browser (app/auth/welcome), not just
 * the one that asked for it.
 */
async function emailSignInLink(userId: string): Promise<boolean> {
  try {
    const { auth } = createAdminClient();
    const { data, error: lookupError } = await auth.admin.getUserById(userId);
    if (lookupError) throw lookupError;
    const email = data.user.email;
    if (!email) return false;

    const emailRedirectTo = `${process.env.NEXT_PUBLIC_SITE_URL}/auth/welcome`;
    // Asking for a sign-in link wipes the password of someone who hasn't
    // confirmed their email yet, so they get their confirmation link again.
    const { error } = data.user.email_confirmed_at
      ? await auth.signInWithOtp({ email, options: { shouldCreateUser: false, emailRedirectTo } })
      : await auth.resend({ type: 'signup', email, options: { emailRedirectTo } });
    if (error) console.error('Approval email failed:', error.code ?? error.message);
    return !error;
  } catch (err) {
    console.error('Approval email failed:', err instanceof Error ? err.message : err);
    return false;
  }
}

export type ApproveResult = { ok: true; emailed: boolean } | { ok: false; error: string }

/** Approve a user and email them. For someone already approved, just sends the email again. */
export async function approveUser(targetId: string): Promise<ApproveResult> {
  const user = await getAuthUser();
  await ensureAdmin(user);

  if (typeof targetId !== 'string' || !USER_ID_RE.test(targetId)) return { ok: false, error: 'Invalid user ID.' };

  const adminClient = createAdminClient();
  const { data: updated, error } = await adminClient
    .from('profiles').update({ approved: true }).eq('id', targetId).is('blocked_at', null).select('id');
  if (error) {
    console.error('Approval failed:', error.message);
    return { ok: false, error: "Couldn't approve them. Please try again." };
  }
  if (!updated?.length) return { ok: false, error: 'That account is blocked or no longer exists.' };

  const emailed = await emailSignInLink(targetId);
  revalidatePath('/admin');
  return { ok: true, emailed };
}

export interface SignupStatus { open: boolean; perDay: number; joinedToday: number }

/** Whether new people get in without approval, and how many have today. Null if it can't be read. */
export async function getSignupStatus(): Promise<SignupStatus | null> {
  await ensureAdmin(await getAuthUser());
  const admin = createAdminClient();
  const [settings, joined] = await Promise.all([
    admin.from('app_settings').select('open_signups, open_signups_per_day').single(),
    admin.from('usage_log').select('id', { count: 'exact', head: true })
      .eq('bucket', 'signup').gt('used_at', new Date(Date.now() - 86_400_000).toISOString()),
  ]);
  if (settings.error || joined.error) {
    console.error('Sign-up settings failed to load:', (settings.error ?? joined.error)?.message);
    return null;
  }
  return { open: settings.data.open_signups, perDay: settings.data.open_signups_per_day, joinedToday: joined.count ?? 0 };
}

export async function setOpenSignups(open: boolean): Promise<{ error?: string }> {
  await ensureAdmin(await getAuthUser());
  if (typeof open !== 'boolean') return { error: 'Invalid setting.' };
  const { data, error } = await createAdminClient().from('app_settings')
    .update({ open_signups: open, updated_at: new Date().toISOString() }).eq('id', true).select('id');
  if (error || !data?.length) {
    console.error('Sign-up setting not saved:', error?.message);
    return { error: "Couldn't change it. Please try again." };
  }
  revalidatePath('/admin');
  return {};
}

/** Who gets Cloudflare AI, and how each service did this week. Null if it can't be read. */
export async function getAiServiceStatus(): Promise<AiServiceStatus | null> {
  await ensureAdmin(await getAuthUser());
  const admin = createAdminClient();
  const [settings, week] = await Promise.all([
    admin.from('app_settings').select('cloudflare_ai').single(),
    admin.rpc('ai_service_week'),
  ]);
  if (settings.error || week.error) {
    console.error('Cloudflare AI setting failed to load:', (settings.error ?? week.error)?.message);
    return null;
  }
  return {
    mode: settings.data.cloudflare_ai,
    hasKeys: Boolean(process.env.CLOUDFLARE_ACCOUNT_ID && process.env.CLOUDFLARE_AI_TOKEN),
    week: week.data ?? [],
  };
}

export async function setCloudflareAi(mode: CloudflareAiMode): Promise<{ error?: string }> {
  await ensureAdmin(await getAuthUser());
  if (!CLOUDFLARE_AI_MODES.includes(mode)) return { error: 'Invalid setting.' };
  const { data, error } = await createAdminClient().from('app_settings')
    .update({ cloudflare_ai: mode, updated_at: new Date().toISOString() }).eq('id', true).select('id');
  if (error || !data?.length) {
    console.error('Cloudflare AI setting not saved:', error?.message);
    return { error: "Couldn't change it. Please try again." };
  }
  revalidatePath('/admin');
  return {};
}

/** Block an account (and its address, if they delete it and sign up again), or let it back in. */
export async function setUserBlocked(targetId: string, blocked: boolean): Promise<{ error?: string }> {
  await ensureAdmin(await getAuthUser());
  if (typeof targetId !== 'string' || !USER_ID_RE.test(targetId) || typeof blocked !== 'boolean') return { error: 'Invalid request.' };
  const { data, error } = await createAdminClient().rpc('set_user_blocked', { p_user: targetId, p_blocked: blocked });
  if (error) console.error('Blocking failed:', error.message);
  if (error) return { error: `Couldn't ${blocked ? 'block' : 'unblock'} them. Please try again.` };
  if (data === 'admin') return { error: "Admins can't be blocked." };
  if (data !== 'ok') return { error: 'That account no longer exists.' };
  revalidatePath('/admin');
  return {};
}

export async function dismissWaitlistUser(formData: FormData): Promise<void> {
  const user = await getAuthUser();
  await ensureAdmin(user);

  const targetId = String(formData.get('user_id') ?? '');
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(targetId)) return;

  const adminClient = createAdminClient();
  await adminClient.from('profiles').update({ waitlist_ignored: true }).eq('id', targetId);

  revalidatePath('/admin');
}

export async function setUserAccessTier(formData: FormData): Promise<{ error?: string }> {
  const user = await getAuthUser();
  await ensureAdmin(user);

  const targetId = String(formData.get('user_id') ?? '');
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(targetId)) {
    return { error: 'Invalid user ID.' };
  }

  const tier = parseAccessTier(formData.get('access_tier'));
  if (tier === null) return { error: 'Invalid access level.' };

  const adminClient = createAdminClient();
  // Granting AI access (or more) settles any pending request.
  const { error } = await adminClient
    .from('profiles')
    .update(tier >= 1 ? { access_tier: tier, ai_access_requested_at: null } : { access_tier: tier })
    .eq('id', targetId);
  if (error) return { error: error.message };

  revalidatePath('/admin');
  return {};
}

export async function getRecentRoasters() {
  const supabase = await createClient();
  const user = await getAuthUser();
  await ensureAdmin(user);

  const { data } = await supabase.from('roasters').select('id, name, created_at').order('created_at', { ascending: false }).limit(50);
  return data || [];
}

export async function deleteRoaster(roasterId: string): Promise<ActionResponse> {
  try {
    const supabase = await createClient();
    const user = await getAuthUser();
    await ensureAdmin(user);

    const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    if (!UUID_RE.test(roasterId)) return { error: "Invalid roaster ID." };

    const { error } = await supabase.from('roasters').delete().eq('id', roasterId);
    if (error) throw error;

    revalidatePath('/admin');
    return { success: true };
  } catch (err) {
    return { error: err instanceof Error ? err.message : "An unexpected error occurred" };
  }
}

export async function getGlobalCatalog(search?: string, sortBy: 'total_logs' | 'avg_rating' = 'total_logs') {
  const supabase = await createClient(); //
  const user = await getAuthUser(); //
  await ensureAdmin(user); //

  let query = supabase
    .from('global_coffee_catalog')
    .select('*');

  if (search) {
    // Strip all PostgREST operator characters to prevent filter injection
    const safeSearch = search.trim().replace(/[()|.,;&]/g, '')
    if (safeSearch) {
      query = query.or(`roaster.ilike.%${safeSearch}%,coffee_name.ilike.%${safeSearch}%`);
    }
  }

  const { data, error } = await query
    .order(sortBy, { ascending: false })
    .limit(50);

  if (error) {
    console.error("Catalog Fetch Error:", error); //
    return [];
  }
  return data;
}

export async function getNormalizationFeed() {
  const supabase = await createClient();
  const user = await getAuthUser();
  await ensureAdmin(user);

  const { data, error } = await supabase
    .from('normalization_logs')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(10);

  if (error) {
    console.error("Feed Fetch Error:", error.message);
    return [];
  }
  return data || [];
}

/**
 * REVERT NORMALIZATION: Restores a coffee entry to its original user-inputted roaster name.
 * Added: DB result verification, detailed logging, and Roaster Master List recovery.
 */
export async function undoNormalization(logId: string) {
  console.log(`[UNDO] --- STARTING REVERSION FOR LOG: ${logId} ---`);
  const supabase = await createClient();
  const user = await getAuthUser();
  await ensureAdmin(user);

  try {
    // 1. Fetch the original name from the normalization logs
    const { data: log, error: logError } = await supabase
      .from('normalization_logs')
      .select('entry_id, original_name, was_changed')
      .eq('id', logId)
      .single();

    if (logError || !log) {
      console.error("[UNDO] Log record not found:", logError?.message);
      return { error: "Normalization record not found." };
    }

    if (!log.was_changed) {
      console.log("[UNDO] Entry already reverted or no change recorded.");
      return { error: "This entry is already in its original state." };
    }

    // 2. Fetch the current coffee entry to get coffee_name, variety, etc.
    const { data: entry, error: fetchError } = await supabase
      .from('coffee_entries')
      .select('*')
      .eq('id', log.entry_id)
      .single();

    if (fetchError || !entry) {
      console.error("[UNDO] Target entry missing from coffee_entries:", fetchError?.message);
      return { error: "The coffee entry no longer exists." };
    }

    // 3. Re-calculate the canonical slug with the ORIGINAL name
    // Using the slugify helper available in app/actions.ts
    const revertedSlug = [
      `r:${slugify(log.original_name)}`,
      `c:${slugify(entry.coffee_name || 'unknown')}`,
      `o:${slugify(entry.origin_country || 'unknown')}`,
      `v:${slugify(entry.metadata?.variety || 'na')}`,
      `p:${slugify(entry.metadata?.process || 'na')}`
    ].join('|');

    console.log(`[UNDO] Attempting Update on Entry: ${log.entry_id}`);
    console.log(`[UNDO] New Target Name: "${log.original_name}" | Slug: ${revertedSlug}`);

    // 4. PERFORM UPDATE & VERIFY (The .select() will fail if RLS blocks the update)
    const { data: updatedEntry, error: updateError } = await supabase
      .from('coffee_entries')
      .update({
        roaster_name: log.original_name,
        canonical_slug: revertedSlug
      })
      .eq('id', log.entry_id)
      .select()
      .maybeSingle(); // Avoid coercion error if RLS returns empty

    if (updateError) {
      console.error("[UNDO] Database Update Error:", updateError.message);
      return { error: updateError.message };
    }

    if (!updatedEntry) {
      console.error("[UNDO] UPDATE FAILED: Row found but not modified. Check RLS 'UPDATE' permissions.");
      return { error: "RLS Permission Denied: Admin cannot update this entry." };
    }

    console.log("[UNDO] DB SUCCESS: Entry updated to", updatedEntry.roaster_name);

    // 5. ROASTER RECOVERY: Ensure the original name is in the roasters table
    const { error: roasterError } = await supabase
      .from('roasters')
      .upsert({ 
        name: log.original_name, 
        is_verified: true 
      }, { onConflict: 'name' });
    
    if (roasterError) console.error("[UNDO] Master Roaster update failed:", roasterError.message);
    else console.log(`[UNDO] Roaster Master List updated with "${log.original_name}"`);

    // 6. Finalize: Mark log as no longer needing reversion
    await supabase.from('normalization_logs').update({ was_changed: false }).eq('id', logId);

    console.log("[UNDO] --- REVERSION COMPLETE ---");
    
    revalidatePath('/admin');
    revalidatePath('/archive');
    return { success: `Restored to "${log.original_name}"` };

  } catch (err) {
    console.error("[UNDO] Critical System Failure:", err);
    return { error: "An unexpected error occurred during reversion." };
  }
}

export async function searchCoffees(query: string) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  
  if (!user || !query.trim()) return [];

  const { data: approvalCheck } = await supabase.from('profiles').select('approved').eq('id', user.id).single()
  if (!approvalCheck?.approved) return [];

  // Strip PostgREST operator characters to prevent filter injection
  const safe = query.trim().replace(/[()|.,;&]/g, '')
  if (!safe) return []
  const searchQuery = `%${safe}%`

  const { data, error } = await supabase
    .from('coffee_entries')
    .select('id, coffee_name, roaster_name')
    .eq('user_id', user.id)
    .or(`coffee_name.ilike.${searchQuery},roaster_name.ilike.${searchQuery}`)
    .limit(5);

  if (error) {
    console.error("Supabase Search Error:", error.message);
    return [];
  }
  
  return data || [];
}

export async function saveComparisonAction(formData: FormData) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) return redirect('/?error=Unauthorized');

  // Compares the caller's own coffees (ownership enforced below).
  // Beta Tester and up for now.
  const { data: profile } = await supabase
    .from('profiles')
    .select('approved, access_tier, is_admin')
    .eq('id', user.id)
    .single();

  if (profile?.approved !== true) {
    return redirect('/pending');
  }
  if (!canUse(profile, 'comparison')) {
    return redirect('/dashboard?error=Access+Restricted');
  }

  const coffee_a_id = formData.get('coffee_a_id');
  const coffee_b_id = formData.get('coffee_b_id');
  const brew_a = formData.get('brew_notes_a');
  const brew_b = formData.get('brew_notes_b');

  if (!coffee_a_id || !coffee_b_id) {
    return redirect('/dashboard/comparison?error=Missing+IDs');
  }

  // Validate UUID format before touching the DB
  const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  const aId = String(coffee_a_id);
  const bId = String(coffee_b_id);
  if (!UUID_RE.test(aId) || !UUID_RE.test(bId)) {
    return redirect('/dashboard/comparison?error=Invalid+IDs');
  }

  // Verify both entries belong to the current user — prevents IDOR
  const { data: owned } = await supabase
    .from('coffee_entries')
    .select('id')
    .in('id', [aId, bId])
    .eq('user_id', user.id);

  if (!owned || owned.length !== 2) {
    return redirect('/dashboard/comparison?error=Invalid+entries');
  }

  const comparison_data = {
    brew: { a: brew_a, b: brew_b },
    taste: { a: formData.get('taste_notes_a'), b: formData.get('taste_notes_b') }
  };

  const { error } = await supabase
    .from('brewing_comparisons')
    .insert([{
      user_id: user.id,
      coffee_a_id: aId,
      coffee_b_id: bId,
      comparison_data
    }]);

  if (error) {
    console.error('Comparison save failed:', error.message);
    return redirect('/dashboard/comparison?error=Save+failed');
  }

  revalidatePath('/dashboard');
  return redirect('/dashboard?message=Comparison+Archived');
}
