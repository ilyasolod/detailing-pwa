import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import * as crypto from 'node:crypto';
import * as net from 'node:net';
import { DatabaseService } from '../database/database.service';
import { StudiosService } from '../studios/studios.service';

function isPrivateOrForbiddenHost(hostname: string): boolean {
  const h = hostname.trim().toLowerCase().replace(/^\[|\]$/g, '');
  if (
    !h ||
    h === 'localhost' ||
    h.endsWith('.localhost') ||
    h.endsWith('.local') ||
    h.endsWith('.internal') ||
    h === 'metadata.google.internal'
  ) {
    return true;
  }

  const ipVersion = net.isIP(h);
  if (ipVersion === 6) {
    // Reject all raw IPv6 literals for external CDN image URLs
    return true;
  }
  if (ipVersion === 4) {
    const parts = h.split('.').map(Number);
    const [a = 0, b = 0] = parts;
    if (
      a === 0 ||
      a === 10 ||
      a === 127 ||
      (a === 169 && b === 254) || // Cloud metadata 169.254.169.254
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) ||
      (a === 100 && b >= 64 && b <= 127) || // CGNAT
      a >= 224
    ) {
      return true;
    }
    // Reject raw IPv4 hosts completely — require domain name from trusted HTTPS CDN allowlist
    return true;
  }

  return false;
}

function getAllowedImageHosts(): Set<string> {
  const raw =
    process.env.ALLOWED_IMAGE_HOSTS ||
    'images.unsplash.com,cdn.detailing.kz';
  return new Set(
    raw
      .split(',')
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean),
  );
}

/**
 * Strict Anti-SSRF / Anti-Tracking-Pixel Image URL Validator:
 * 1. Local studio static paths must match strict `/clients/<slug>/...webp` pattern.
 * 2. External URLs MUST be `https://` ONLY (no `http://`), NEVER an IP literal or internal host,
 *    MUST belong to `ALLOWED_IMAGE_HOSTS`, and MUST have a valid image file extension.
 */
export function isSafeImageUrl(url: string): boolean {
  const trimmed = (url || '').trim();
  if (!trimmed || trimmed.length > 500) return false;

  if (trimmed.startsWith('/clients/')) {
    return /^\/clients\/[a-z0-9-]+\/(?:logo|photos\/[a-z0-9-]+)\.(?:webp|png|jpg|jpeg)$/i.test(
      trimmed,
    );
  }

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') return false;
    if (parsed.username || parsed.password) return false;
    if (isPrivateOrForbiddenHost(parsed.hostname)) return false;

    const allowedHosts = getAllowedImageHosts();
    if (!allowedHosts.has(parsed.hostname.toLowerCase())) return false;

    if (!/\.(?:webp|png|jpg|jpeg|avif)$/i.test(parsed.pathname)) {
      return false;
    }

    return true;
  } catch {
    return false;
  }
}

@Injectable()
export class AdminService {
  constructor(
    @Inject(DatabaseService) private readonly db: DatabaseService,
    @Inject(StudiosService) private readonly studiosService: StudiosService,
  ) {}

  async getDashboardData(companyId: string) {
    return this.db.withTenant(companyId, async (tx) => {
      const compRes = await tx.query(`SELECT * FROM companies WHERE id = $1`, [
        companyId,
      ]);
      const company = compRes.rows[0];
      if (!company) {
        throw new NotFoundException('Студия не найдена');
      }

      const bookingsRes = await tx.query(
        `SELECT * FROM bookings WHERE company_id = $1 ORDER BY starts_at DESC LIMIT 200`,
        [companyId],
      );
      const servicesRes = await tx.query(
        `SELECT * FROM services WHERE company_id = $1 ORDER BY sort_order ASC, created_at ASC`,
        [companyId],
      );
      const photosRes = await tx.query(
        `SELECT * FROM gallery_photos WHERE company_id = $1 ORDER BY sort_order ASC, created_at ASC`,
        [companyId],
      );
      const schedRes = await tx.query(
        `SELECT * FROM weekly_schedules WHERE company_id = $1 ORDER BY weekday ASC`,
        [companyId],
      );
      const blocksRes = await tx.query(
        `SELECT * FROM blocked_intervals WHERE company_id = $1 ORDER BY starts_at DESC LIMIT 100`,
        [companyId],
      );

      return {
        company: this.studiosService.formatCompany(company),
        bookings: bookingsRes.rows,
        services: servicesRes.rows,
        gallery_photos: photosRes.rows,
        weekly_schedule: schedRes.rows,
        blocked_intervals: blocksRes.rows,
      };
    });
  }

