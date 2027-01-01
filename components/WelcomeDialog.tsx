'use client'

import { useState, useSyncExternalStore } from 'react'
import { useRouter } from 'next/navigation'
import { Plus, Camera, BarChart3 } from 'lucide-react'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { AI_ACCESS_MIN_ENTRIES } from '@/lib/access'

const SEEN_KEY = 'welcome_seen'
const noSubscribe = () => () => {}

// Storage can be blocked (some private windows). Then the welcome just shows again.
function seen(): boolean {
  try { return localStorage.getItem(SEEN_KEY) === '1' } catch { return false }
}

const STEPS = [
  { icon: Plus, title: 'Log a coffee', text: 'The name, the roaster and what you thought is plenty. Add more whenever you like.' },
  { icon: Camera, title: 'Skip the typing', text: "Snap a photo of the bag, or paste a friend's share code." },
  { icon: BarChart3, title: 'Learn your taste', text: `Your stats build as you log. After ${AI_ACCESS_MIN_ENTRIES} coffees you can ask for AI insights.` },
]

/** Shown once to people who haven't logged a coffee yet. */
export default function WelcomeDialog({ hold }: {
  /** They arrived to do something (e.g. a share link), so don't cover it this visit. */
  hold: boolean
}) {
  const router = useRouter()
  // Kept from the first render: the dashboard clears those links from the address.
  const [held] = useState(hold)
  const [closed, setClosed] = useState(false)
  const unseen = useSyncExternalStore(noSubscribe, () => !seen(), () => false)

  function close() {
    try { localStorage.setItem(SEEN_KEY, '1') } catch { /* shows again next time */ }
    setClosed(true)
  }

  return (
    <Dialog open={unseen && !held && !closed} onOpenChange={open => { if (!open) close() }}>
      <DialogContent data-testid="welcome" className="max-h-[calc(100svh-2rem)] overflow-y-auto rounded-[2rem] p-6 sm:max-w-md sm:p-8">
        <DialogHeader className="pr-6 text-left">
          <DialogTitle className="text-3xl font-black italic uppercase tracking-tighter">Welcome to your journal</DialogTitle>
          <DialogDescription>A place to remember every coffee you try, and work out what you love.</DialogDescription>
        </DialogHeader>
        <ol className="space-y-4 py-2">
          {STEPS.map(({ icon: Icon, title, text }) => (
            <li key={title} className="flex gap-4">
              <div className="shrink-0 h-10 w-10 rounded-xl bg-muted border border-border flex items-center justify-center">
                <Icon size={18} className="text-primary" aria-hidden="true" />
              </div>
              <div>
                <p className="text-sm font-black text-foreground">{title}</p>
                <p className="text-sm text-muted-foreground">{text}</p>
              </div>
            </li>
          ))}
        </ol>
        <div className="grid gap-2">
          <Button onClick={() => { close(); router.push('/dashboard?log=1') }} className="w-full py-6 rounded-2xl font-black uppercase tracking-widest text-[11px]">
            Log my first coffee
          </Button>
          <Button variant="ghost" onClick={close} className="w-full text-[11px] font-black uppercase tracking-widest text-muted-foreground">
            Look around first
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
