import type { NextConfig } from "next";

// We use require here because next-pwa doesn't always play nice with TS imports in the config
const withPWA = require('next-pwa')({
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
    return [
      {
        source: '/(.*)',
        headers: [
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
        ],
      },
    ];
  },
};

export default withPWA(nextConfig);