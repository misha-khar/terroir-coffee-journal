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

  if (badwords.check(screenName)) {
    return { error: "Please choose a more appropriate screen name." }
  }

  const { error } = await supabase.auth.updateUser({
    data: { 
      screen_name: screenName,
      experience_level: experienceLevel 
    }
  })

  if (error) return { error: error.message }

  revalidatePath('/settings')
  revalidatePath('/dashboard')
  return { success: "Archive credentials updated successfully." }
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
 */

export async function upsertCoffeeLog(id: string | null, prevState: any, formData: FormData) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: "Unauthorized" }

  const payload = {
    user_id: user.id,
    coffee_name: (formData.get('coffee_name') as string) || null,
    roaster_name: formData.get('roaster_name') as string,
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
      caffeine: (formData.get('caffeine') as string) || '4', // Default to Full Caf
    }
  }

  const query = id
    ? supabase.from('coffee_entries').update(payload).eq('id', id).eq('user_id', user.id)
    : supabase.from('coffee_entries').insert(payload)

  const { error } = await query
  if (error) return { error: error.message }

  revalidatePath('/dashboard')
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
 * ANALYZE COFFEE LOGS
 */
export async function analyzePalateMetrics() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  
  // 1. Check if user exists
  if (!user) return { error: "Identify yourself to unlock insights." };

  // 2. Feature Gate: Check for 'is_tester' flag in metadata
  const isTester = user.user_metadata?.is_tester === true;
  if (!isTester) {
    return { error: "Access Restricted: You are not currently in the testing cohort." };
  }

  // Fetch only the necessary fields for sensory analysis
  const { data: logs } = await supabase
    .from('coffee_entries')
    .select('origin_country, rating, flavor_notes, notes, metadata')
    .eq('user_id', user.id);

  if (!logs || logs.length < 3) {
    return { error: "Log at least 3 coffees to calibrate the AI analysis." };
  }

  try {
    const { text } = await generateText({
      model: google("gemini-2.0-flash"),
      prompt: `Act as a professional Q-Grader and sensory analyst. 
      Analyze these coffee logs and identify 3 distinct patterns in this user's palate based on their origins, processing methods, and bag notes. 
      Provide 2 "Expert Recommendations" for what they should seek out next.
      Keep the tone sophisticated yet accessible, like a high-end coffee journal.
      Provide the response in markdown format with appropriate section headings and formating as needed.
      Logs Data: ${JSON.stringify(logs)}`,
    });

    // SAVE TO METADATA: Store the insight and the current timestamp
    const generatedAt = new Date().toISOString();
    await supabase.auth.updateUser({
      data: { 
        last_ai_insight: text,
        ai_insight_generated_at: generatedAt
      }
    });

    return { analysis: text };
  } catch (error: any) {
    console.error("AI Analysis Error:", error);
    return { error: "The sensory engine is currently offline. Please try again later." };
  }
}