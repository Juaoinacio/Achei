import type { NextConfig } from "next";

const isDev = process.env.NODE_ENV !== 'production';

function getApiOrigin(): string {
  const apiUrl = process.env.NEXT_PUBLIC_API_URL || (isDev ? 'http://localhost:3333/api' : '');
  if (!apiUrl) return '';
  try {
    return new URL(apiUrl).origin;
  } catch {
    return '';
  }
}

const apiOrigin = getApiOrigin();
const connectSources = Array.from(
  new Set(
    [
      "'self'",
      apiOrigin,
      ...(isDev ? ['http://localhost:3333', 'ws:', 'wss:'] : []),
    ].filter(Boolean)
  )
).join(' ');

const cspHeader = `
  default-src 'self';
  script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ''};
  style-src 'self' 'unsafe-inline' https://fonts.googleapis.com;
  font-src 'self' https://fonts.gstatic.com data:;
  img-src 'self' blob: data: https://res.cloudinary.com https://images.unsplash.com;
  connect-src ${connectSources};
  frame-ancestors 'none';
  object-src 'none';
  base-uri 'self';
  form-action 'self';
`.replace(/\s{2,}/g, ' ').trim();

const nextConfig: NextConfig = {
  output: 'standalone',
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: [
          {
            key: 'X-Frame-Options',
            value: 'DENY',
          },
          {
            key: 'X-Content-Type-Options',
            value: 'nosniff',
          },
          {
            key: 'Referrer-Policy',
            value: 'strict-origin-when-cross-origin',
          },
          {
            key: 'Permissions-Policy',
            value: 'camera=(), microphone=(), geolocation=()',
          },
          {
            key: 'Content-Security-Policy',
            value: cspHeader,
          },
        ],
      },
    ];
  },
};

export default nextConfig;
