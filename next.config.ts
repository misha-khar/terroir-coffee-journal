import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  async rewrites() {
    return [
      {
        source: '/auth-proxy/:path*',
        destination: 'https://elcyorpkanwwynezfpdu.supabase.co/auth/v1/:path*',
      },
    ];
  },
};

export default nextConfig;