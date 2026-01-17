import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  async rewrites() {
    return [
      {
        // This makes yourdomain.com/auth-proxy/... 
        // point to your-project.supabase.co/auth/v1/...
        source: '/auth-proxy/:path*',
        destination: 'https://elcyorpkanwwynezfpdu.supabase.co/auth/v1/:path*',
      },
    ];
  },
};

export default nextConfig;