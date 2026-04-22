// app/layout.tsx
import type { Metadata, Viewport } from "next"; 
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
  manifest: "/manifest.json", // Explicit manifest link
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "Terroir",
  },
};

// Viewport is handled separately in Next.js 15
export const viewport: Viewport = {
  themeColor: "#18181b",
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const supabase = await createClient();
  const [{ data: { user } }, { data: profile }] = await Promise.all([
    supabase.auth.getUser(),
    supabase.from('profiles').select('theme').single(),
  ]);
  const theme = profile?.theme || 'default';

  return (
    <html lang="en" data-theme={theme}>
      <head>
        <meta name="google-site-verification" content="5yyjp1_C1c4dx3pAS2k4JeubPTTpvG_wog3-xMuogeQ" />
        <link rel="manifest" href="/manifest.json" />
        <link rel="apple-touch-icon" href="/icon.png" />
      </head>
      <body className={`${geistSans.variable} ${geistMono.variable} antialiased transition-colors duration-300 bg-background text-foreground`}>
        {children}
        {user && <SupportModal />}
        <InstallPrompt /> 
      </body>
    </html>
  );
}