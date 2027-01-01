// app/layout.tsx
import type { Metadata, Viewport } from "next"; 
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import SupportModal from "@/components/SupportModal";
import { createClient } from "@/lib/supabase/server";
import InstallPrompt from "@/components/InstallPrompt";
import { ARCHIVE_THEMES } from "@/lib/themes";
import { LAUNCH_IMAGES } from "@/lib/launch-images";

const VALID_THEME_IDS = new Set(ARCHIVE_THEMES.map(t => t.id));
const BAR_COLOR = new Map(ARCHIVE_THEMES.map(t => [t.id, t.barColor]));

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const SITE_URL = "https://the-coffee-journal.com";
const SITE_TITLE = "Terroir — The Coffee Journal";
const SITE_DESCRIPTION =
  "A personal journal for specialty coffee. Log every cup, learn your palate, and find your next favorite.";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: SITE_TITLE, template: "%s · Terroir" },
  description: SITE_DESCRIPTION,
  applicationName: "Terroir",
  manifest: "/manifest.json",
  icons: { icon: "/icon.png" },
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "Terroir",
    startupImage: LAUNCH_IMAGES,
  },
  // The preview image comes from app/opengraph-image.tsx (and twitter-image.tsx).
  openGraph: {
    type: "website",
    siteName: "Terroir",
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
    url: "/",
    locale: "en_US",
  },
  twitter: {
    card: "summary_large_image",
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
  },
};

// Pinch-zoom stays available (WCAG 1.4.4). Form fields are at least 16px on
// touch screens (globals.css), so iOS doesn't auto-zoom when one is focused.
// theme-color is set per theme in <head> below.
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  // Fill the whole iPhone screen; globals.css keeps content off the home bar.
  viewportFit: "cover",
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  // The settings page saves the theme to profiles.theme, so read it from there.
  // Unknown or missing values fall back to the default theme.
  const savedTheme = user
    ? (await supabase.from('profiles').select('theme').eq('id', user.id).maybeSingle()).data?.theme
    : null;
  const theme = savedTheme && VALID_THEME_IDS.has(savedTheme) ? savedTheme : 'default';

  return (
    <html lang="en" data-theme={theme}>
      <head>
        <meta name="google-site-verification" content="5yyjp1_C1c4dx3pAS2k4JeubPTTpvG_wog3-xMuogeQ" />
        <link rel="apple-touch-icon" href="/icon.png" />
        <meta name="theme-color" content={BAR_COLOR.get(theme) ?? "#ffffff"} />
      </head>
      <body className={`${geistSans.variable} ${geistMono.variable} antialiased transition-colors duration-300 bg-background text-foreground`}>
        {children}
        {user && <SupportModal />}
        <InstallPrompt /> 
      </body>
    </html>
  );
}