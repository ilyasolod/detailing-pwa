import * as crypto from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';

const INTERNAL_API_ORIGIN =
  process.env.INTERNAL_API_ORIGIN || 'http://127.0.0.1:4000';

function getInternalProxySecret(): string {
  if (
    process.env.INTERNAL_PROXY_SECRET &&
    process.env.INTERNAL_PROXY_SECRET.length >= 24
  ) {
    return process.env.INTERNAL_PROXY_SECRET;
  }
  // Fail-closed in production: never fall back to a well-known default secret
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

function isIpLiteral(value: string): boolean {
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(value)) {
    return value.split('.').every((part) => Number(part) <= 255);
  }
  if (value.includes(':')) {
    return /^[0-9a-fA-F:.]+$/.test(value) && value.length <= 45;
  }
  return false;
}

function normalizeIp(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const candidate = raw
    .split(',')[0]
    ?.trim()
    .replace(/^::ffff:/, '')
    .slice(0, 64);
  if (!candidate) return null;
  return isIpLiteral(candidate) ? candidate : null;
}

function resolveClientIp(req: NextRequest): string {
  // Upstream proxy headers are only trusted when explicitly behind a trusted edge
  // (Cloudflare / Nginx) or on Vercel, which overwrites X-Forwarded-For itself.
  const trustProxy =
    process.env.TRUST_REVERSE_PROXY === 'true' ||
    process.env.VERCEL === '1';
  if (trustProxy) {
    const cfIp = normalizeIp(req.headers.get('cf-connecting-ip'));
    if (cfIp) return cfIp;
    const vercelIp = normalizeIp(req.headers.get('x-vercel-forwarded-for'));
    if (vercelIp) return vercelIp;
    const xff = normalizeIp(req.headers.get('x-forwarded-for'));
    if (xff) return xff;
    const realIp = normalizeIp(req.headers.get('x-real-ip'));
    if (realIp) return realIp;
  }
  const platformIp = normalizeIp((req as unknown as { ip?: string }).ip);
  if (platformIp) return platformIp;
  return '127.0.0.1';
}

async function proxyToNest(
  req: NextRequest,
  context: { params: Promise<{ path: string[] }> },
): Promise<NextResponse> {
  const { path } = await context.params;
  // Reject path traversal segments before proxying to the internal API
  if (
    path.length === 0 ||
    path.some((seg) => seg === '.' || seg === '..' || seg.includes('/') || seg.includes('\\'))
  ) {
    return NextResponse.json({ message: 'Некорректный путь запроса' }, { status: 400 });
  }
  const subPath = path.map((seg) => encodeURIComponent(seg)).join('/');
  const targetUrl = `${INTERNAL_API_ORIGIN}/api/${subPath}${req.nextUrl.search}`;

  const headers = new Headers();
  const forwardHeaders = [
    'content-type',
    'cookie',
    'authorization',
    'origin',
    'referer',
    'x-csrf-token',
    'x-requested-with',
    'user-agent',
  ];

  for (const h of forwardHeaders) {
    const val = req.headers.get(h);
    if (val) headers.set(h, val);
  }

  // Signed internal proxy headers — prevents external X-Forwarded-For spoofing
  try {
    headers.set('x-internal-proxy-secret', getInternalProxySecret());
  } catch {
    return NextResponse.json(
      { message: 'Сервис временно недоступен' },
      { status: 503 },
    );
  }
  headers.set('x-verified-client-ip', resolveClientIp(req));

  const method = req.method.toUpperCase();
  const hasBody = !['GET', 'HEAD'].includes(method);
  const bodyBuffer = hasBody ? await req.arrayBuffer() : undefined;

  const upstream = await fetch(targetUrl, {
    method,
    headers,
    body: bodyBuffer,
    redirect: 'manual',
    cache: 'no-store',
  });

  const resHeaders = new Headers();
  const contentType = upstream.headers.get('content-type');
  if (contentType) resHeaders.set('content-type', contentType);
  resHeaders.set('cache-control', 'no-store');

  const setCookies =
    typeof upstream.headers.getSetCookie === 'function'
      ? upstream.headers.getSetCookie()
      : [];
  for (const cookieStr of setCookies) {
    resHeaders.append('set-cookie', cookieStr);
  }

  const payload = await upstream.arrayBuffer();
  return new NextResponse(payload, {
    status: upstream.status,
    headers: resHeaders,
  });
}

export const GET = proxyToNest;
export const POST = proxyToNest;
export const PUT = proxyToNest;
export const PATCH = proxyToNest;
export const DELETE = proxyToNest;
