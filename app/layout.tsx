// app/layout.tsx
import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import SupportModal from "@/components/SupportModal";
import { createClient } from "@/lib/supabase/server";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Terroir Coffee Journal",
  description: "Find your next favorite coffee",
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const supabase = await createClient();
  // getUser() is slower but fetches fresh DB data, preventing theme reverting
  const { data: { user } } = await supabase.auth.getUser();
  const theme = user?.user_metadata?.theme || 'default';

  return (
    <html lang="en" data-theme={theme}>
      <head><meta name="google-site-verification" content="5yyjp1_C1c4dx3pAS2k4JeubPTTpvG_wog3-xMuogeQ" /></head>
      <body className={`${geistSans.variable} ${geistMono.variable} antialiased transition-colors duration-300`}>
        {children}
        {user && <SupportModal />}
      </body>
    </html>
  );
}