  async updateBookingStatus(params: {
    companyId: string;
    bookingId: string;
    status: 'pending' | 'confirmed' | 'completed' | 'cancelled';
  }) {
    return this.db.withTenant(params.companyId, async (tx) => {
      const res = await tx.query(
        `UPDATE bookings
         SET status = $1, updated_at = NOW()
         WHERE id = $2 AND company_id = $3
         RETURNING *`,
        [params.status, params.bookingId, params.companyId],
      );
      if (!res.rows[0]) {
        throw new NotFoundException('Запись не найдена в вашей студии');
      }
      return res.rows[0];
    });
  }

  async rescheduleBooking(params: {
    companyId: string;
    bookingId: string;
    newStartsAt: string;
  }) {
    const nextStart = new Date(params.newStartsAt);
    if (Number.isNaN(nextStart.getTime())) {
      throw new BadRequestException('Некорректная дата переноса');
    }
    if (nextStart.getTime() < Date.now() - 60_000) {
      throw new BadRequestException('Нельзя перенести запись на прошедшее время');
    }

    return this.db.withTenant(params.companyId, async (tx) => {
      await tx.query(
        `SELECT pg_advisory_xact_lock(hashtext('booking:' || $1::text))`,
        [params.companyId],
      );

      const compRes = await tx.query<{ boxes_count: number }>(
        `SELECT boxes_count FROM companies WHERE id = $1`,
        [params.companyId],
      );
      const boxesCount = compRes.rows[0]?.boxes_count || 1;

      const bkRes = await tx.query<{ total_duration_minutes: number }>(
        `SELECT total_duration_minutes
         FROM bookings
         WHERE id = $1 AND company_id = $2`,
        [params.bookingId, params.companyId],
      );
      const existing = bkRes.rows[0];
      if (!existing) {
        throw new NotFoundException('Запись не найдена в вашей студии');
      }

      const nextEnd = new Date(
        nextStart.getTime() + existing.total_duration_minutes * 60_000,
      );

      const blockRes = await tx.query<{ cnt: string }>(
        `SELECT COUNT(*)::text AS cnt
         FROM blocked_intervals
         WHERE company_id = $1 AND starts_at < $2 AND ends_at > $3`,
        [params.companyId, nextEnd.toISOString(), nextStart.toISOString()],
      );
      if (Number(blockRes.rows[0]?.cnt || 0) > 0) {
        throw new ConflictException(
          'Выбранное время закрыто студией (технический перерыв). Выберите другое окно.',
        );
      }

      const overlapRes = await tx.query<{ cnt: string }>(
        `SELECT COUNT(*)::text AS cnt
         FROM bookings
         WHERE company_id = $1
           AND id <> $2
           AND (
             status = 'confirmed'
             OR (status = 'pending' AND created_at > NOW() - INTERVAL '30 minutes')
           )
           AND starts_at < $3
           AND ends_at > $4`,
        [
          params.companyId,
          params.bookingId,
          nextEnd.toISOString(),
          nextStart.toISOString(),
        ],
      );
      if (Number(overlapRes.rows[0]?.cnt || 0) >= boxesCount) {
        throw new ConflictException('На выбранное время все боксы уже заняты');
      }

      const upd = await tx.query(
        `UPDATE bookings
         SET starts_at = $1, ends_at = $2, updated_at = NOW()
         WHERE id = $3 AND company_id = $4
         RETURNING *`,
        [
          nextStart.toISOString(),
          nextEnd.toISOString(),
          params.bookingId,
          params.companyId,
        ],
      );
      return upd.rows[0];
    });
  }

