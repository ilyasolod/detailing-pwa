// Cloudflare Pages Function: Hardened Multi-Tenant Detailing PWA API (D1 SQL)
// Mirrors apps/api (NestJS + PostgreSQL) security model:
// - PBKDF2-SHA256 password hashing (100k iterations, random salt)
// - HMAC-SHA256 JWT in HttpOnly; SameSite=Strict; Secure cookie + token_version revocation
// - Double-submit CSRF token + Origin/Referer + X-Requested-With check
// - Per-(email, client_ip) brute-force lockout (5 attempts / 15 min)
// - Strict multi-tenant isolation on every admin & booking query
// - Server-side price calculation, multi-bay capacity, 30-min pending TTL, per-phone/IP caps
// - Strict anti-SSRF HTTPS allowlist for portfolio photo URLs

interface Env {
  DB: any;
  JWT_SECRET: string;
  ALLOWED_ORIGINS?: string;
  ALLOWED_IMAGE_HOSTS?: string;
}

interface JwtPayload {
  sub: string;
  email: string;
  companyId: string;
  companySlug: string;
  role: 'owner' | 'admin';
  ver: number;
  iss: string;
  aud: string;
  exp: number;
}

const AUTH_COOKIE = 'detailing_access_token';
const CSRF_COOKIE = 'detailing_csrf_token';
const CSRF_HEADER = 'x-csrf-token';
const XRW_HEADER = 'x-requested-with';
const JWT_ISSUER = 'detailing-pwa-api';
const JWT_AUDIENCE = 'detailing-pwa-admin';
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const HEX_RE = /^#[0-9A-Fa-f]{6}$/;
const TIME_RE = /^[0-2][0-9]:[0-5][0-9]$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

const BODY_MUL: Record<string, number> = {
  sedan: 1.0,
  compact_suv: 1.15,
  large_suv: 1.3,
  xxl_minivan: 1.5,
};
const SEG_MUL: Record<string, number> = { standard: 1.0, premium: 1.2 };

const encoder = new TextEncoder();

function b64urlEncode(bytes: Uint8Array): string {
  let s = '';
  for (let i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]!);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function b64urlDecode(str: string): Uint8Array {
  const padded = str.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(str.length / 4) * 4, '=');
  const bin = atob(padded);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

function hexEncode(bytes: Uint8Array): string {
  return Array.from(bytes).map((b) => b.toString(16).padStart(2, '0')).join('');
}

function hexDecode(hex: string): Uint8Array {
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i++) out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  return out;
}

function timingSafeEqualStr(a: string, b: string): boolean {
  const ab = encoder.encode(a);
  const bb = encoder.encode(b);
  if (ab.length !== bb.length || ab.length === 0) return false;
  let diff = 0;
  for (let i = 0; i < ab.length; i++) diff |= ab[i]! ^ bb[i]!;
  return diff === 0;
}

async function hashPassword(password: string): Promise<string> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iterations = 100000;
  const key = await crypto.subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', salt, iterations, hash: 'SHA-256' }, key, 256);
  return `pbkdf2$${iterations}$${hexEncode(salt)}$${hexEncode(new Uint8Array(bits))}`;
}

async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const parts = (stored || '').split('$');
  if (parts.length !== 4 || parts[0] !== 'pbkdf2') return false;
  const iterations = Number(parts[1]);
  if (!Number.isFinite(iterations) || iterations < 10000 || iterations > 500000) return false;
  const salt = hexDecode(parts[2]!);
  const expectedHex = parts[3]!;
  const key = await crypto.subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', salt, iterations, hash: 'SHA-256' }, key, 256);
  return timingSafeEqualStr(hexEncode(new Uint8Array(bits)), expectedHex);
}

async function hmacSign(secret: string, data: string): Promise<string> {
  const key = await crypto.subtle.importKey('raw', encoder.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign('HMAC', key, encoder.encode(data));
  return b64urlEncode(new Uint8Array(sig));
}

async function signJwt(secret: string, payload: Omit<JwtPayload, 'iss' | 'aud' | 'exp'>): Promise<string> {
  const header = b64urlEncode(encoder.encode(JSON.stringify({ alg: 'HS256', typ: 'JWT' })));
  const body: JwtPayload = {
    ...payload,
    iss: JWT_ISSUER,
    aud: JWT_AUDIENCE,
    exp: Math.floor(Date.now() / 1000) + 12 * 3600,
  };
  const bodyEnc = b64urlEncode(encoder.encode(JSON.stringify(body)));
  const sig = await hmacSign(secret, `${header}.${bodyEnc}`);
  return `${header}.${bodyEnc}.${sig}`;
}

async function verifyJwt(secret: string, token: string): Promise<JwtPayload | null> {
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const expectedSig = await hmacSign(secret, `${parts[0]}.${parts[1]}`);
  if (!timingSafeEqualStr(expectedSig, parts[2]!)) return null;
  try {
    const payload = JSON.parse(new TextDecoder().decode(b64urlDecode(parts[1]!))) as JwtPayload;
    if (payload.iss !== JWT_ISSUER || payload.aud !== JWT_AUDIENCE) return null;
    if (typeof payload.exp !== 'number' || payload.exp < Math.floor(Date.now() / 1000)) return null;
    if (typeof payload.ver !== 'number') return null;
    return payload;
  } catch {
    return null;
  }
}

function parseCookies(header: string | null): Record<string, string> {
  const out: Record<string, string> = {};
  if (!header) return out;
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx > 0) {
      const k = part.slice(0, idx).trim();
      const v = part.slice(idx + 1).trim();
      try {
        out[k] = decodeURIComponent(v);
      } catch {
        out[k] = v;
      }
    }
  }
  return out;
}

function randomHex(bytes = 24): string {
  return hexEncode(crypto.getRandomValues(new Uint8Array(bytes)));
}

function jsonResponse(data: unknown, status = 200, extraHeaders?: Headers): Response {
  const headers = new Headers(extraHeaders);
  headers.set('content-type', 'application/json; charset=utf-8');
  headers.set('cache-control', 'no-store');
  headers.set('x-content-type-options', 'nosniff');
  return new Response(JSON.stringify(data), { status, headers });
}

function normalizeSlug(raw: string): string {
  let decoded = '';
  try {
    decoded = decodeURIComponent(raw || '');
  } catch {
    return '';
  }
  const s = decoded.trim().toLowerCase();
  if (s === 'штаб' || s === 'shtab-detailing') return 'shtab';
  if (s === 'boston' || s === 'boston detailing') return 'boston-detailing';
  if (s === '303' || s === '303 detailing') return '303-detailing';
  return s.replace(/[\s_]+/g, '-').replace(/[^a-z0-9-]/g, '').replace(/-+/g, '-').replace(/^-|-$/g, '');
}

function sanitizeText(raw: unknown, maxLen: number): string {
  return String(raw ?? '').replace(/[\u0000-\u001F\u007F]/g, '').trim().slice(0, maxLen);
}

