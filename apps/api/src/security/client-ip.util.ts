import * as crypto from 'node:crypto';
import type { Request } from 'express';

export const PROXY_SECRET_HEADER = 'x-internal-proxy-secret';
export const VERIFIED_CLIENT_IP_HEADER = 'x-verified-client-ip';

export function getInternalProxySecret(): string {
  if (process.env.INTERNAL_PROXY_SECRET && process.env.INTERNAL_PROXY_SECRET.length >= 24) {
    return process.env.INTERNAL_PROXY_SECRET;
  }
  if (process.env.NODE_ENV === 'production') {
    throw new Error(
      'CRITICAL: INTERNAL_PROXY_SECRET (>= 24 chars) must be set in production!',
    );
  }
  return crypto
    .createHash('sha256')
    .update('detailing-pwa-internal-proxy-hmac-v2')
    .digest('hex');
}

function safeEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

/**
 * Extracts the real client IP safely:
 * - Only trusts `x-verified-client-ip` when accompanied by the valid HMAC secret
 *   from our trusted Next.js internal proxy.
 * - Completely ignores spoofed `X-Forwarded-For` headers sent directly by external clients.
 * - In production the internal proxy secret MUST be provided explicitly (fail-closed).
 */
export function extractVerifiedClientIp(req: Request): string {
  const providedSecret = req.headers[PROXY_SECRET_HEADER];
  const forwardedIp = req.headers[VERIFIED_CLIENT_IP_HEADER];

  if (
    typeof providedSecret === 'string' &&
    typeof forwardedIp === 'string' &&
    forwardedIp.trim().length > 0 &&
    safeEqual(providedSecret, getInternalProxySecret())
  ) {
    return forwardedIp.trim().slice(0, 64);
  }

  const rawIp = req.socket?.remoteAddress || req.ip || '127.0.0.1';
  return rawIp.replace(/^::ffff:/, '').slice(0, 64);
}
