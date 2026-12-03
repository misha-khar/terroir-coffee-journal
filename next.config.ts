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
  /* Any other config options go here */
};

export default withPWA(nextConfig);