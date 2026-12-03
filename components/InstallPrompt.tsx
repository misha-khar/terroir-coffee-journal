'use client'

import { useState, useEffect } from 'react'
import { Plus, X } from 'lucide-react'

// Chrome's install prompt event (not in TypeScript's DOM types yet).
interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

export default function InstallPrompt() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null)
  const [isVisible, setIsVisible] = useState(false)

  useEffect(() => {
    const handler = (event: Event) => {
      const e = event as BeforeInstallPromptEvent
      // Prevent the mini-infobar from appearing on mobile
      e.preventDefault()
      // Stash the event so it can be triggered later
      setDeferredPrompt(e)
      
      // Check if the user has already dismissed the prompt in this session
      const isDismissed = sessionStorage.getItem('pwa-prompt-dismissed') === 'true'

      // Show prompt if not dismissed, and not already in standalone mode
      if (!isDismissed && !window.matchMedia('(display-mode: standalone)').matches) {
        setIsVisible(true)
      }
    }

    window.addEventListener('beforeinstallprompt', handler)

    return () => window.removeEventListener('beforeinstallprompt', handler)
  }, [])

  const handleInstall = async () => {
    if (!deferredPrompt) return

    deferredPrompt.prompt()
    
    const { outcome } = await deferredPrompt.userChoice
    
    if (outcome === 'accepted') {
      setIsVisible(false)
    }
    setDeferredPrompt(null)
  }

  // Handle manual dismissal
  const handleDismiss = () => {
    setIsVisible(false)
    sessionStorage.setItem('pwa-prompt-dismissed', 'true')
  }

  if (!isVisible) return null

  return (
    <div className="fixed bottom-6 left-6 right-6 z-[100] animate-in slide-in-from-bottom-10 duration-700">
      <div className="mx-auto max-w-xl bg-zinc-900 text-white p-6 rounded-[2.5rem] shadow-2xl border border-white/10 flex items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="h-12 w-12 rounded-2xl bg-white/5 flex items-center justify-center shrink-0">
            <Plus size={24} className="text-white" />
          </div>
          <div className="space-y-0.5">
            <h3 className="text-sm font-black uppercase tracking-widest italic">Add to Home Screen</h3>
            <p className="text-[10px] font-bold text-zinc-500 uppercase tracking-tight">Access the Vault instantly from your home screen.</p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={handleInstall}
            className="bg-white text-zinc-900 px-5 py-3 rounded-2xl text-[10px] font-black uppercase tracking-[0.2em] active:scale-95 transition-all shadow-lg"
          >
            Install
          </button>
          <button 
            onClick={handleDismiss} // Use handleDismiss instead of inline state change
            className="h-10 w-10 flex items-center justify-center rounded-xl text-zinc-500 hover:text-white transition-colors"
          >
            <X size={20} />
          </button>
        </div>
      </div>
    </div>
  )
}