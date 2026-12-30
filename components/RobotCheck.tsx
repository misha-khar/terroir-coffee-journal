'use client'

import { useEffect, useRef } from 'react'
import { useFormStatus } from 'react-dom'

// Cloudflare Turnstile. Supabase checks the answer, so the secret key lives
// there and never in this app. With no site key the check is simply not shown.
const SITE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY
const SCRIPT = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'
const LOAD_TIMEOUT_MS = 15_000

export type RobotCheckState = 'checking' | 'ready' | 'failed'
export const robotCheckStart: RobotCheckState = SITE_KEY ? 'checking' : 'ready'

type Turnstile = {
  render: (el: HTMLElement, options: Record<string, unknown>) => string | undefined
  reset: (id: string) => void
  remove: (id: string) => void
}
const turnstile = () => (window as unknown as { turnstile?: Turnstile }).turnstile

let loading: Promise<Turnstile> | null = null
function loadTurnstile(): Promise<Turnstile> {
  const loaded = turnstile()
  if (loaded) return Promise.resolve(loaded)
  loading ??= new Promise<Turnstile>((resolve, reject) => {
    const script = document.createElement('script')
    const fail = () => { loading = null; script.remove(); reject(new Error('Robot check did not load')) }
    const timer = setTimeout(fail, LOAD_TIMEOUT_MS)
    script.src = SCRIPT
    script.async = true
    script.onload = () => { clearTimeout(timer); const t = turnstile(); if (t) resolve(t); else fail() }
    script.onerror = () => { clearTimeout(timer); fail() }
    document.head.appendChild(script)
  })
  return loading
}

/**
 * Goes inside a <form>. Turnstile adds its answer to the form as a hidden
 * field (cf-turnstile-response). Each answer works once, so a new check starts
 * after every submit.
 */
export default function RobotCheck({ state, onChange }: {
  state: RobotCheckState
  onChange: (state: RobotCheckState) => void
}) {
  const box = useRef<HTMLDivElement>(null)
  const widget = useRef<string | undefined>(undefined)
  const submitted = useRef(false)
  const { pending } = useFormStatus()

  useEffect(() => {
    if (!SITE_KEY) return
    let gone = false
    onChange('checking')
    loadTurnstile().then(t => {
      if (gone || !box.current) return
      widget.current = t.render(box.current, {
        sitekey: SITE_KEY,
        theme: 'light',
        // The full-width box needs 300px.
        size: box.current.clientWidth < 300 ? 'compact' : 'flexible',
        callback: () => onChange('ready'),
        'expired-callback': () => onChange('checking'),
        'timeout-callback': () => onChange('checking'),
        // Turnstile keeps retrying by itself, and a later pass clears this.
        'error-callback': () => { onChange('failed'); return true },
      })
      if (!widget.current) onChange('failed')
    }).catch(() => { if (!gone) onChange('failed') })
    return () => {
      gone = true
      if (widget.current) turnstile()?.remove(widget.current)
      widget.current = undefined
    }
  }, [onChange])

  useEffect(() => {
    if (pending) { submitted.current = true; return }
    if (!submitted.current) return
    submitted.current = false
    if (!widget.current) return
    onChange('checking')
    turnstile()?.reset(widget.current)
  }, [pending, onChange])

  if (!SITE_KEY) return null
  return (
    <div>
      <div ref={box} className="min-h-[65px] text-center min-[350px]:-mx-3 sm:mx-0" />
      {state === 'failed' && (
        <p role="alert" className="mt-2 text-xs font-bold text-red-600">
          The robot check didn&apos;t load. Turn off any ad blocker for this site and reload, or continue with Google.
        </p>
      )}
    </div>
  )
}
