// next-pwa ships no TypeScript types; this covers what next.config.ts uses.
declare module 'next-pwa' {
  import type { NextConfig } from 'next'
  export default function withPWA(options: Record<string, unknown>): (config: NextConfig) => NextConfig
}