function parseJsonSafe<T>(val: unknown, fallback: T): T {
  if (val && typeof val === 'object') return val as T;
  if (typeof val !== 'string') return fallback;
  try {
    return JSON.parse(val) as T;
  } catch {
    return fallback;
  }
}

function isValidCalendarDate(dateStr: string): boolean {
  if (!DATE_RE.test(dateStr)) return false;
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y!, m! - 1, d!));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m! - 1 && dt.getUTCDate() === d;
}

function formatCompany(row: any) {
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    description: row.description,
    address: row.address,
    whatsapp_number: row.whatsapp_number,
    gis_url: row.gis_url,
    map_url: row.map_url,
    logo_url: row.logo_url,
    logo_style: row.logo_style,
    boxes_count: Number(row.boxes_count || 2),
    slot_step_minutes: Number(row.slot_step_minutes || 60),
    max_days_ahead: Number(row.max_days_ahead || 14),
    facts: parseJsonSafe(row.facts, []),
    pricing_multipliers: parseJsonSafe(row.pricing_multipliers, {
      body: BODY_MUL,
      segment: SEG_MUL,
    }),
    design_settings: {
      primary_color: row.primary_color,
      accent_color: row.accent_color,
      hero_image: row.hero_image,
      logo_style: row.logo_style,
    },
    active: Boolean(row.active),
  };
}

function formatService(row: any) {
  return {
    id: row.id,
    company_id: row.company_id,
    name: row.name,
    description: row.description,
    price_from: Number(row.price_from),
    duration_minutes: Number(row.duration_minutes),
    is_fixed: Boolean(row.is_fixed),
    sort_order: Number(row.sort_order),
    active: Boolean(row.active),
  };
}

function formatBooking(row: any) {
  return {
    id: row.id,
    company_id: row.company_id,
    public_code: row.public_code,
    client_name: row.client_name,
    client_phone: row.client_phone,
    car_make: row.car_make,
    car_model: row.car_model,
    body_class: row.body_class,
    segment_class: row.segment_class,
    services_snapshot: parseJsonSafe(row.services_snapshot, []),
    total_price_from: Number(row.total_price_from),
    total_duration_minutes: Number(row.total_duration_minutes),
    starts_at: row.starts_at,
    ends_at: row.ends_at,
    status: row.status,
    source: row.source,
    comment: row.comment,
    created_at: row.created_at,
  };
}

function formatSchedule(row: any) {
  return {
    id: row.id,
    company_id: row.company_id,
    weekday: Number(row.weekday),
    is_working: Boolean(row.is_working),
    opening_time: row.opening_time,
    closing_time: row.closing_time,
  };
}

function isSafeImageUrl(url: string, allowedHostsRaw?: string): boolean {
  const trimmed = (url || '').trim();
  if (!trimmed || trimmed.length > 500) return false;
  if (trimmed.startsWith('/clients/')) {
    return /^\/clients\/[a-z0-9-]+\/(?:logo|photos\/[a-z0-9-]+)\.(?:webp|png|jpg|jpeg)$/i.test(trimmed);
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' || parsed.username || parsed.password) return false;
    const h = parsed.hostname.toLowerCase();
    if (/^\d{1,3}(\.\d{1,3}){3}$/.test(h) || h.includes(':')) return false;
    const allowed = new Set(
      (allowedHostsRaw || 'images.unsplash.com,cdn.detailing.kz')
        .split(',')
        .map((s) => s.trim().toLowerCase())
        .filter(Boolean),
    );
    if (!allowed.has(h)) return false;
    return /\.(?:webp|png|jpg|jpeg|avif)$/i.test(parsed.pathname);
  } catch {
    return false;
  }
}

function computeServicePrice(base: number, bMul: number, sMul: number, isFixed: boolean): number {
  if (isFixed) return base;
  const combined = bMul * sMul;
  if (combined === 1.0) return base;
  return Math.round((base * combined) / 1000) * 1000;
}

function appendAuthCookies(headers: Headers, jwtToken: string, isSecure: boolean): string {
  const csrf = randomHex(24);
  const sec = isSecure ? '; Secure' : '';
  headers.append('set-cookie', `${AUTH_COOKIE}=${jwtToken}; HttpOnly; SameSite=Strict; Path=/; Max-Age=43200${sec}`);
  headers.append('set-cookie', `${CSRF_COOKIE}=${csrf}; SameSite=Strict; Path=/; Max-Age=43200${sec}`);
  return csrf;
}

function clearAuthCookies(headers: Headers, isSecure: boolean) {
  const sec = isSecure ? '; Secure' : '';
  headers.append('set-cookie', `${AUTH_COOKIE}=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0${sec}`);
  headers.append('set-cookie', `${CSRF_COOKIE}=; SameSite=Strict; Path=/; Max-Age=0${sec}`);
}

function getClientIp(req: Request): string {
  return (req.headers.get('cf-connecting-ip') || '127.0.0.1').trim().slice(0, 64);
}

function verifyCsrf(req: Request, url: URL, cookies: Record<string, string>, path: string, env: Env): string | null {
  if (SAFE_METHODS.has(req.method.toUpperCase())) return null;

  const allowedOrigins = new Set<string>([url.origin.toLowerCase()]);
  if (env.ALLOWED_ORIGINS) {
    for (const o of env.ALLOWED_ORIGINS.split(',')) {
      const clean = o.trim().toLowerCase();
      if (clean) allowedOrigins.add(clean);
    }
  }

  const origin = req.headers.get('origin');
  const referer = req.headers.get('referer');
  if (origin) {
    if (!allowedOrigins.has(origin.trim().toLowerCase())) {
      return 'CSRF защита: недопустимый Origin запроса';
    }
  } else if (referer) {
    try {
      if (!allowedOrigins.has(new URL(referer).origin.toLowerCase())) {
        return 'CSRF защита: недопустимый Referer запроса';
      }
    } catch {
      return 'CSRF защита: некорректный Referer';
    }
  }

  if (req.headers.get(XRW_HEADER) !== 'DetailingPWA') {
    return 'CSRF защита: отсутствует заголовок X-Requested-With';
  }

  if (cookies[AUTH_COOKIE] && path !== '/api/auth/login') {
    const cCookie = cookies[CSRF_COOKIE] || '';
    const cHeader = req.headers.get(CSRF_HEADER) || '';
    if (!cCookie || !timingSafeEqualStr(cCookie, cHeader)) {
      return 'CSRF защита: недействительный X-CSRF-Token';
    }
  }

  return null;
}

async function expireStalePending(db: any, companyId?: string) {
  const cutoff = new Date(Date.now() - 30 * 60_000).toISOString();
  if (companyId) {
    await db
      .prepare(
        `UPDATE bookings SET status = 'cancelled', updated_at = ?
         WHERE company_id = ? AND status = 'pending' AND created_at <= ?`,
      )
      .bind(new Date().toISOString(), companyId, cutoff)
      .run();
  } else {
    await db
      .prepare(
        `UPDATE bookings SET status = 'cancelled', updated_at = ?
         WHERE status = 'pending' AND created_at <= ?`,
      )
      .bind(new Date().toISOString(), cutoff)
      .run();
  }
}

