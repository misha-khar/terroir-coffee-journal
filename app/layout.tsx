import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import SupportModal from "@/components/SupportModal"; 
import { createClient } from "@/lib/supabase/server"; 
import InstallPrompt from "@/components/InstallPrompt";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Terroir - The Coffee Journal",
  description: "Find your next favorite coffee",
  manifest: "manifest.json",
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  // Check for an active session
  const supabase = await createClient(); //
  const { data: { user } } = await supabase.auth.getUser(); //

  return (
    <html lang="en">
      <head>
        <meta name="google-site-verification" content="5yyjp1_C1c4dx3pAS2k4JeubPTTpvG_wog3-xMuogeQ" />
      </head>
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased`}
      >
        {children}
        {/* Only render the feedback modal if a user identity exists */}
        {user && <SupportModal />} 
        <InstallPrompt />
      </body>
    </html>
  );
}