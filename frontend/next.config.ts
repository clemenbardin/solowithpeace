import type { NextConfig } from 'next';

const isProduction = process.env.NODE_ENV === 'production';

// 'unsafe-inline' : requis par les scripts d'amorçage de Next.js tant que les pages restent statiques.
// Adresse publique du backend, à laquelle la messagerie se connecte directement (lib/socket.ts).
const socketUrl = new URL(process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000').origin;

const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline' ${isProduction ? '' : "'unsafe-eval' "}https://accounts.google.com/gsi/client`,
  "style-src 'self' 'unsafe-inline' https://accounts.google.com/gsi/style",
  "img-src 'self' data:",
  "font-src 'self'",
  `connect-src 'self' ${socketUrl} ${socketUrl.replace(/^http/, 'ws')} https://accounts.google.com/gsi/${isProduction ? '' : ' ws:'}`,
  'frame-src https://accounts.google.com/gsi/',
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "object-src 'none'",
].join('; ');

const nextConfig: NextConfig = {
  output: 'standalone',
  poweredByHeader: false,
  headers: async () => [{
    source: '/:path*',
    headers: [
      { key: 'Content-Security-Policy', value: csp },
      { key: 'X-Frame-Options', value: 'DENY' },
      { key: 'X-Content-Type-Options', value: 'nosniff' },
      // Les liens reçus par email contiennent un token dans l'URL : ne jamais le transmettre à un autre site.
      { key: 'Referrer-Policy', value: 'strict-origin' },
      ...(isProduction ? [{ key: 'Strict-Transport-Security', value: 'max-age=31536000; includeSubDomains' }] : []),
    ],
  }],
};

export default nextConfig;
