import type { NextConfig } from "next";

import nextPwa from 'next-pwa'

const withPWA = nextPwa({
  dest: 'public',
  register: true,
  skipWaiting: true,
  // disable: process.env.NODE_ENV === 'development' // Keeps PWA off while coding so it doesn't cache your bugs
  disable: false // Always enable PWA functionality
});

const nextConfig: NextConfig = {
  // Fixes the Turbopack build warning
  turbopack: {},  
  async headers() {
    // These pages must not be shown inside another site, or leak their address.
    return ['/oauth/consent', '/auth/welcome'].map(source => ({
      source,
      headers: [
        { key: 'X-Frame-Options', value: 'DENY' },
        { key: 'Content-Security-Policy', value: "frame-ancestors 'none'" },
        { key: 'Referrer-Policy', value: 'no-referrer' },
      ],
    }))
  },
};

export default withPWA(nextConfig);