  async createManualBooking(params: {
    companyId: string;
    companySlug: string;
    clientName: string;
    clientPhone: string;
    carMake: string;
    carModel: string;
    serviceName: string;
    totalPrice: number;
    startsAt: string;
    endsAt: string;
  }) {
    const sDate = new Date(params.startsAt);
    const eDate = new Date(params.endsAt);
    if (
      Number.isNaN(sDate.getTime()) ||
      Number.isNaN(eDate.getTime()) ||
      eDate <= sDate
    ) {
      throw new BadRequestException(
        'Время окончания должно быть позже времени начала',
      );
    }
    const durMin = Math.max(
      15,
      Math.min(1440, Math.round((eDate.getTime() - sDate.getTime()) / 60_000)),
    );
    const publicCode = `${params.companySlug
      .slice(0, 2)
      .toUpperCase()}-M${crypto.randomInt(100, 999)}`;

    return this.db.withTenant(params.companyId, async (tx) => {
      const res = await tx.query(
        `INSERT INTO bookings (
          id, company_id, public_code, client_name, client_phone,
          car_make, car_model, body_class, segment_class,
          services_snapshot, total_price_from, total_duration_minutes,
          starts_at, ends_at, status, source, comment
        ) VALUES (
          $1, $2, $3, $4, $5,
          $6, $7, 'sedan', 'standard',
          $8::jsonb, $9, $10,
          $11, $12, 'confirmed', 'manual', 'Ручная запись администратором'
        ) RETURNING *`,
        [
          crypto.randomUUID(),
          params.companyId,
          publicCode,
          params.clientName.trim(),
          params.clientPhone.trim(),
          params.carMake.trim() || 'Авто',
          params.carModel.trim(),
          JSON.stringify([
            {
              name: params.serviceName.trim() || 'Комплексный детейлинг',
              price_from: params.totalPrice,
              duration_minutes: durMin,
            },
          ]),
          params.totalPrice,
          durMin,
          sDate.toISOString(),
          eDate.toISOString(),
        ],
      );
      return res.rows[0];
    });
  }

  async saveService(params: {
    companyId: string;
    serviceId?: string;
    name: string;
    description: string;
    priceFrom: number;
    durationMinutes: number;
    isFixed: boolean;
    active: boolean;
  }) {
    return this.db.withTenant(params.companyId, async (tx) => {
      if (params.serviceId) {
        const res = await tx.query(
          `UPDATE services
           SET name = $1,
               description = $2,
               price_from = $3,
               duration_minutes = $4,
               is_fixed = $5,
               active = $6,
               updated_at = NOW()
           WHERE id = $7 AND company_id = $8
           RETURNING *`,
          [
            params.name.trim(),
            params.description.trim(),
            params.priceFrom,
            params.durationMinutes,
            params.isFixed,
            params.active,
            params.serviceId,
            params.companyId,
          ],
        );
        if (!res.rows[0]) {
          throw new NotFoundException('Услуга не найдена в вашей студии');
        }
        return res.rows[0];
      }

      const res = await tx.query(
        `INSERT INTO services (
          id, company_id, name, description, price_from, duration_minutes, is_fixed, sort_order, active
        ) VALUES (
          $1, $2, $3, $4, $5, $6, $7,
          COALESCE((SELECT MAX(sort_order) + 1 FROM services WHERE company_id = $2), 1),
          $8
        ) RETURNING *`,
        [
          crypto.randomUUID(),
          params.companyId,
          params.name.trim(),
          params.description.trim(),
          params.priceFrom,
          params.durationMinutes,
          params.isFixed,
          params.active,
        ],
      );
      return res.rows[0];
    });
  }

  async deleteService(companyId: string, serviceId: string) {
    return this.db.withTenant(companyId, async (tx) => {
      const res = await tx.query(
        `DELETE FROM services WHERE id = $1 AND company_id = $2 RETURNING id`,
        [serviceId, companyId],
      );
      if (!res.rows[0]) {
        throw new NotFoundException('Услуга не найдена в вашей студии');
      }
      return { deleted: true };
    });
  }

  async addPhoto(companyId: string, imageUrl: string) {
    if (!isSafeImageUrl(imageUrl)) {
      throw new BadRequestException(
        'Разрешены только локальные фото /clients/<slug>/...webp или HTTPS-изображения с доверенного CDN (без приватных IP и HTTP)',
      );
    }
    return this.db.withTenant(companyId, async (tx) => {
      const res = await tx.query(
        `INSERT INTO gallery_photos (id, company_id, image_url, sort_order)
         VALUES (
           $1, $2, $3,
           COALESCE((SELECT MAX(sort_order) + 1 FROM gallery_photos WHERE company_id = $2), 1)
         ) RETURNING *`,
        [crypto.randomUUID(), companyId, imageUrl.trim()],
      );
      return res.rows[0];
    });
  }

