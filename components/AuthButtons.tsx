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
import { signOut, signInWithGoogle } from "@/app/actions";
import AuthForm from "./AuthForm";
import { Coffee } from "lucide-react";

interface AuthButtonsProps {
  variant?: "default" | "prominent";
  // Updated searchParams to be more robust for deep linking
  searchParams?: { message?: string; error?: string; next?: string };
}

export default async function AuthButtons({ variant = "default", searchParams }: AuthButtonsProps) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  // Capture the deep link destination or default to dashboard
  const nextRoute = searchParams?.next || '/dashboard';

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
          <DialogTitle className="text-2xl font-black italic uppercase tracking-tighter">Journal Access</DialogTitle>
          <DialogDescription className="uppercase tracking-widest text-[10px] font-bold text-zinc-500">
            Sign in with your credentials to continue
          </DialogDescription>
        </DialogHeader>

        {/* Existing AuthForm already handles the hidden 'next' field internally */}
        <AuthForm searchParams={searchParams} />

        <div className="relative">
          <div className="absolute inset-0 flex items-center"><span className="w-full border-t" /></div>
          <div className="relative flex justify-center text-[10px] uppercase font-black tracking-widest"><span className="bg-background px-4 text-zinc-300">Auth Sync</span></div>
        </div>

        {/* UPDATED: Google Form with Hidden Next Input */}
        <form action={signInWithGoogle}>
          <input type="hidden" name="next" value={nextRoute} />
          <Button variant="outline" type="submit" className="w-full font-bold uppercase tracking-widest gap-2 py-6">
            <img src="https://www.google.com/favicon.ico" alt="Google" className="h-4 w-4 opacity-70" />
            Continue with Google
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}