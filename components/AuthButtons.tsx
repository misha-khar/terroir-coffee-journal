// components/AuthButtons.tsx
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/server";
import { signOut } from "@/app/actions";

interface AuthButtonsProps {
  variant?: "default" | "prominent";
}

export default async function AuthButtons({ variant = "default" }: AuthButtonsProps) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (user) {
    return (
      <div className="flex items-center gap-4">
        <Link href="/dashboard">
          <Button variant={variant === "prominent" ? "default" : "outline"}>
            Go to Dashboard
          </Button>
        </Link>
        <form action={signOut}>
          <Button variant="ghost" type="submit">
            Sign Out
          </Button>
        </form>
      </div>
    );
  }

  return (
    <Link href="/login" className={variant === "prominent" ? "w-full sm:w-auto" : ""}>
      <Button 
        variant="default" 
        className={variant === "prominent" ? "w-full sm:w-auto px-8 py-6 text-lg shadow-lg" : ""}
      >
        Sign In to Journal
      </Button>
    </Link>
  );
}