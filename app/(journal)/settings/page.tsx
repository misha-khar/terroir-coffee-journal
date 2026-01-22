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

  // Pre-load the global search preference
  const globalRoasterSearch = user?.user_metadata?.global_roaster_search !== false;

  // NEW: Pre-load the current theme preference from user metadata
  const currentTheme = user?.user_metadata?.theme || 'default';

  return (
    <div className="min-h-screen bg-background pb-20 font-sans transition-colors duration-300">
      <nav className="sticky top-0 z-30 border-b border-border bg-background/70 backdrop-blur-lg px-4 py-4">
        <div className="mx-auto flex max-w-xl items-center gap-4">
          <Link href="/dashboard" className="text-muted-foreground hover:text-foreground transition-colors">
            <ArrowLeft size={20} />
          </Link>
          <span className="font-bold tracking-tight text-foreground italic uppercase">Account Settings</span>
        </div>
      </nav>

      <main className="mx-auto max-w-xl px-4 py-12 space-y-12">
        <section className="space-y-6">
          <header className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-primary flex items-center justify-center text-primary-foreground shadow-lg">
              <ShieldAlert size={20} />
            </div>
            <h2 className="text-xs font-black uppercase tracking-[0.2em] text-foreground italic">Identity & Expertise</h2>
          </header>

          {/* Pass the extracted DB info and the currentTheme into the form component */}
          <SettingsForm 
            currentScreenName={currentScreenName} 
            currentExp={currentExp} 
            globalRoasterSearch={globalRoasterSearch} 
            currentTheme={currentTheme}
          />
        </section>

        <section className="pt-12 border-t border-border space-y-6">
          <h2 className="text-xs font-black uppercase tracking-[0.2em] text-destructive italic">Danger Zone</h2>
          <div className="rounded-3xl border border-destructive/20 bg-destructive/5 p-8">
            <Dialog>
              <DialogTrigger asChild>
                <Button variant="destructive" className="w-full sm:w-auto font-black uppercase tracking-widest text-[10px] py-6 px-10 rounded-2xl">
                  Purge Account
                </Button>
              </DialogTrigger>
              <DialogContent className="sm:max-w-[425px] rounded-[2.5rem] border-none shadow-2xl bg-background">
                <DialogHeader className="items-center text-center">
                  <div className="p-4 bg-destructive/10 text-destructive rounded-full mb-4">
                    <Trash2 size={32} />
                  </div>
                  <DialogTitle className="text-2xl font-black italic uppercase tracking-tighter text-foreground">Destroy Record?</DialogTitle>
                  <DialogDescription className="text-sm font-medium text-muted-foreground leading-relaxed px-4">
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