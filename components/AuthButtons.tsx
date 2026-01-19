// components/AuthButtons.tsx
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/server";
import { signOut, login, signup, signInWithGoogle } from "@/app/actions";
import { Coffee, AlertCircle, CheckCircle2 } from "lucide-react";

interface AuthButtonsProps {
  variant?: "default" | "prominent";
  searchParams?: { message?: string; error?: string };
}

export default async function AuthButtons({ variant = "default", searchParams }: AuthButtonsProps) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (user) {
    return (
      <div className="flex flex-col sm:flex-row items-center gap-4 w-full justify-center">
        <Button asChild variant={variant === "prominent" ? "default" : "outline"} className={variant === "prominent" ? "w-full sm:w-auto px-8 py-6 text-lg shadow-lg" : ""}>
          <a href="/dashboard">Go to Dashboard</a>
        </Button>
        <form action={signOut} className="w-full sm:w-auto">
          <Button variant="ghost" type="submit" className="w-full">Sign Out</Button>
        </form>
      </div>
    );
  }

  // Open modal automatically if there is feedback to show
  const hasFeedback = !!(searchParams?.error || searchParams?.message);

  return (
    <Dialog defaultOpen={hasFeedback}>
      <DialogTrigger asChild>
        <Button variant="default" className={variant === "prominent" ? "w-full sm:w-auto px-8 py-6 text-lg shadow-lg font-black italic uppercase tracking-tighter" : ""}>
          Sign In to Journal
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader className="items-center text-center">
          <div className="p-3 bg-zinc-100 rounded-full mb-2">
            <Coffee className="w-6 h-6" />
          </div>
          <DialogTitle className="text-2xl font-black italic uppercase tracking-tighter">Vault Access</DialogTitle>
          <DialogDescription className="uppercase tracking-widest text-[10px] font-bold text-zinc-500">
            Identify yourself to continue
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-6 py-4">
          {/* Status Feedback Messaging */}
          {searchParams?.error && (
            <div className="flex items-center gap-3 p-4 rounded-xl bg-red-50 border border-red-100 text-red-600 animate-in fade-in slide-in-from-top-2">
              <AlertCircle size={16} />
              <p className="text-[10px] font-black uppercase tracking-widest">{searchParams.error}</p>
            </div>
          )}

          {searchParams?.message && (
            <div className="flex items-center gap-3 p-4 rounded-xl bg-green-50 border border-green-100 text-green-600 animate-in fade-in slide-in-from-top-2">
              <CheckCircle2 size={16} />
              <p className="text-[10px] font-black uppercase tracking-widest">{searchParams.message}</p>
            </div>
          )}

          <form className="grid gap-4">
            <div className="grid gap-2">
              <input name="email" type="email" placeholder="Credential Email" required className="flex h-12 w-full rounded-xl border border-input bg-zinc-50 px-4 text-sm font-bold focus:ring-2 focus:ring-zinc-900 outline-none" />
              <input name="password" type="password" placeholder="Secret Key" required className="flex h-12 w-full rounded-xl border border-input bg-zinc-50 px-4 text-sm font-bold focus:ring-2 focus:ring-zinc-900 outline-none" />
            </div>
            
            <div className="flex flex-col gap-3 pt-2">
              <Button formAction={login} type="submit" className="w-full font-black uppercase tracking-widest text-[10px] py-6 shadow-lg">
                Enter Archive
              </Button>
              <Button formAction={signup} variant="ghost" className="text-zinc-400 hover:text-zinc-900 text-[10px] font-black uppercase tracking-widest">
                Register New Identity
              </Button>
            </div>
          </form>

          <div className="relative">
            <div className="absolute inset-0 flex items-center"><span className="w-full border-t" /></div>
            <div className="relative flex justify-center text-[10px] uppercase font-black tracking-widest"><span className="bg-background px-4 text-zinc-300">Auth Sync</span></div>
          </div>

          <form action={signInWithGoogle}>
            <Button variant="outline" type="submit" className="w-full font-bold uppercase tracking-widest gap-2 py-6">
              <img src="https://www.google.com/favicon.ico" alt="Google" className="h-4 w-4 opacity-70" />
              Continue with Google
            </Button>
          </form>
        </div>
      </DialogContent>
    </Dialog>
  );
}