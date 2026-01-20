import { createClient } from '@/lib/supabase/server'
import { deleteUserAccount } from '@/app/actions'
import SettingsForm from '@/components/SettingsForm'
import Link from 'next/link'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { ArrowLeft, Trash2, ShieldAlert } from 'lucide-react'

export default async function SettingsPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  // Extract metadata to ensure the form is pre-populated with DB values
  const currentScreenName = user?.user_metadata?.screen_name || ''
  const currentExp = user?.user_metadata?.experience_level || 'Beginner'

  // NEW: Pre-load the global search preference
  const globalRoasterSearch = user?.user_metadata?.global_roaster_search !== false;

  return (
    <div className="min-h-screen bg-[#FDFDFC] pb-20 font-sans">
      <nav className="sticky top-0 z-30 border-b border-zinc-100 bg-white/70 backdrop-blur-lg px-4 py-4">
        <div className="mx-auto flex max-w-xl items-center gap-4">
          <Link href="/dashboard" className="text-zinc-400 hover:text-zinc-900 transition-colors">
            <ArrowLeft size={20} />
          </Link>
          <span className="font-bold tracking-tight text-zinc-900 italic uppercase">Account Settings</span>
        </div>
      </nav>

      <main className="mx-auto max-w-xl px-4 py-12 space-y-12">
        <section className="space-y-6">
          <header className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-zinc-900 flex items-center justify-center text-white shadow-lg">
              <ShieldAlert size={20} />
            </div>
            <h2 className="text-xs font-black uppercase tracking-[0.2em] text-zinc-900 italic">Identity & Expertise</h2>
          </header>

          {/* Pass the extracted DB info into the form component */}
          <SettingsForm 
    currentScreenName={user?.user_metadata?.screen_name || ''} 
    currentExp={user?.user_metadata?.experience_level || 'Beginner'} 
    globalRoasterSearch={globalRoasterSearch} 
  />
        </section>

        {/* Danger Zone remains unchanged */}
        <section className="pt-12 border-t border-zinc-100 space-y-6">
          <h2 className="text-xs font-black uppercase tracking-[0.2em] text-red-300 italic">Danger Zone</h2>
          <div className="rounded-3xl border border-red-50 bg-red-50/20 p-8">
            <Dialog>
              <DialogTrigger asChild>
                <Button variant="destructive" className="w-full sm:w-auto font-black uppercase tracking-widest text-[10px] py-6 px-10 rounded-2xl">
                  Purge Account
                </Button>
              </DialogTrigger>
              <DialogContent className="sm:max-w-[425px] rounded-[2.5rem] border-none shadow-2xl">
                <DialogHeader className="items-center text-center">
                  <div className="p-4 bg-red-50 text-red-600 rounded-full mb-4">
                    <Trash2 size={32} />
                  </div>
                  <DialogTitle className="text-2xl font-black italic uppercase tracking-tighter">Destroy Record?</DialogTitle>
                  <DialogDescription className="text-sm font-medium text-zinc-500 leading-relaxed px-4">
                    This will permanently delete your profile and all archived specialty discoveries.
                  </DialogDescription>
                </DialogHeader>
                <DialogFooter className="mt-6">
                  <form action={deleteUserAccount} className="w-full">
                    <Button type="submit" variant="destructive" className="w-full font-black uppercase tracking-widest text-[10px] py-6 rounded-2xl">
                      Confirm Deletion
                    </Button>
                  </form>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          </div>
        </section>
      </main>
    </div>
  )
}