'use client'

import { useState } from 'react'
import { login, signup } from '@/app/actions'
import { Button } from "@/components/ui/button"
import { AlertCircle, CheckCircle2 } from "lucide-react"

export default function AuthForm({ searchParams }: { searchParams?: any }) {
  const [mode, setMode] = useState<'login' | 'signup'>('login')
  const [isPending, setIsPending] = useState(false)

  // This ensures we capture the redirect destination from the URL
  const nextRoute = searchParams?.next || '/dashboard'

  return (
    <div className="grid gap-6 py-4">
      {/* Error Notifications */}
      {searchParams?.error && (
        <div className="flex items-center gap-3 p-4 rounded-xl bg-red-50 border border-red-100 text-red-600 animate-in fade-in slide-in-from-top-2">
          <AlertCircle size={16} />
          <p className="text-[10px] font-black uppercase tracking-widest">{searchParams.error}</p>
        </div>
      )}

      {/* Success Notifications */}
      {searchParams?.message && (
        <div className="flex items-center gap-3 p-4 rounded-xl bg-green-50 border border-green-100 text-green-600 animate-in fade-in slide-in-from-top-2">
          <CheckCircle2 size={16} />
          <p className="text-[10px] font-black uppercase tracking-widest">{searchParams.message}</p>
        </div>
      )}

      <form className="grid gap-4" onSubmit={() => setIsPending(true)}>
        {/* REDIRECT PERSISTENCE: This hidden input sends the destination to your server actions */}
        <input type="hidden" name="next" value={nextRoute} />

        <div className="grid gap-2">
          <input 
            name="email" 
            type="email" 
            placeholder="Email Address" 
            required 
            className="flex h-12 w-full rounded-xl border border-input bg-zinc-50 px-4 text-sm font-bold focus:ring-2 focus:ring-zinc-900 outline-none" 
          />
          <input 
            name="password" 
            type="password" 
            placeholder="Password" 
            required 
            className="flex h-12 w-full rounded-xl border border-input bg-zinc-50 px-4 text-sm font-bold focus:ring-2 focus:ring-zinc-900 outline-none" 
          />
          
          {mode === 'signup' && (
            <input 
              name="confirm_password" 
              type="password" 
              placeholder="Confirm Password" 
              required 
              className="flex h-12 w-full rounded-xl border border-input bg-zinc-50 px-4 text-sm font-bold focus:ring-2 focus:ring-zinc-900 outline-none animate-in fade-in" 
            />
          )}
        </div>
        
        <div className="flex flex-col gap-3 pt-2">
          <Button 
            formAction={mode === 'login' ? login : signup} 
            disabled={isPending}
            className="w-full font-black uppercase tracking-widest text-[10px] py-6 shadow-lg"
          >
            {isPending ? 'Syncing...' : mode === 'login' ? 'Enter Archive' : 'Register Identity'}
          </Button>
          
          <button 
            type="button"
            onClick={() => setMode(mode === 'login' ? 'signup' : 'login')}
            className="text-zinc-400 hover:text-zinc-900 text-[10px] font-black uppercase tracking-widest transition-colors"
          >
            {mode === 'login' ? "Register New Identity" : "Already Registered? Enter Archive"}
          </button>
        </div>
      </form>
    </div>
  )
}