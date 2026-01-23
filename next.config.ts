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
  serverExternalPackages: ['promptlayer'],
  
  /* Any other config options go here */
};

export default withPWA(nextConfig);