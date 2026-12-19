import { NextRequest, NextResponse } from 'next/server';

/**
 * Per-request nonce-based Content-Security-Policy.
 * Removes `unsafe-inline` from script-src in production while still allowing
 * Next.js hydration/bootstrap scripts (Next reads the nonce from the request CSP header).
 */
export function middleware(request: NextRequest) {
  const isProd = process.env.NODE_ENV === 'production';
  const nonce = btoa(crypto.randomUUID());

  const cspHeader = [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${isProd ? '' : " 'unsafe-eval'"}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: https://images.unsplash.com https://cdn.detailing.kz",
    "font-src 'self' data:",
    "connect-src 'self'",
    "worker-src 'self'",
    "manifest-src 'self'",
    "frame-ancestors 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "object-src 'none'",
    ...(isProd ? ['upgrade-insecure-requests'] : []),
  ].join('; ');

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set('x-nonce', nonce);
  requestHeaders.set('Content-Security-Policy', cspHeader);

  const response = NextResponse.next({
    request: { headers: requestHeaders },
  });
  response.headers.set('Content-Security-Policy', cspHeader);
  return response;
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.svg|manifest.webmanifest|sw.js|registerSW.js|icons.svg|clients/).*)',
  ],
};
