'use client'

import { useState } from 'react'
import { submitSupportRequest } from '@/app/actions'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { MessageCircle, CheckCircle2, AlertCircle } from "lucide-react"

export default function SupportModal() {
  const [open, setOpen] = useState(false)
  const [status, setStatus] = useState<'idle' | 'pending' | 'success' | 'error'>('idle')

  async function handleSubmit(formData: FormData) {
    setStatus('pending')
    const result = await submitSupportRequest(formData)
    if (result.success) {
      setStatus('success')
      setTimeout(() => {
        setOpen(false)
        setStatus('idle')
      }, 2000)
    } else {
      setStatus('error')
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {/* Updated trigger with requested text */}
        <button className="p-3 text-zinc-400 hover:text-zinc-900 transition-colors rounded-xl hover:bg-zinc-50 flex items-center gap-2">
          <MessageCircle size={20} />
          <span className="hidden md:inline text-[10px] font-black uppercase tracking-widest">
            Submit Feedback / Report Bug
          </span>
        </button>
      </DialogTrigger>

      {/* Centered positioning via fixed + top/left-1/2 + translate 
         The 'sm:rounded-[2.5rem]' and 'rounded-t-[2.5rem]' ensures mobile and desktop look consistent
      */}
      <DialogContent className="fixed left-[50%] top-[50%] translate-x-[-50%] translate-y-[-50%] w-[90vw] sm:max-w-[425px] rounded-[2.5rem] p-8 focus:outline-none">
        <DialogHeader className="items-center text-center">
          <div className="p-3 bg-zinc-900 text-white rounded-2xl mb-4 shadow-lg shadow-zinc-200">
            <MessageCircle size={24} />
          </div>
          <DialogTitle className="text-2xl font-black italic uppercase tracking-tighter">
            Transmission
          </DialogTitle>
          <DialogDescription className="text-[10px] font-bold uppercase tracking-widest text-zinc-400">
            Send feedback or report an archive bug
          </DialogDescription>
        </DialogHeader>

        {status === 'success' ? (
          <div className="py-12 flex flex-col items-center gap-4 animate-in fade-in zoom-in-95">
            <CheckCircle2 size={48} className="text-green-500" />
            <p className="text-[10px] font-black uppercase tracking-widest">Message Received</p>
          </div>
        ) : (
          <form action={handleSubmit} className="space-y-6 pt-4">
            <div className="space-y-2">
              <label className="text-[9px] font-black uppercase tracking-widest text-zinc-300">Request Type</label>
              <select 
                name="type" 
                required 
                className="w-full p-4 rounded-2xl bg-zinc-50 border border-zinc-100 text-sm font-bold focus:ring-2 focus:ring-zinc-900 outline-none appearance-none cursor-pointer"
              >
                <option value="Bug Report">Bug Report</option>
                <option value="Feature Request">Feature Request</option>
                <option value="General Feedback">General Feedback</option>
              </select>
            </div>

            <div className="space-y-2">
              <label className="text-[9px] font-black uppercase tracking-widest text-zinc-300">Description</label>
              <textarea 
                name="description" 
                required 
                placeholder="Provide details..." 
                rows={4}
                className="w-full p-4 rounded-2xl bg-zinc-50 border border-zinc-100 text-sm font-bold focus:ring-2 focus:ring-zinc-900 outline-none resize-none"
              />
            </div>

            {status === 'error' && (
              <div className="flex items-center gap-2 text-red-500 text-[9px] font-black uppercase">
                <AlertCircle size={14} /> Failed to send transmission
              </div>
            )}

            <Button 
              type="submit"
              disabled={status === 'pending'} 
              className="w-full py-6 rounded-2xl font-black uppercase tracking-widest text-[10px] shadow-xl shadow-zinc-100 active:scale-[0.98] transition-all bg-zinc-900 text-white hover:bg-zinc-800"
            >
              {status === 'pending' ? 'Syncing...' : 'Send Transmission'}
            </Button>
          </form>
        )}
      </DialogContent>
    </Dialog>
  )
}