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
      <DialogContent className="max-h-[calc(100svh-2rem)] overflow-y-auto sm:max-w-[425px]">
        <DialogHeader className="items-center text-center">
          <div className="p-3 bg-zinc-100 rounded-full mb-2">
            <Coffee className="w-6 h-6" />
          </div>
          <DialogTitle className="text-2xl font-black italic uppercase tracking-tighter">Journal Access</DialogTitle>
          <DialogDescription className="uppercase tracking-widest text-[11px] font-bold text-zinc-500">
            Sign in with your credentials to continue
          </DialogDescription>
        </DialogHeader>

        {/* Existing AuthForm already handles the hidden 'next' field internally */}
        <AuthForm searchParams={searchParams} />

        <div className="relative">
          <div className="absolute inset-0 flex items-center"><span className="w-full border-t" /></div>
          <div className="relative flex justify-center text-[11px] uppercase font-black tracking-widest"><span className="bg-background px-4 text-muted-foreground">Auth Sync</span></div>
        </div>

        {/* UPDATED: Google Form with Hidden Next Input */}
        <form action={signInWithGoogle}>
          <input type="hidden" name="next" value={nextRoute} />
          <Button variant="outline" type="submit" className="w-full font-bold uppercase tracking-wide min-[350px]:tracking-widest gap-2 py-6">
            {/* Built in rather than loaded from google.com, so visitors aren't sent to Google before they choose to sign in */}
            <svg viewBox="0 0 48 48" aria-hidden="true" className="h-4 w-4">
              <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
              <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
              <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z" />
              <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
            </svg>
            Continue with Google
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}