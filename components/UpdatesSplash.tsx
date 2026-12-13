'use client'

import { useState, useSyncExternalStore } from 'react'
import { X, Zap, ShieldCheck, Fingerprint, Share2 } from 'lucide-react'

// Current Journal Version
const LATEST_VERSION = '1.4.0' 
const noSubscribe = () => () => {}

export default function UpdatesSplash() {
  // Unseen if this browser hasn't dismissed this version yet. Read from
  // localStorage on the client only (the server render shows nothing).
  const unseen = useSyncExternalStore(
    noSubscribe,
    () => localStorage.getItem('journal_version') !== LATEST_VERSION,
    () => false,
  )
  const [closed, setClosed] = useState(false)
  const isOpen = unseen && !closed

  const handleClose = () => {
    localStorage.setItem('journal_version', LATEST_VERSION)
    setClosed(true)
  }

  if (!isOpen) return null

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-background/40 backdrop-blur-xl p-6 animate-in fade-in duration-500">
      <div className="relative w-full max-w-lg rounded-[3rem] border border-primary/20 bg-card shadow-[0_0_50px_-12px_color-mix(in_oklab,var(--primary)_30%,transparent)] overflow-hidden">
        
        {/* Header: Branded for the Journal */}
        <div className="bg-primary p-10 text-primary-foreground">
          <div className="flex justify-between items-start mb-6">
            <div className="h-12 w-12 bg-white/20 rounded-2xl flex items-center justify-center backdrop-blur-md">
              <Zap size={24} className="fill-current" />
            </div>
            <button onClick={handleClose} aria-label="Close" className="opacity-80 hover:opacity-100 transition-opacity">
              <X size={24} />
            </button>
          </div>
          <h2 className="text-4xl font-black italic uppercase tracking-tighter leading-none">
            Journal Update<br />Deployed
          </h2>
          <p className="text-[11px] font-black uppercase tracking-[0.3em] mt-4 italic">
            Version {LATEST_VERSION}
          </p>
        </div>

        {/* Change Log: Focused on Coffee Codes & Discovery */}
        <div className="p-10 space-y-8">
          <div className="space-y-6">
            <UpdateItem 
              icon={<Fingerprint size={18} className="text-primary" />}
              title="Archive Identity Codes"
              desc="Every coffee you log now generates a unique 5-digit 'Coffee Code'. Use this fingerprint to identify and recall specific roasts across your entire history."
            />
            <UpdateItem 
              icon={<Share2 size={18} className="text-primary" />}
              title="Seamless Sharing"
              desc="Share your discoveries with a single link. When others click your link, the Journal automatically imports the roaster info, variety, and processing specs."
            />
            <UpdateItem 
              icon={<ShieldCheck size={18} className="text-primary" />}
              title="Privacy Sovereignty"
              desc="You control your data. Use the Privacy Toggles in Settings to decide which logs are discoverable by the community via their Identity codes."
            />
          </div>

          <button 
            onClick={handleClose}
            className="w-full py-6 bg-primary text-primary-foreground rounded-2xl font-black uppercase tracking-[0.3em] text-[11px] shadow-lg active:scale-[0.98] transition-all"
          >
            Enter the Journal
          </button>
        </div>
      </div>
    </div>
  )
}

function UpdateItem({ icon, title, desc }: { icon: React.ReactNode, title: string, desc: string }) {
  return (
    <div className="flex gap-5">
      <div className="shrink-0 h-10 w-10 rounded-xl bg-muted flex items-center justify-center border border-border">
        {icon}
      </div>
      <div className="space-y-1">
        <h4 className="text-[11px] font-black uppercase tracking-widest text-foreground italic">{title}</h4>
        <p className="text-[11px] font-bold text-muted-foreground leading-relaxed uppercase tracking-tight">
          {desc}
        </p>
      </div>
    </div>
  )
}