  async deletePhoto(companyId: string, photoId: string) {
    return this.db.withTenant(companyId, async (tx) => {
      const res = await tx.query(
        `DELETE FROM gallery_photos WHERE id = $1 AND company_id = $2 RETURNING id`,
        [photoId, companyId],
      );
      if (!res.rows[0]) {
        throw new NotFoundException('Фото не найдено в вашей студии');
      }
      return { deleted: true };
    });
  }

  async createBlockedInterval(params: {
    companyId: string;
    startsAt: string;
    endsAt: string;
    reason: string;
  }) {
    const s = new Date(params.startsAt);
    const e = new Date(params.endsAt);
    if (Number.isNaN(s.getTime()) || Number.isNaN(e.getTime()) || e <= s) {
      throw new BadRequestException('Некорректный интервал блокировки');
    }
    return this.db.withTenant(params.companyId, async (tx) => {
      const res = await tx.query(
        `INSERT INTO blocked_intervals (id, company_id, starts_at, ends_at, reason)
         VALUES ($1, $2, $3, $4, $5)
         RETURNING *`,
        [
          crypto.randomUUID(),
          params.companyId,
          s.toISOString(),
          e.toISOString(),
          params.reason.trim(),
        ],
      );
      return res.rows[0];
    });
  }

  async deleteBlockedInterval(companyId: string, blockId: string) {
    return this.db.withTenant(companyId, async (tx) => {
      const res = await tx.query(
        `DELETE FROM blocked_intervals WHERE id = $1 AND company_id = $2 RETURNING id`,
        [blockId, companyId],
      );
      if (!res.rows[0]) {
        throw new NotFoundException('Блокировка не найдена в вашей студии');
      }
      return { deleted: true };
    });
  }

  async updateSchedule(
    companyId: string,
    days: Array<{
      weekday: number;
      is_working: boolean;
      opening_time: string;
      closing_time: string;
    }>,
  ) {
    return this.db.withTenant(companyId, async (tx) => {
      for (const d of days) {
        if (d.weekday < 0 || d.weekday > 6) continue;
        await tx.query(
          `INSERT INTO weekly_schedules (id, company_id, weekday, is_working, opening_time, closing_time)
           VALUES ($1, $2, $3, $4, $5, $6)
           ON CONFLICT (company_id, weekday) DO UPDATE SET
             is_working = EXCLUDED.is_working,
             opening_time = EXCLUDED.opening_time,
             closing_time = EXCLUDED.closing_time`,
          [
            crypto.randomUUID(),
            companyId,
            d.weekday,
            Boolean(d.is_working),
            d.opening_time,
            d.closing_time,
          ],
        );
      }
      return { ok: true };
    });
  }

  async updateSettings(
    companyId: string,
    patch: {
      name?: string;
      description?: string;
      address?: string;
      whatsappNumber?: string;
      primaryColor?: string;
      boxesCount?: number;
    },
  ) {
    if (patch.primaryColor && !/^#[0-9A-Fa-f]{6}$/.test(patch.primaryColor)) {
      throw new BadRequestException(
        'Цвет бренда должен быть в формате #RRGGBB',
      );
    }
    const res = await this.db.withTenant(companyId, async (tx) =>
      tx.query(
        `UPDATE companies
         SET name = COALESCE($1, name),
             description = COALESCE($2, description),
             address = COALESCE($3, address),
             whatsapp_number = COALESCE($4, whatsapp_number),
             primary_color = COALESCE($5, primary_color),
             accent_color = COALESCE($5, accent_color),
             boxes_count = COALESCE($6, boxes_count),
             updated_at = NOW()
         WHERE id = $7
         RETURNING *`,
        [
          patch.name?.trim() || null,
          patch.description !== undefined ? patch.description.trim() : null,
          patch.address !== undefined ? patch.address.trim() : null,
          patch.whatsappNumber?.trim() || null,
          patch.primaryColor || null,
          patch.boxesCount || null,
          companyId,
        ],
      ),
    );
    return this.studiosService.formatCompany(res.rows[0]);
  }
}
