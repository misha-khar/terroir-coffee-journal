'use client'

import { useState, useEffect } from 'react'
import { X, Zap, Sparkles, Coffee, ShieldCheck } from 'lucide-react'

// Increment this whenever you push a major UI update
const LATEST_VERSION = '1.2.2' 

export default function UpdatesSplash() {
  const [isOpen, setIsOpen] = useState(false)

  useEffect(() => {
    const savedVersion = localStorage.getItem('vault_version')
    
    if (savedVersion !== LATEST_VERSION) {
      setIsOpen(true)
    }
  }, [])

  const handleClose = () => {
    localStorage.setItem('vault_version', LATEST_VERSION)
    setIsOpen(false)
  }

  if (!isOpen) return null

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-background/40 backdrop-blur-xl p-6 animate-in fade-in duration-500">
      <div className="relative w-full max-w-lg rounded-[3rem] border border-primary/20 bg-card shadow-[0_0_50px_-12px_rgba(var(--primary),0.3)] overflow-hidden">
        
        {/* Aesthetic Header */}
        <div className="bg-primary p-10 text-primary-foreground">
          <div className="flex justify-between items-start mb-6">
            <div className="h-12 w-12 bg-white/20 rounded-2xl flex items-center justify-center backdrop-blur-md">
              <Zap size={24} className="fill-current" />
            </div>
            <button onClick={handleClose} className="opacity-40 hover:opacity-100 transition-opacity">
              <X size={24} />
            </button>
          </div>
          <h2 className="text-4xl font-black italic uppercase tracking-tighter leading-none">
            Journal Update<br />Deployed
          </h2>
          <p className="text-[10px] font-black uppercase tracking-[0.3em] opacity-60 mt-4 italic">
            Version {LATEST_VERSION}
          </p>
        </div>

        {/* Change Log */}
        <div className="p-10 space-y-8">
          <div className="space-y-6">
            <UpdateItem 
              icon={<ShieldCheck size={18} className="text-primary" />}
              title="Coffee Codes!"
              desc="Each coffee log now has a unique 5-digit Archive Identity code for easy sharing and discovery. Find it in the log details."
            />
            <UpdateItem 
              icon={<ShieldCheck size={18} className="text-primary" />}
              title="Sovereignty Guard"
              desc="Privacy toggles now active. Control if you can share your coffee logs publicly. On by default, opt-out anytime in Settings."
            />
            <UpdateItem 
              icon={<Coffee size={18} className="text-primary" />}
              title="Vault Discovery"
              desc="Import bag data instantly using 5-digit Archive Identity codes."
            />
          </div>

          <button 
            onClick={handleClose}
            className="w-full py-6 bg-primary text-primary-foreground rounded-2xl font-black uppercase tracking-[0.3em] text-[10px] shadow-lg active:scale-[0.98] transition-all"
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
        <p className="text-[10px] font-bold text-muted-foreground leading-relaxed uppercase tracking-tight">
          {desc}
        </p>
      </div>
    </div>
  )
}