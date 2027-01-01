'use client'

import { useState, useEffect } from 'react'
import { usePathname } from 'next/navigation'
import { Plus, Share, X } from 'lucide-react'

// Chrome's install prompt event (not in TypeScript's DOM types yet).
interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

// iPhones never offer to install, so explain how. Apps with their own built-in
// browser can't add to the home screen.
const IPHONE_TIP_KEY = 'iphone-install-tip-dismissed'
function needsIphoneTip() {
  const standalone = (navigator as { standalone?: boolean }).standalone // iPhone and iPad only
  if (standalone !== false || /FBAN|FBAV|Instagram|Line\/|GSA\//.test(navigator.userAgent)) return false
  try { return localStorage.getItem(IPHONE_TIP_KEY) !== 'true' } catch { return false }
}

function IphoneTip() {
  const [show, setShow] = useState(needsIphoneTip)
  if (!show) return null
  return (
    <div data-testid="iphone-install-tip" className="install-tip fixed inset-x-4 bottom-[max(1rem,env(safe-area-inset-bottom))] z-40 animate-in slide-in-from-bottom-10 duration-700">
      <div className="mx-auto flex max-w-xl items-start gap-4 rounded-[2rem] border border-white/10 bg-zinc-900 p-5 text-white shadow-2xl">
        <Share size={22} className="mt-0.5 shrink-0" aria-hidden="true" />
        <div className="flex-1 space-y-1">
          <h2 className="text-sm font-black">Add Terroir to your home screen</h2>
          <p className="text-sm text-zinc-200">Tap your browser&apos;s Share button, then <strong>Add to Home Screen</strong>. If you don&apos;t see Share, look under the ⋯ menu.</p>
        </div>
        <button
          type="button"
          aria-label="Dismiss"
          onClick={() => {
            setShow(false)
            try { localStorage.setItem(IPHONE_TIP_KEY, 'true') } catch { /* shows again next time */ }
          }}
          className="-m-2 flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-zinc-300 hover:text-white"
        >
          <X size={20} />
        </button>
      </div>
    </div>
  )
}

export default function InstallPrompt() {
  const pathname = usePathname()
  const [mounted, setMounted] = useState(false)
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null)
  const [isVisible, setIsVisible] = useState(false)

  useEffect(() => {
    const id = requestAnimationFrame(() => setMounted(true))
    return () => cancelAnimationFrame(id)
  }, [])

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

  // Home screen only: by then they're signed in and have seen the app.
  if (mounted && !isVisible && pathname === '/dashboard') return <IphoneTip />
  if (!isVisible) return null

  return (
    <div className="fixed bottom-[max(1.5rem,env(safe-area-inset-bottom))] left-6 right-6 z-[100] animate-in slide-in-from-bottom-10 duration-700">
      <div className="mx-auto max-w-xl bg-zinc-900 text-white p-6 rounded-[2.5rem] shadow-2xl border border-white/10 flex items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="h-12 w-12 rounded-2xl bg-white/5 flex items-center justify-center shrink-0">
            <Plus size={24} className="text-white" />
          </div>
          <div className="space-y-0.5">
            <h3 className="text-sm font-black uppercase tracking-widest italic">Add to Home Screen</h3>
            <p className="text-[11px] font-bold text-zinc-500 uppercase tracking-tight">Access the Vault instantly from your home screen.</p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={handleInstall}
            className="bg-white text-zinc-900 px-5 py-3 rounded-2xl text-[11px] font-black uppercase tracking-[0.2em] active:scale-95 transition shadow-lg"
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