async function requireAuth(req: Request, env: Env, cookies: Record<string, string>): Promise<JwtPayload | null> {
  const token = cookies[AUTH_COOKIE];
  if (!token) return null;
  const payload = await verifyJwt(env.JWT_SECRET, token);
  if (!payload) return null;

  const user = await env.DB
    .prepare(`SELECT is_active, token_version FROM users WHERE id = ?`)
    .bind(payload.sub)
    .first();
  if (!user || !user.is_active || Number(user.token_version) !== payload.ver) return null;
  return payload;
}

async function verifyMembership(env: Env, userId: string, slug: string) {
  return env.DB
    .prepare(
      `SELECT c.id AS company_id, c.slug AS company_slug, c.name AS company_name,
              cm.role AS role, u.email AS email, u.full_name AS full_name
       FROM company_memberships cm
       JOIN companies c ON c.id = cm.company_id
       JOIN users u ON u.id = cm.user_id
       WHERE cm.user_id = ? AND c.slug = ? AND c.active = 1 AND u.is_active = 1`,
    )
    .bind(userId, slug.toLowerCase())
    .first();
}

export async function onRequest(context: { request: Request; env: Env }): Promise<Response> {
  const { request: req, env } = context;
  const url = new URL(req.url);
  const path = url.pathname.replace(/\/+$/, '') || '/';
  const method = req.method.toUpperCase();
  const isSecure = url.protocol === 'https:';
  const cookies = parseCookies(req.headers.get('cookie'));
  const clientIp = getClientIp(req);

  if (!env.JWT_SECRET || env.JWT_SECRET.length < 24) {
    return jsonResponse({ message: 'Сервис временно недоступен' }, 503);
  }

  if (method === 'OPTIONS') {
    return new Response(null, { status: 204 });
  }

  const csrfErr = verifyCsrf(req, url, cookies, path, env);
  if (csrfErr) {
    return jsonResponse({ message: csrfErr }, 403);
  }

  try {
    // ── HEALTH ──
    if (method === 'GET' && path === '/api/health') {
      const row = await env.DB.prepare(`SELECT COUNT(*) AS cnt FROM companies WHERE active = 1`).first();
      return jsonResponse({
        status: 'ok',
        activeStudios: Number(row?.cnt || 0),
        timestamp: new Date().toISOString(),
      });
    }

    // ── PUBLIC STUDIOS ──
    if (method === 'GET' && path === '/api/studios') {
      const res = await env.DB.prepare(
        `SELECT id, slug, name, description, address, whatsapp_number,
                logo_url, logo_style, hero_image, primary_color, accent_color,
                boxes_count, facts
         FROM companies WHERE active = 1 ORDER BY name ASC`,
      ).all();
      return jsonResponse((res.results || []).map((r: any) => ({ ...r, facts: parseJsonSafe(r.facts, []) })));
    }

    const studioMatch = path.match(/^\/api\/studios\/([^/]+)$/);
    if (method === 'GET' && studioMatch) {
      const slug = normalizeSlug(studioMatch[1]!);
      if (!slug) return jsonResponse({ message: 'Студия не найдена' }, 404);
      const company = await env.DB.prepare(`SELECT * FROM companies WHERE slug = ? AND active = 1`).bind(slug).first();
      if (!company) return jsonResponse({ message: 'Студия не найдена' }, 404);
      const [srvs, photos, sched] = await Promise.all([
        env.DB.prepare(`SELECT * FROM services WHERE company_id = ? AND active = 1 ORDER BY sort_order ASC, created_at ASC`).bind(company.id).all(),
        env.DB.prepare(`SELECT * FROM gallery_photos WHERE company_id = ? ORDER BY sort_order ASC, created_at ASC`).bind(company.id).all(),
        env.DB.prepare(`SELECT * FROM weekly_schedules WHERE company_id = ? ORDER BY weekday ASC`).bind(company.id).all(),
      ]);
      return jsonResponse({
        canonicalSlug: company.slug,
        company: formatCompany(company),
        services: (srvs.results || []).map(formatService),
        gallery_photos: photos.results || [],
        weekly_schedule: (sched.results || []).map(formatSchedule),
      });
    }

    // ── PUBLIC SLOTS ──
    const slotsMatch = path.match(/^\/api\/studios\/([^/]+)\/slots$/);
    if (method === 'GET' && slotsMatch) {
      const slug = normalizeSlug(slotsMatch[1]!);
      const dateStr = url.searchParams.get('date') || '';
      if (!isValidCalendarDate(dateStr)) {
        return jsonResponse({ message: 'Некорректная дата' }, 400);
      }
      const company = await env.DB.prepare(`SELECT * FROM companies WHERE slug = ? AND active = 1`).bind(slug).first();
      if (!company) return jsonResponse({ message: 'Студия не найдена' }, 404);

      const rawIds = (url.searchParams.get('serviceIds') || '').split(',').map((s) => s.trim()).filter((id) => UUID_RE.test(id));
      let durationMinutes = 60;
      if (rawIds.length > 0) {
        const placeholders = rawIds.map(() => '?').join(',');
        const durRow = await env.DB.prepare(
          `SELECT COALESCE(SUM(duration_minutes), 60) AS total_dur FROM services WHERE company_id = ? AND active = 1 AND id IN (${placeholders})`,
        ).bind(company.id, ...rawIds).first();
        durationMinutes = Math.max(15, Number(durRow?.total_dur || 60));
      }

      const dayStart = new Date(`${dateStr}T00:00:00+05:00`);
      const dayEnd = new Date(`${dateStr}T23:59:59+05:00`);
      const almatyWeekday = new Date(new Date(`${dateStr}T12:00:00+05:00`).getTime() + 5 * 3600_000).getUTCDay();
      const sched = await env.DB.prepare(`SELECT * FROM weekly_schedules WHERE company_id = ? AND weekday = ?`).bind(company.id, almatyWeekday).first();
      if (!sched || !sched.is_working) {
        return jsonResponse({ slots: [], durationMinutes, boxesCount: Number(company.boxes_count), message: 'Выходной день' });
      }

      const cutoff = new Date(Date.now() - 30 * 60_000).toISOString();
      const [blocksRes, bookingsRes] = await Promise.all([
        env.DB.prepare(`SELECT starts_at, ends_at FROM blocked_intervals WHERE company_id = ? AND ends_at > ? AND starts_at < ?`).bind(company.id, dayStart.toISOString(), dayEnd.toISOString()).all(),
        env.DB.prepare(
          `SELECT starts_at, ends_at FROM bookings
           WHERE company_id = ? AND (status = 'confirmed' OR (status = 'pending' AND created_at > ?))
             AND ends_at > ? AND starts_at < ?`,
        ).bind(company.id, cutoff, dayStart.toISOString(), dayEnd.toISOString()).all(),
      ]);

      const openTime = new Date(`${dateStr}T${sched.opening_time}:00+05:00`).getTime();
      const closeTime = new Date(`${dateStr}T${sched.closing_time}:00+05:00`).getTime();
      const stepMs = Number(company.slot_step_minutes || 60) * 60_000;
      const durMs = durationMinutes * 60_000;
      const nowBuf = Date.now() + 15 * 60_000;
      const blocks = blocksRes.results || [];
      const bks = bookingsRes.results || [];
      const slots: any[] = [];

      for (let t = openTime; t + durMs <= closeTime; t += stepMs) {
        if (t < nowBuf) continue;
        const slotEnd = t + durMs;
        if (blocks.some((b: any) => new Date(b.starts_at).getTime() < slotEnd && new Date(b.ends_at).getTime() > t)) continue;
        const used = bks.filter((b: any) => new Date(b.starts_at).getTime() < slotEnd && new Date(b.ends_at).getTime() > t).length;
        const freeBoxes = Number(company.boxes_count) - used;
        if (freeBoxes > 0) {
          const al = new Date(t + 5 * 3600_000);
          slots.push({
            starts_at: new Date(t).toISOString(),
            ends_at: new Date(slotEnd).toISOString(),
            formatted_time: `${String(al.getUTCHours()).padStart(2, '0')}:${String(al.getUTCMinutes()).padStart(2, '0')}`,
            free_boxes: freeBoxes,
          });
        }
      }
      return jsonResponse({
        slots,
        durationMinutes,
        boxesCount: Number(company.boxes_count),
        message: slots.length === 0 ? 'Все боксы заняты на выбранную дату' : null,
      });
    }

    // ── CREATE PUBLIC BOOKING ──
    const bookMatch = path.match(/^\/api\/studios\/([^/]+)\/bookings$/);
    if (method === 'POST' && bookMatch) {
      const slug = normalizeSlug(bookMatch[1]!);
      const body = (await req.json().catch(() => null)) as any;
      if (!body || typeof body !== 'object') return jsonResponse({ message: 'Некорректные данные' }, 400);
      if (body.website && String(body.website).trim().length > 0) {
        return jsonResponse({ message: 'Запрос отклонён защитой от спама' }, 400);
      }

      const clientName = sanitizeText(body.clientName, 100);
      const clientPhone = sanitizeText(body.clientPhone, 28);
      const digitsPhone = clientPhone.replace(/\D/g, '');
      if (!clientName) return jsonResponse({ message: 'Укажите ваше имя' }, 400);
      if (digitsPhone.length < 10 || digitsPhone.length > 15) return jsonResponse({ message: 'Укажите корректный номер WhatsApp' }, 400);

      const startsDate = new Date(String(body.startsAt || ''));
      if (Number.isNaN(startsDate.getTime()) || startsDate.getTime() < Date.now() - 5 * 60_000) {
        return jsonResponse({ message: 'Некорректная дата и время записи' }, 400);
      }

      const serviceIds: string[] = Array.from(new Set(Array.isArray(body.serviceIds) ? body.serviceIds : []))
        .filter((id): id is string => typeof id === 'string' && UUID_RE.test(id));
      if (serviceIds.length === 0 || serviceIds.length > 15) {
        return jsonResponse({ message: 'Выберите хотя бы одну услугу' }, 400);
      }

      const company = await env.DB.prepare(`SELECT * FROM companies WHERE slug = ? AND active = 1`).bind(slug).first();
      if (!company) return jsonResponse({ message: 'Студия не найдена' }, 404);

      if (startsDate.getTime() > Date.now() + Number(company.max_days_ahead || 30) * 86400_000) {
        return jsonResponse({ message: `Запись открыта максимум на ${company.max_days_ahead} дн. вперёд` }, 400);
      }

      await expireStalePending(env.DB, company.id);

      const idemKey = body.idempotencyKey ? sanitizeText(body.idempotencyKey, 80) : null;
      if (idemKey) {
        const existing = await env.DB.prepare(`SELECT * FROM bookings WHERE company_id = ? AND idempotency_key = ?`).bind(company.id, idemKey).first();
        if (existing) {
          if (String(existing.client_phone).replace(/\D/g, '') !== digitsPhone) {
            return jsonResponse({ message: 'Конфликт ключа заявки' }, 409);
          }
          return jsonResponse(formatBooking(existing), 201);
        }
      }

      const cutoff = new Date(Date.now() - 30 * 60_000).toISOString();
      const recentPending = await env.DB.prepare(
        `SELECT client_phone, client_ip FROM bookings WHERE company_id = ? AND status = 'pending' AND created_at > ?`,
      ).bind(company.id, cutoff).all();
      const phoneCount = (recentPending.results || []).filter((r: any) => String(r.client_phone).replace(/\D/g, '') === digitsPhone).length;
      if (phoneCount >= 2) {
        return jsonResponse({ message: 'У вас уже есть 2 ожидающие подтверждения заявки.' }, 429);
      }
      const ipCount = (recentPending.results || []).filter((r: any) => r.client_ip === clientIp).length;
      if (ipCount >= 3) {
        return jsonResponse({ message: 'Превышен лимит активных заявок с одного устройства.' }, 429);
      }

      const placeholders = serviceIds.map(() => '?').join(',');
      const srvRes = await env.DB.prepare(
        `SELECT * FROM services WHERE company_id = ? AND active = 1 AND id IN (${placeholders}) ORDER BY sort_order ASC`,
      ).bind(company.id, ...serviceIds).all();
      if ((srvRes.results || []).length !== serviceIds.length) {
        return jsonResponse({ message: 'Одна или несколько услуг недоступны' }, 400);
      }

      const bodyClass = body.bodyClass in BODY_MUL ? body.bodyClass : 'sedan';
      const segmentClass = body.segmentClass in SEG_MUL ? body.segmentClass : 'standard';
      const mult = parseJsonSafe<any>(company.pricing_multipliers, { body: BODY_MUL, segment: SEG_MUL });
      const bMul = Number(mult?.body?.[bodyClass]) || BODY_MUL[bodyClass]!;
      const sMul = Number(mult?.segment?.[segmentClass]) || SEG_MUL[segmentClass]!;

      const snapshot = (srvRes.results || []).map((s: any) => ({
        id: s.id,
        name: s.name,
        price_from: computeServicePrice(Number(s.price_from), bMul, sMul, Boolean(s.is_fixed)),
        duration_minutes: Number(s.duration_minutes),
      }));
      const totalPrice = snapshot.reduce((a: number, s: any) => a + s.price_from, 0);
      const totalDur = Math.min(1440, snapshot.reduce((a: number, s: any) => a + s.duration_minutes, 0));
      const endsDate = new Date(startsDate.getTime() + totalDur * 60_000);

      const blk = await env.DB.prepare(
        `SELECT COUNT(*) AS cnt FROM blocked_intervals WHERE company_id = ? AND starts_at < ? AND ends_at > ?`,
      ).bind(company.id, endsDate.toISOString(), startsDate.toISOString()).first();
      if (Number(blk?.cnt || 0) > 0) {
        return jsonResponse({ message: 'Выбранное время закрыто студией. Выберите другое окно.' }, 409);
      }

      const ovl = await env.DB.prepare(
        `SELECT COUNT(*) AS cnt FROM bookings
         WHERE company_id = ? AND (status = 'confirmed' OR (status = 'pending' AND created_at > ?))
           AND starts_at < ? AND ends_at > ?`,
      ).bind(company.id, cutoff, endsDate.toISOString(), startsDate.toISOString()).first();
      if (Number(ovl?.cnt || 0) >= Number(company.boxes_count)) {
        return jsonResponse({ message: 'Все боксы студии на это время уже заняты.' }, 409);
      }

      const rnd = new Uint16Array(1);
      crypto.getRandomValues(rnd);
      const code = `${String(company.slug).replace(/[^a-z0-9]/g, '').slice(0, 2).toUpperCase()}-${1000 + (rnd[0]! % 9000)}`;
      const id = crypto.randomUUID();
      const nowIso = new Date().toISOString();

      await env.DB.prepare(
        `INSERT INTO bookings (
          id, company_id, public_code, client_name, client_phone,
          car_make, car_model, body_class, segment_class,
          services_snapshot, total_price_from, total_duration_minutes,
          starts_at, ends_at, status, source, comment, idempotency_key, client_ip, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', 'online', ?, ?, ?, ?, ?)`,
      ).bind(
        id, company.id, code, clientName, clientPhone,
        sanitizeText(body.carMake || 'Авто', 60) || 'Авто',
        sanitizeText(body.carModel || '', 60),
        bodyClass, segmentClass, JSON.stringify(snapshot),
        totalPrice, totalDur, startsDate.toISOString(), endsDate.toISOString(),
        sanitizeText(body.comment || '', 400), idemKey, clientIp, nowIso, nowIso,
      ).run();

      const created = await env.DB.prepare(`SELECT * FROM bookings WHERE id = ?`).bind(id).first();
      return jsonResponse(formatBooking(created), 201);
    }

    // ── AUTH LOGIN ──
    if (method === 'POST' && path === '/api/auth/login') {
      const body = (await req.json().catch(() => null)) as any;
      const slug = normalizeSlug(String(body?.slug || ''));
      const email = String(body?.email || '').trim().toLowerCase();
      const password = String(body?.password || '');
      if (!slug || !EMAIL_RE.test(email) || password.length < 4) {
        return jsonResponse({ message: 'Укажите корректный email и пароль' }, 400);
      }

      const attempt = await env.DB.prepare(`SELECT failed_count, locked_until FROM login_attempts WHERE email = ? AND client_ip = ?`).bind(email, clientIp).first();
      if (attempt?.locked_until && new Date(attempt.locked_until).getTime() > Date.now()) {
        const mins = Math.ceil((new Date(attempt.locked_until).getTime() - Date.now()) / 60_000);
        return jsonResponse({ message: `Превышен лимит попыток входа. Повторите через ${mins} мин.` }, 403);
      }

      const recordFail = async () => {
        const next = Number(attempt?.failed_count || 0) + 1;
        const lock = next >= 5 ? new Date(Date.now() + 15 * 60_000).toISOString() : null;
        await env.DB.prepare(
          `INSERT INTO login_attempts (email, client_ip, failed_count, locked_until, updated_at)
           VALUES (?, ?, ?, ?, ?)
           ON CONFLICT (email, client_ip) DO UPDATE SET failed_count = excluded.failed_count, locked_until = excluded.locked_until, updated_at = excluded.updated_at`,
        ).bind(email, clientIp, next, lock, new Date().toISOString()).run();
      };

      const company = await env.DB.prepare(`SELECT * FROM companies WHERE slug = ? AND active = 1`).bind(slug).first();
      const user = await env.DB.prepare(`SELECT * FROM users WHERE lower(email) = ? AND is_active = 1`).bind(email).first();
      if (!company || !user) {
        await recordFail();
        return jsonResponse({ message: 'Неверный email или пароль' }, 401);
      }
      const ok = await verifyPassword(password, String(user.password_hash));
      if (!ok) {
        await recordFail();
        return jsonResponse({ message: 'Неверный email или пароль' }, 401);
      }

      const member = await env.DB.prepare(`SELECT role FROM company_memberships WHERE company_id = ? AND user_id = ?`).bind(company.id, user.id).first();
      if (!member) {
        return jsonResponse({ message: 'Неверный email или пароль' }, 401);
      }

      await env.DB.prepare(`DELETE FROM login_attempts WHERE email = ? AND client_ip = ?`).bind(email, clientIp).run();
      const token = await signJwt(env.JWT_SECRET, {
        sub: user.id,
        email: user.email,
        companyId: company.id,
        companySlug: company.slug,
        role: member.role,
        ver: Number(user.token_version || 1),
      });

      const resHeaders = new Headers();
      const csrfToken = appendAuthCookies(resHeaders, token, isSecure);
      return jsonResponse({
        authenticated: true,
        csrfToken,
        user: { id: user.id, email: user.email, fullName: user.full_name, role: member.role },
        company: { id: company.id, slug: company.slug, name: company.name },
      }, 200, resHeaders);
    }

    // ── AUTH LOGOUT ──
    if (method === 'POST' && path === '/api/auth/logout') {
      const auth = await requireAuth(req, env, cookies);
      if (auth) {
        await env.DB.prepare(`UPDATE users SET token_version = token_version + 1, updated_at = ? WHERE id = ?`).bind(new Date().toISOString(), auth.sub).run();
      }
      const resHeaders = new Headers();
      clearAuthCookies(resHeaders, isSecure);
      return jsonResponse({ authenticated: false }, 200, resHeaders);
    }

    // ── AUTH ME ──
    if (method === 'GET' && path === '/api/auth/me') {
      const auth = await requireAuth(req, env, cookies);
      if (!auth) return jsonResponse({ message: 'Требуется авторизация' }, 401);
      const targetSlug = (url.searchParams.get('slug') || auth.companySlug).trim().toLowerCase();
      if (targetSlug !== auth.companySlug) {
        return jsonResponse({ authenticated: false, reason: 'TENANT_MISMATCH', activeCompanySlug: auth.companySlug });
      }
      const member = await verifyMembership(env, auth.sub, targetSlug);
      if (!member) return jsonResponse({ message: 'Доступ запрещён' }, 403);
      const resHeaders = new Headers();
      let csrfToken = cookies[CSRF_COOKIE];
      if (!csrfToken) {
        csrfToken = randomHex(24);
        resHeaders.append('set-cookie', `${CSRF_COOKIE}=${csrfToken}; SameSite=Strict; Path=/; Max-Age=43200${isSecure ? '; Secure' : ''}`);
      }
      return jsonResponse({
        authenticated: true,
        csrfToken,
        user: { id: auth.sub, email: member.email, fullName: member.full_name, role: member.role },
        company: { id: member.company_id, slug: member.company_slug, name: member.company_name },
      }, 200, resHeaders);
    }

    // ── CHANGE LOGIN (EMAIL) ──
    if (method === 'PATCH' && path === '/api/auth/login') {
      const auth = await requireAuth(req, env, cookies);
      if (!auth) return jsonResponse({ message: 'Требуется авторизация' }, 401);
      const body = (await req.json().catch(() => null)) as any;
      const nextEmail = String(body?.newEmail || '').trim().toLowerCase();
      const currentPassword = String(body?.currentPassword || '');
      if (!EMAIL_RE.test(nextEmail) || nextEmail.length > 160) {
        return jsonResponse({ message: 'Укажите корректный email (логин)' }, 400);
      }

      const userRow = await env.DB.prepare(`SELECT email, password_hash, token_version FROM users WHERE id = ? AND is_active = 1`).bind(auth.sub).first();
      if (!userRow || !(await verifyPassword(currentPassword, String(userRow.password_hash)))) {
        return jsonResponse({ message: 'Текущий пароль указан неверно' }, 401);
      }
      if (nextEmail === String(userRow.email).toLowerCase()) {
        return jsonResponse({ message: 'Новый логин совпадает с текущим' }, 400);
      }
      const taken = await env.DB.prepare(`SELECT id FROM users WHERE lower(email) = ? AND id <> ?`).bind(nextEmail, auth.sub).first();
      if (taken) {
        return jsonResponse({ message: 'Этот логин уже занят другим аккаунтом' }, 409);
      }

      const nextVer = Number(userRow.token_version || 1) + 1;
      await env.DB.prepare(`UPDATE users SET email = ?, token_version = ?, updated_at = ? WHERE id = ?`).bind(nextEmail, nextVer, new Date().toISOString(), auth.sub).run();
      await env.DB.prepare(`DELETE FROM login_attempts WHERE email = ? OR email = ?`).bind(String(userRow.email).toLowerCase(), nextEmail).run();

      const freshToken = await signJwt(env.JWT_SECRET, {
        sub: auth.sub,
        email: nextEmail,
        companyId: auth.companyId,
        companySlug: auth.companySlug,
        role: auth.role,
        ver: nextVer,
      });
      const resHeaders = new Headers();
      const csrfToken = appendAuthCookies(resHeaders, freshToken, isSecure);
      return jsonResponse({ ok: true, email: nextEmail, csrfToken }, 200, resHeaders);
    }

    // ── CHANGE PASSWORD ──
    if (method === 'PATCH' && path === '/api/auth/password') {
      const auth = await requireAuth(req, env, cookies);
      if (!auth) return jsonResponse({ message: 'Требуется авторизация' }, 401);
      const body = (await req.json().catch(() => null)) as any;
      const currentPassword = String(body?.currentPassword || '');
      const newPassword = String(body?.newPassword || '');
      if (newPassword.length < 8) {
        return jsonResponse({ message: 'Новый пароль должен содержать минимум 8 символов' }, 400);
      }

      const userRow = await env.DB.prepare(`SELECT email, password_hash, token_version FROM users WHERE id = ? AND is_active = 1`).bind(auth.sub).first();
      if (!userRow || !(await verifyPassword(currentPassword, String(userRow.password_hash)))) {
        return jsonResponse({ message: 'Текущий пароль указан неверно' }, 401);
      }

      const nextHash = await hashPassword(newPassword);
      const nextVer = Number(userRow.token_version || 1) + 1;
      await env.DB.prepare(`UPDATE users SET password_hash = ?, token_version = ?, updated_at = ? WHERE id = ?`).bind(nextHash, nextVer, new Date().toISOString(), auth.sub).run();

      const freshToken = await signJwt(env.JWT_SECRET, {
        sub: auth.sub,
        email: userRow.email,
        companyId: auth.companyId,
        companySlug: auth.companySlug,
        role: auth.role,
        ver: nextVer,
      });
      const resHeaders = new Headers();
      const csrfToken = appendAuthCookies(resHeaders, freshToken, isSecure);
      return jsonResponse({ ok: true, csrfToken }, 200, resHeaders);
    }

    // ── ADMIN ROUTES (Strictly Tenant-Scoped) ──
    const adminMatch = path.match(/^\/api\/admin\/([^/]+)(\/.*)?$/);
    if (adminMatch) {
      const slug = normalizeSlug(adminMatch[1]!);
      const sub = adminMatch[2] || '';
      const auth = await requireAuth(req, env, cookies);
      if (!auth) return jsonResponse({ message: 'Требуется авторизация' }, 401);
      if (auth.companySlug !== slug) return jsonResponse({ message: 'Доступ запрещён' }, 403);
      const member = await verifyMembership(env, auth.sub, slug);
      if (!member) return jsonResponse({ message: 'Доступ запрещён' }, 403);
      const companyId = member.company_id;

      // Dashboard
      if (method === 'GET' && sub === '/dashboard') {
        const [comp, bks, srvs, photos, sched, blocks] = await Promise.all([
          env.DB.prepare(`SELECT * FROM companies WHERE id = ?`).bind(companyId).first(),
          env.DB.prepare(`SELECT * FROM bookings WHERE company_id = ? ORDER BY starts_at DESC LIMIT 200`).bind(companyId).all(),
          env.DB.prepare(`SELECT * FROM services WHERE company_id = ? ORDER BY sort_order ASC, created_at ASC`).bind(companyId).all(),
          env.DB.prepare(`SELECT * FROM gallery_photos WHERE company_id = ? ORDER BY sort_order ASC, created_at ASC`).bind(companyId).all(),
          env.DB.prepare(`SELECT * FROM weekly_schedules WHERE company_id = ? ORDER BY weekday ASC`).bind(companyId).all(),
          env.DB.prepare(`SELECT * FROM blocked_intervals WHERE company_id = ? ORDER BY starts_at DESC LIMIT 100`).bind(companyId).all(),
        ]);
        return jsonResponse({
          company: formatCompany(comp),
          bookings: (bks.results || []).map(formatBooking),
          services: (srvs.results || []).map(formatService),
          gallery_photos: photos.results || [],
          weekly_schedule: (sched.results || []).map(formatSchedule),
          blocked_intervals: blocks.results || [],
        });
      }

      // Booking status
      const bkStatusMatch = sub.match(/^\/bookings\/([^/]+)\/status$/);
      if (method === 'PATCH' && bkStatusMatch && UUID_RE.test(bkStatusMatch[1]!)) {
        const body = (await req.json().catch(() => null)) as any;
        if (!['pending', 'confirmed', 'completed', 'cancelled'].includes(body?.status)) {
          return jsonResponse({ message: 'Некорректный статус' }, 400);
        }
        const existing = await env.DB.prepare(`SELECT id FROM bookings WHERE id = ? AND company_id = ?`).bind(bkStatusMatch[1]!, companyId).first();
        if (!existing) return jsonResponse({ message: 'Запись не найдена' }, 404);
        await env.DB.prepare(`UPDATE bookings SET status = ?, updated_at = ? WHERE id = ? AND company_id = ?`).bind(body.status, new Date().toISOString(), bkStatusMatch[1]!, companyId).run();
        const upd = await env.DB.prepare(`SELECT * FROM bookings WHERE id = ? AND company_id = ?`).bind(bkStatusMatch[1]!, companyId).first();
        return jsonResponse(formatBooking(upd));
      }

      // Reschedule booking
      const bkReschedMatch = sub.match(/^\/bookings\/([^/]+)\/reschedule$/);
      if (method === 'PATCH' && bkReschedMatch && UUID_RE.test(bkReschedMatch[1]!)) {
        const body = (await req.json().catch(() => null)) as any;
        const nextStart = new Date(String(body?.startsAt || ''));
        if (Number.isNaN(nextStart.getTime()) || nextStart.getTime() < Date.now() - 5 * 60_000) {
          return jsonResponse({ message: 'Выберите дату и время в будущем' }, 400);
        }
        const existing = await env.DB.prepare(`SELECT total_duration_minutes FROM bookings WHERE id = ? AND company_id = ?`).bind(bkReschedMatch[1]!, companyId).first();
        if (!existing) return jsonResponse({ message: 'Запись не найдена' }, 404);
        const comp = await env.DB.prepare(`SELECT boxes_count FROM companies WHERE id = ?`).bind(companyId).first();
        const nextEnd = new Date(nextStart.getTime() + Number(existing.total_duration_minutes) * 60_000);
        const blk = await env.DB.prepare(`SELECT COUNT(*) AS cnt FROM blocked_intervals WHERE company_id = ? AND starts_at < ? AND ends_at > ?`).bind(companyId, nextEnd.toISOString(), nextStart.toISOString()).first();
        if (Number(blk?.cnt || 0) > 0) return jsonResponse({ message: 'Выбранное время заблокировано' }, 409);
        const cutoff = new Date(Date.now() - 30 * 60_000).toISOString();
        const ovl = await env.DB.prepare(
          `SELECT COUNT(*) AS cnt FROM bookings WHERE company_id = ? AND id <> ? AND (status = 'confirmed' OR (status = 'pending' AND created_at > ?)) AND starts_at < ? AND ends_at > ?`,
        ).bind(companyId, bkReschedMatch[1]!, cutoff, nextEnd.toISOString(), nextStart.toISOString()).first();
        if (Number(ovl?.cnt || 0) >= Number(comp?.boxes_count || 1)) return jsonResponse({ message: 'Все боксы заняты на это время' }, 409);
        await env.DB.prepare(`UPDATE bookings SET starts_at = ?, ends_at = ?, updated_at = ? WHERE id = ? AND company_id = ?`).bind(nextStart.toISOString(), nextEnd.toISOString(), new Date().toISOString(), bkReschedMatch[1]!, companyId).run();
        const upd = await env.DB.prepare(`SELECT * FROM bookings WHERE id = ? AND company_id = ?`).bind(bkReschedMatch[1]!, companyId).first();
        return jsonResponse(formatBooking(upd));
      }

      // Manual booking
      if (method === 'POST' && sub === '/bookings/manual') {
        const body = (await req.json().catch(() => null)) as any;
        const sDate = new Date(String(body?.startsAt || ''));
        const eDate = new Date(String(body?.endsAt || ''));
        if (Number.isNaN(sDate.getTime()) || Number.isNaN(eDate.getTime()) || eDate <= sDate) {
          return jsonResponse({ message: 'Время окончания должно быть позже начала' }, 400);
        }
        const durMin = Math.max(15, Math.min(1440, Math.round((eDate.getTime() - sDate.getTime()) / 60_000)));
        const rnd = new Uint16Array(1);
        crypto.getRandomValues(rnd);
        const code = `${slug.slice(0, 2).toUpperCase()}-M${100 + (rnd[0]! % 900)}`;
        const id = crypto.randomUUID();
        const nowIso = new Date().toISOString();
        const totalPrice = Math.max(0, Number(body?.totalPrice || 0));
        await env.DB.prepare(
          `INSERT INTO bookings (id, company_id, public_code, client_name, client_phone, car_make, car_model, body_class, segment_class, services_snapshot, total_price_from, total_duration_minutes, starts_at, ends_at, status, source, comment, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, 'sedan', 'standard', ?, ?, ?, ?, ?, 'confirmed', 'manual', 'Ручная запись администратором', ?, ?)`,
        ).bind(
          id, companyId, code, sanitizeText(body.clientName, 100), sanitizeText(body.clientPhone, 28),
          sanitizeText(body.carMake || 'Авто', 60), sanitizeText(body.carModel || '', 60),
          JSON.stringify([{ name: sanitizeText(body.serviceName || 'Комплексный детейлинг', 120), price_from: totalPrice, duration_minutes: durMin }]),
          totalPrice, durMin, sDate.toISOString(), eDate.toISOString(), nowIso, nowIso,
        ).run();
        const created = await env.DB.prepare(`SELECT * FROM bookings WHERE id = ?`).bind(id).first();
        return jsonResponse(formatBooking(created), 201);
      }

      // Services CRUD
      if (method === 'POST' && sub === '/services') {
        const body = (await req.json().catch(() => null)) as any;
        const name = sanitizeText(body?.name, 140);
        if (name.length < 2) return jsonResponse({ message: 'Введите название услуги' }, 400);
        const maxOrd = await env.DB.prepare(`SELECT COALESCE(MAX(sort_order), 0) + 1 AS next_ord FROM services WHERE company_id = ?`).bind(companyId).first();
        const id = crypto.randomUUID();
        const nowIso = new Date().toISOString();
        await env.DB.prepare(
          `INSERT INTO services (id, company_id, name, description, price_from, duration_minutes, is_fixed, sort_order, active, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        ).bind(
          id, companyId, name, sanitizeText(body.description || '', 500),
          Math.max(0, Number(body.priceFrom || 0)), Math.max(15, Math.min(1440, Number(body.durationMinutes || 60))),
          body.isFixed ? 1 : 0, Number(maxOrd?.next_ord || 1), body.active === false ? 0 : 1, nowIso, nowIso,
        ).run();
        const row = await env.DB.prepare(`SELECT * FROM services WHERE id = ?`).bind(id).first();
        return jsonResponse(formatService(row), 201);
      }

      const srvIdMatch = sub.match(/^\/services\/([^/]+)$/);
      if (srvIdMatch && UUID_RE.test(srvIdMatch[1]!)) {
        if (method === 'PATCH') {
          const body = (await req.json().catch(() => null)) as any;
          const existing = await env.DB.prepare(`SELECT id FROM services WHERE id = ? AND company_id = ?`).bind(srvIdMatch[1]!, companyId).first();
          if (!existing) return jsonResponse({ message: 'Услуга не найдена' }, 404);
          await env.DB.prepare(
            `UPDATE services SET name = ?, description = ?, price_from = ?, duration_minutes = ?, is_fixed = ?, active = ?, updated_at = ? WHERE id = ? AND company_id = ?`,
          ).bind(
            sanitizeText(body.name, 140), sanitizeText(body.description || '', 500),
            Math.max(0, Number(body.priceFrom || 0)), Math.max(15, Math.min(1440, Number(body.durationMinutes || 60))),
            body.isFixed ? 1 : 0, body.active === false ? 0 : 1, new Date().toISOString(), srvIdMatch[1]!, companyId,
          ).run();
          const row = await env.DB.prepare(`SELECT * FROM services WHERE id = ?`).bind(srvIdMatch[1]!).first();
          return jsonResponse(formatService(row));
        }
        if (method === 'DELETE') {
          const existing = await env.DB.prepare(`SELECT id FROM services WHERE id = ? AND company_id = ?`).bind(srvIdMatch[1]!, companyId).first();
          if (!existing) return jsonResponse({ message: 'Услуга не найдена' }, 404);
          await env.DB.prepare(`DELETE FROM services WHERE id = ? AND company_id = ?`).bind(srvIdMatch[1]!, companyId).run();
          return jsonResponse({ deleted: true });
        }
      }

      // Photos CRUD
      if (method === 'POST' && sub === '/photos') {
        const body = (await req.json().catch(() => null)) as any;
        const imgUrl = String(body?.imageUrl || '').trim();
        if (!isSafeImageUrl(imgUrl, env.ALLOWED_IMAGE_HOSTS)) {
          return jsonResponse({ message: 'Разрешены только безопасные HTTPS-ссылки на изображения' }, 400);
        }
        const maxOrd = await env.DB.prepare(`SELECT COALESCE(MAX(sort_order), 0) + 1 AS next_ord FROM gallery_photos WHERE company_id = ?`).bind(companyId).first();
        const id = crypto.randomUUID();
        await env.DB.prepare(`INSERT INTO gallery_photos (id, company_id, image_url, sort_order) VALUES (?, ?, ?, ?)`).bind(id, companyId, imgUrl, Number(maxOrd?.next_ord || 1)).run();
        const row = await env.DB.prepare(`SELECT * FROM gallery_photos WHERE id = ?`).bind(id).first();
        return jsonResponse(row, 201);
      }

      const photoIdMatch = sub.match(/^\/photos\/([^/]+)$/);
      if (method === 'DELETE' && photoIdMatch && UUID_RE.test(photoIdMatch[1]!)) {
        await env.DB.prepare(`DELETE FROM gallery_photos WHERE id = ? AND company_id = ?`).bind(photoIdMatch[1]!, companyId).run();
        return jsonResponse({ deleted: true });
      }

      // Blocks CRUD
      if (method === 'POST' && sub === '/blocks') {
        const body = (await req.json().catch(() => null)) as any;
        const s = new Date(String(body?.startsAt || ''));
        const e = new Date(String(body?.endsAt || ''));
        if (Number.isNaN(s.getTime()) || Number.isNaN(e.getTime()) || e <= s) {
          return jsonResponse({ message: 'Некорректный интервал блокировки' }, 400);
        }
        const id = crypto.randomUUID();
        await env.DB.prepare(`INSERT INTO blocked_intervals (id, company_id, starts_at, ends_at, reason) VALUES (?, ?, ?, ?, ?)`).bind(id, companyId, s.toISOString(), e.toISOString(), sanitizeText(body.reason || '', 200)).run();
        const row = await env.DB.prepare(`SELECT * FROM blocked_intervals WHERE id = ?`).bind(id).first();
        return jsonResponse(row, 201);
      }

      const blockIdMatch = sub.match(/^\/blocks\/([^/]+)$/);
      if (method === 'DELETE' && blockIdMatch && UUID_RE.test(blockIdMatch[1]!)) {
        await env.DB.prepare(`DELETE FROM blocked_intervals WHERE id = ? AND company_id = ?`).bind(blockIdMatch[1]!, companyId).run();
        return jsonResponse({ deleted: true });
      }

      // Schedule PUT
      if (method === 'PUT' && sub === '/schedule') {
        const body = (await req.json().catch(() => null)) as any;
        const days = Array.isArray(body?.days) ? body.days : [];
        for (const d of days) {
          const wd = Number(d?.weekday);
          if (wd < 0 || wd > 6 || !TIME_RE.test(String(d?.opening_time)) || !TIME_RE.test(String(d?.closing_time))) continue;
          await env.DB.prepare(
            `INSERT INTO weekly_schedules (id, company_id, weekday, is_working, opening_time, closing_time)
             VALUES (?, ?, ?, ?, ?, ?)
             ON CONFLICT (company_id, weekday) DO UPDATE SET is_working = excluded.is_working, opening_time = excluded.opening_time, closing_time = excluded.closing_time`,
          ).bind(crypto.randomUUID(), companyId, wd, d.is_working ? 1 : 0, d.opening_time, d.closing_time).run();
        }
        return jsonResponse({ ok: true });
      }

      // Settings PATCH
      if (method === 'PATCH' && sub === '/settings') {
        const body = (await req.json().catch(() => null)) as any;
        if (body?.primaryColor && !HEX_RE.test(String(body.primaryColor))) {
          return jsonResponse({ message: 'Цвет бренда должен быть в формате #RRGGBB' }, 400);
        }
        await env.DB.prepare(
          `UPDATE companies SET
             name = COALESCE(?, name),
             description = COALESCE(?, description),
             address = COALESCE(?, address),
             whatsapp_number = COALESCE(?, whatsapp_number),
             primary_color = COALESCE(?, primary_color),
             accent_color = COALESCE(?, accent_color),
             boxes_count = COALESCE(?, boxes_count),
             updated_at = ?
           WHERE id = ?`,
        ).bind(
          body?.name ? sanitizeText(body.name, 100) : null,
          body?.description !== undefined ? sanitizeText(body.description, 400) : null,
          body?.address !== undefined ? sanitizeText(body.address, 200) : null,
          body?.whatsappNumber ? sanitizeText(body.whatsappNumber, 28) : null,
          body?.primaryColor || null,
          body?.primaryColor || null,
          body?.boxesCount ? Math.max(1, Math.min(20, Number(body.boxesCount))) : null,
          new Date().toISOString(),
          companyId,
        ).run();
        const upd = await env.DB.prepare(`SELECT * FROM companies WHERE id = ?`).bind(companyId).first();
        return jsonResponse(formatCompany(upd));
      }
    }

    return jsonResponse({ message: 'Маршрут не найден' }, 404);
  } catch (err: unknown) {
    return jsonResponse({ message: err instanceof Error ? err.message : 'Внутренняя ошибка сервера' }, 500);
  }
}
