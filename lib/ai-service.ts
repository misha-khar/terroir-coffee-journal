// Runs an AI request on Cloudflare first, with Gemini as the backup. Server only.
//
// Used for bag scans and roaster-name clean-up. Who gets Cloudflare is set in
// Admin (app_settings.cloudflare_ai); everyone else goes straight to Gemini, and
// so does everything if the setting can't be read or the keys aren't set.

import { google } from '@ai-sdk/google'
import { generateText } from 'ai'
import { waitUntil } from '@vercel/functions'
import { createAdminClient } from '@/lib/supabase/admin'
import type { CloudflareAiMode } from '@/lib/ai-settings'

const GEMINI_MODEL = 'gemini-3.5-flash-lite'
const CLOUDFLARE_MODEL = '@cf/google/gemma-4-26b-a4b-it'
/** After a failure, go straight to Gemini for a while instead of making everyone wait. */
const PAUSE_MS = 5 * 60_000
let pausedUntil = 0
/** One slow reply is common, so it takes two in a row to pause. */
let slowInARow = 0

type Service = 'cloudflare' | 'gemini'

export interface AiRequest {
  feature: 'scan' | 'roaster'
  system?: string
  prompt: string
  images?: string[]     // raw base64 JPEGs
  isAdmin: boolean
  /** Let the Cloudflare model reason first: slower, but better at judgement calls. */
  think?: boolean
  /** How long Cloudflare gets before Gemini takes over. */
  timeoutMs: number
}

class CloudflareError extends Error {
  constructor(readonly reason: string, readonly pause = true) { super(`Cloudflare AI: ${reason}`) }
}

/**
 * @param read turns the reply into the result, and throws if it can't be used.
 *   An unusable Cloudflare reply goes to Gemini; an unusable Gemini reply is thrown.
 */
export async function askAi<T>(req: AiRequest, read: (text: string) => T): Promise<T> {
  const keys = { account: process.env.CLOUDFLARE_ACCOUNT_ID, token: process.env.CLOUDFLARE_AI_TOKEN }
  if (keys.account && keys.token && Date.now() >= pausedUntil && await cloudflareAllowed(req.isAdmin)) {
    const started = Date.now()
    try {
      const text = await askCloudflare(req, keys.account, keys.token)
      let result: T
      try { result = read(text) } catch { throw new CloudflareError('unreadable', false) }
      slowInARow = 0
      record(req.feature, 'cloudflare', started, null)
      return result
    } catch (err) {
      const e = err instanceof CloudflareError ? err : new CloudflareError('failed')
      slowInARow = e.reason === 'timeout' ? slowInARow + 1 : 0
      if (e.pause && (e.reason !== 'timeout' || slowInARow >= 2)) pausedUntil = Date.now() + PAUSE_MS
      console.error(`${e.message}; using Gemini for this ${req.feature}.`)
      record(req.feature, 'cloudflare', started, e.reason)
    }
  }

  const started = Date.now()
  try {
    const result = read(await askGemini(req))
    record(req.feature, 'gemini', started, null)
    return result
  } catch (err) {
    record(req.feature, 'gemini', started, 'failed')
    throw err
  }
}

async function cloudflareAllowed(isAdmin: boolean): Promise<boolean> {
  try {
    const { data, error } = await createAdminClient().from('app_settings').select('cloudflare_ai').single()
    if (error) throw new Error(error.message)
    const mode = data.cloudflare_ai as CloudflareAiMode
    return mode === 'everyone' || (mode === 'admins' && isAdmin)
  } catch (err) {
    console.error('Cloudflare AI setting not read:', err instanceof Error ? err.message : err)
    return false
  }
}

async function askCloudflare(req: AiRequest, account: string, token: string): Promise<string> {
  try {
    const res = await fetch(`https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(account)}/ai/v1/chat/completions`, {
      method: 'POST',
      signal: AbortSignal.timeout(req.timeoutMs),
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: CLOUDFLARE_MODEL,
        max_completion_tokens: req.think ? 6000 : 2000,
        ...(req.think ? {} : { chat_template_kwargs: { enable_thinking: false } }),
        messages: [
          ...(req.system ? [{ role: 'system', content: req.system }] : []),
          {
            role: 'user',
            content: req.images?.length
              ? [
                  ...req.images.map(b64 => ({ type: 'image_url', image_url: { url: `data:image/jpeg;base64,${b64}` } })),
                  { type: 'text', text: req.prompt },
                ]
              : req.prompt,
          },
        ],
      }),
    })
    const body = await res.json().catch(() => null)
    if (!res.ok) {
      // 3036: the day's free allowance is used up.
      const dailyLimit = Array.isArray(body?.errors) && body.errors.some((e: { code?: unknown }) => e?.code === 3036)
      // A 4xx about this one request (e.g. 400, 413) says nothing about the next.
      throw new CloudflareError(dailyLimit ? 'daily_limit' : `http_${res.status}`, ![400, 413, 422].includes(res.status))
    }
    const choice = body?.choices?.[0]
    const text = choice?.message?.content
    if (typeof text !== 'string' || !text.trim() || choice.finish_reason === 'length') throw new CloudflareError('unreadable', false)
    return text
  } catch (err) {
    if (err instanceof CloudflareError) throw err
    throw new CloudflareError(err instanceof Error && err.name === 'TimeoutError' ? 'timeout' : 'unreachable')
  }
}

async function askGemini(req: AiRequest): Promise<string> {
  const { text } = await generateText({
    model: google(GEMINI_MODEL),
    system: req.system,
    messages: [{
      role: 'user',
      content: [
        ...(req.images ?? []).map(image => ({ type: 'image' as const, image, mediaType: 'image/jpeg' })),
        { type: 'text' as const, text: req.prompt },
      ],
    }],
  })
  return text
}

/** Speed and failures for Admin. No user, photo or text is kept. */
function record(feature: AiRequest['feature'], service: Service, started: number, failure: string | null) {
  const ms = Date.now() - started
  waitUntil((async () => {
    try {
      const { error } = await createAdminClient().from('ai_service_log').insert({ feature, service, ms, failure })
      if (error) console.error('AI service log failed:', error.message)
    } catch (err) {
      console.error('AI service log failed:', err instanceof Error ? err.message : err)
    }
  })())
}
