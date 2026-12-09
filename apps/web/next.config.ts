import type { NextConfig } from 'next';

const API_URL = process.env.API_URL || 'http://localhost:4000';

const nextConfig: NextConfig = {
  reactStrictMode: true,
  htmlLimitedBots: /.*/,
  agentRules: false,
  experimental: { agentUpgrade: false },
  poweredByHeader: false,
  // The admin panel has its own address (admin.localhost, or 127.0.0.1 in tests); let it load dev scripts too.
  allowedDevOrigins: ['admin.localhost', '*.localhost', '127.0.0.1', ...(process.env.ADMIN_HOST ? [process.env.ADMIN_HOST] : [])],
  transpilePackages: ['@benchhire/shared'],
  env: { NEXT_PUBLIC_BRAND_NAME: process.env.NEXT_PUBLIC_BRAND_NAME || process.env.BRAND_NAME || 'BenchHire' },
  // In development the browser talks to the API through the Next.js server, so cookies stay first-party.
  // In production Nginx routes /api and /socket.io to the API directly.
  async rewrites() {
    return [{ source: '/api/:path*', destination: `${API_URL}/api/:path*` }];
  },
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
        ],
      },
    ];
  },
};

export default nextConfig;
