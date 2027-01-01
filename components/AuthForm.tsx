'use client'

import { useState, useActionState } from 'react'
import { useFormStatus } from 'react-dom'
import { login, signup, resetPassword } from '@/app/actions'
import { Button } from "@/components/ui/button"
import RobotCheck, { robotCheckStart } from "@/components/RobotCheck"
import { AlertCircle, CheckCircle2 } from "lucide-react"

type Mode = 'login' | 'signup' | 'reset'

// Full width and at least 48px tall, so they're easy to hit with a thumb.
const SWITCH_BUTTON = 'h-auto min-h-12 w-full touch-manipulation whitespace-normal rounded-xl text-xs font-black uppercase tracking-wider'

function SubmitButton({ checking, label, busyLabel, formAction }: {
  checking: boolean
  label: string
  busyLabel: string
  formAction?: (formData: FormData) => Promise<never>
}) {
  const { pending } = useFormStatus()
  return (
    <Button
      type="submit"
      formAction={formAction}
      disabled={pending || checking}
      className="w-full font-black uppercase tracking-widest text-[11px] py-6 shadow-lg"
    >
      {pending ? busyLabel : checking ? 'Checking you\'re human...' : label}
    </Button>
  )
}

export default function AuthForm({ searchParams }: {
  searchParams?: { message?: string; error?: string; next?: string }
}) {
  const [mode, setMode] = useState<Mode>('login')
  const [robotCheck, setRobotCheck] = useState(robotCheckStart)
  const [resetState, resetAction] = useActionState(resetPassword, null)

  const nextRoute = searchParams?.next || '/dashboard'

  return (
    <div className="grid gap-6 py-4">
      {/* URL-param notifications (login/signup errors) — hidden in reset mode */}
      {mode !== 'reset' && searchParams?.error && (
        <div className="flex items-center gap-3 p-4 rounded-xl bg-red-50 border border-red-100 text-red-600 animate-in fade-in slide-in-from-top-2">
          <AlertCircle size={16} />
          <p className="text-[11px] font-black uppercase tracking-widest">{searchParams.error}</p>
        </div>
      )}
      {mode !== 'reset' && searchParams?.message && (
        <div className="flex items-center gap-3 p-4 rounded-xl bg-green-50 border border-green-100 text-green-600 animate-in fade-in slide-in-from-top-2">
          <CheckCircle2 size={16} />
          <p className="text-[11px] font-black uppercase tracking-widest">{searchParams.message}</p>
        </div>
      )}

      {/* ── Reset password mode ── */}
      {mode === 'reset' && (
        <form action={resetAction} className="grid gap-4">
          {resetState?.error && (
            <div className="flex items-center gap-3 p-4 rounded-xl bg-red-50 border border-red-100 text-red-600 animate-in fade-in">
              <AlertCircle size={16} />
              <p className="text-[11px] font-black uppercase tracking-widest">{resetState.error}</p>
            </div>
          )}
          {resetState?.success ? (
            <div className="flex items-center gap-3 p-4 rounded-xl bg-green-50 border border-green-100 text-green-600 animate-in fade-in">
              <CheckCircle2 size={16} />
              <p className="text-[11px] font-black uppercase tracking-widest">{resetState.success}</p>
            </div>
          ) : (
            <input
              name="email"
              type="email"
              autoComplete="username"
              placeholder="Email Address"
              required
              className="placeholder:text-zinc-600 flex h-12 w-full rounded-xl border border-input bg-zinc-50 px-4 text-sm font-bold focus:ring-2 focus:ring-zinc-900 outline-none"
            />
          )}
          {!resetState?.success && (
            <>
              <RobotCheck state={robotCheck} onChange={setRobotCheck} />
              <SubmitButton checking={robotCheck === 'checking'} label="Send Reset Link" busyLabel="Sending..." />
            </>
          )}
          <Button
            type="button"
            variant="outline"
            onClick={() => setMode('login')}
            className={SWITCH_BUTTON}
          >
            Back to sign in
          </Button>
        </form>
      )}

      {/* ── Login / Signup mode ── */}
      {mode !== 'reset' && (
        <form className="grid gap-4">
          <input type="hidden" name="next" value={nextRoute} />

          <div className="grid gap-2">
            <input
              name="email"
              type="email"
              autoComplete="username"
              placeholder="Email Address"
              required
              className="placeholder:text-zinc-600 flex h-12 w-full rounded-xl border border-input bg-zinc-50 px-4 text-sm font-bold focus:ring-2 focus:ring-zinc-900 outline-none"
            />
            <input
              name="password"
              type="password"
              autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
              placeholder="Password"
              required
              className="placeholder:text-zinc-600 flex h-12 w-full rounded-xl border border-input bg-zinc-50 px-4 text-sm font-bold focus:ring-2 focus:ring-zinc-900 outline-none"
            />
            {mode === 'signup' && (
              <input
                name="confirm_password"
                type="password"
                autoComplete="new-password"
                placeholder="Confirm Password"
                required
                className="placeholder:text-zinc-600 flex h-12 w-full rounded-xl border border-input bg-zinc-50 px-4 text-sm font-bold focus:ring-2 focus:ring-zinc-900 outline-none animate-in fade-in"
              />
            )}
          </div>

          <RobotCheck state={robotCheck} onChange={setRobotCheck} />

          <div className="flex flex-col gap-3 pt-2">
            <SubmitButton
              formAction={mode === 'login' ? login : signup}
              checking={robotCheck === 'checking'}
              label={mode === 'login' ? 'Sign In' : 'Create Account'}
              busyLabel="Loading..."
            />

            <div className="flex flex-col gap-2">
              {mode === 'login' && (
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => setMode('reset')}
                  className={SWITCH_BUTTON}
                >
                  Forgot password?
                </Button>
              )}
              <Button
                type="button"
                variant="outline"
                onClick={() => setMode(mode === 'login' ? 'signup' : 'login')}
                className={SWITCH_BUTTON}
              >
                {mode === 'login' ? 'Create an account' : 'Already have an account? Sign in'}
              </Button>
            </div>
          </div>
        </form>
      )}
    </div>
  )
}
