import {
  BadRequestException,
  ConflictException,
  HttpException,
  HttpStatus,
  Inject,
  Injectable,
  NotFoundException,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import * as crypto from 'node:crypto';
import { DatabaseService } from '../database/database.service';
import { UUID_PATTERN, normalizeSlug } from '../studios/studios.service';

export type BodyClass = 'sedan' | 'compact_suv' | 'large_suv' | 'xxl_minivan';
export type SegmentClass = 'standard' | 'premium';

const DEFAULT_BODY_MUL: Record<BodyClass, number> = {
  sedan: 1.0,
  compact_suv: 1.15,
  large_suv: 1.3,
  xxl_minivan: 1.5,
};

const DEFAULT_SEG_MUL: Record<SegmentClass, number> = {
  standard: 1.0,
  premium: 1.2,
};

function computeServicePrice(
  basePrice: number,
  bodyMul: number,
  segMul: number,
  isFixed: boolean,
): number {
  if (isFixed) return basePrice;
  const combined = bodyMul * segMul;
  if (combined === 1.0) return basePrice;
  return Math.round((basePrice * combined) / 1000) * 1000;
}

const PUBLIC_BOOKING_COLUMNS = `id, company_id, public_code, client_name, client_phone,
  car_make, car_model, body_class, segment_class, services_snapshot,
  total_price_from, total_duration_minutes, starts_at, ends_at, status,
  source, comment, created_at`;

function sanitizeText(raw: string, maxLen: number): string {
  return (raw || '')
    .replace(/[\u0000-\u001F\u007F]/g, '')
    .trim()
    .slice(0, maxLen);
}

@Injectable()
export class BookingsService implements OnModuleInit, OnModuleDestroy {
  private cleanupTimer: NodeJS.Timeout | null = null;

  constructor(@Inject(DatabaseService) private readonly db: DatabaseService) {}

  onModuleInit() {
    // Background worker every 60s: auto-expire unconfirmed pending bookings older than 30 minutes
    this.cleanupTimer = setInterval(() => {
      this.expireStalePendingBookings().catch(() => null);
    }, 60_000);
  }

  onModuleDestroy() {
    if (this.cleanupTimer) {
      clearInterval(this.cleanupTimer);
    }
  }

  async expireStalePendingBookings(): Promise<number> {
    // Tenant-scoped cleanup: iterate active companies and run each update inside
    // withTenant so strict Row-Level Security never sees cross-tenant access.
    const companiesRes = await this.db.query<{ id: string }>(
      `SELECT id FROM companies WHERE active = TRUE`,
    );
    let total = 0;
    for (const company of companiesRes.rows) {
      total += await this.db.withTenant(company.id, async (tx) => {
        const res = await tx.query(
          `UPDATE bookings
           SET status = 'cancelled',
               comment = LEFT(comment || ' [Автоотмена: истёк 30-мин резерв]', 500),
               updated_at = NOW()
           WHERE company_id = $1
             AND status = 'pending'
             AND created_at <= NOW() - INTERVAL '30 minutes'`,
          [company.id],
        );
        return res.rowCount;
      });
    }
    return total;
  }

  async createPublicBooking(params: {
    rawSlug: string;
    serviceIds: string[];
    clientName: string;
    clientPhone: string;
    carMake?: string;
    carModel?: string;
    bodyClass?: BodyClass;
    segmentClass?: SegmentClass;
    startsAt: string;
    comment?: string;
    idempotencyKey?: string;
    website?: string;
    clientIp?: string;
  }) {
    if (params.website && params.website.trim().length > 0) {
      throw new BadRequestException(
        'Запрос отклонён защитой от автоматических ботов',
      );
    }

    const slug = normalizeSlug(params.rawSlug);
    const cleanName = sanitizeText(params.clientName, 100);
    const digitsPhone = (params.clientPhone || '').replace(/\D/g, '');
    if (cleanName.length < 1) {
      throw new BadRequestException('Укажите ваше имя');
    }
    if (digitsPhone.length < 10 || digitsPhone.length > 15) {
      throw new BadRequestException('Укажите корректный номер телефона WhatsApp');
    }

    const startsDate = new Date(params.startsAt);
    if (Number.isNaN(startsDate.getTime())) {
      throw new BadRequestException('Некорректная дата и время записи');
    }
    if (startsDate.getTime() < Date.now() - 5 * 60_000) {
      throw new BadRequestException('Нельзя записаться на прошедшее время');
    }

    const uniqueServiceIds = Array.from(new Set(params.serviceIds || [])).filter(
      (id) => UUID_PATTERN.test(id),
    );
    if (uniqueServiceIds.length === 0 || uniqueServiceIds.length > 15) {
      throw new BadRequestException(
        'Выберите хотя бы одну услугу из прайс-листа студии',
      );
    }

    const bodyClass: BodyClass =
      params.bodyClass && params.bodyClass in DEFAULT_BODY_MUL
        ? params.bodyClass
        : 'sedan';
    const segmentClass: SegmentClass =
      params.segmentClass && params.segmentClass in DEFAULT_SEG_MUL
        ? params.segmentClass
        : 'standard';

    const cleanIdemKey = params.idempotencyKey
      ? sanitizeText(params.idempotencyKey, 80)
      : null;

    return this.db.transaction(async (tx) => {
      const compRes = await tx.query<{
        id: string;
        slug: string;
        boxes_count: number;
        max_days_ahead: number;
        pricing_multipliers: any;
      }>(
        `SELECT id, slug, boxes_count, max_days_ahead, pricing_multipliers
         FROM companies
         WHERE slug = $1 AND active = TRUE`,
        [slug],
      );
      const company = compRes.rows[0];
      if (!company) {
        throw new NotFoundException('Детейлинг-центр не найден');
      }

      // Scope this transaction to the resolved tenant (enables strict RLS)
      await tx.query(
        `SELECT set_config('app.current_company_id', $1, true)`,
        [company.id],
      );

      const maxHorizonMs =
        Date.now() + (company.max_days_ahead || 30) * 24 * 3600_000;
      if (startsDate.getTime() > maxHorizonMs) {
        throw new BadRequestException(
          `Запись открыта максимум на ${company.max_days_ahead} дн. вперёд`,
        );
      }

      await tx.query(
        `SELECT pg_advisory_xact_lock(hashtext('booking:' || $1::text))`,
        [company.id],
      );

      // Reclaim expired 30-min pending reservations inside the locked transaction
      await tx.query(
        `UPDATE bookings
         SET status = 'cancelled', updated_at = NOW()
         WHERE company_id = $1
           AND status = 'pending'
           AND created_at <= NOW() - INTERVAL '30 minutes'`,
        [company.id],
      );

      if (cleanIdemKey) {
        // Replay protection: never return server-side fields (client_ip, idempotency_key)
        // and only replay to a caller that knows the same phone number.
        const existing = await tx.query(
          `SELECT ${PUBLIC_BOOKING_COLUMNS}
           FROM bookings
           WHERE company_id = $1 AND idempotency_key = $2`,
          [company.id, cleanIdemKey],
        );
        if (existing.rows[0]) {
          const existingDigits = String(existing.rows[0].client_phone || '').replace(
            /\D/g,
            '',
          );
          if (existingDigits !== digitsPhone) {
            throw new ConflictException(
              'Не удалось создать заявку. Обновите страницу и попробуйте ещё раз.',
            );
          }
          return existing.rows[0];
        }
      }

      // Anti-Calendar-DoS Cap 1: Max 2 active unconfirmed pending bookings per phone number
      const phonePendingRes = await tx.query<{ cnt: string }>(
        `SELECT COUNT(*)::text AS cnt
         FROM bookings
         WHERE company_id = $1
           AND status = 'pending'
           AND created_at > NOW() - INTERVAL '30 minutes'
           AND regexp_replace(client_phone, '\\D', '', 'g') = $2`,
        [company.id, digitsPhone],
      );
      if (Number(phonePendingRes.rows[0]?.cnt || 0) >= 2) {
        throw new HttpException(
          'У вас уже есть 2 ожидающие подтверждения заявки. Дождитесь подтверждения в WhatsApp.',
          HttpStatus.TOO_MANY_REQUESTS,
        );
      }

      // Anti-Calendar-DoS Cap 2: Max 3 active unconfirmed pending bookings per client IP
      if (params.clientIp) {
        const ipPendingRes = await tx.query<{ cnt: string }>(
          `SELECT COUNT(*)::text AS cnt
           FROM bookings
           WHERE company_id = $1
             AND status = 'pending'
             AND created_at > NOW() - INTERVAL '30 minutes'
             AND client_ip = $2`,
          [company.id, params.clientIp],
        );
        if (Number(ipPendingRes.rows[0]?.cnt || 0) >= 3) {
          throw new HttpException(
            'Превышен лимит активных неподтверждённых заявок с одного устройства (макс. 3).',
            HttpStatus.TOO_MANY_REQUESTS,
          );
        }
      }

      const srvRes = await tx.query<{
        id: string;
        name: string;
        price_from: number;
        duration_minutes: number;
        is_fixed: boolean;
      }>(
        `SELECT id, name, price_from, duration_minutes, is_fixed
         FROM services
         WHERE company_id = $1 AND active = TRUE AND id = ANY($2::uuid[])
         ORDER BY sort_order ASC`,
        [company.id, uniqueServiceIds],
      );

      if (srvRes.rows.length !== uniqueServiceIds.length) {
        throw new BadRequestException(
          'Одна или несколько выбранных услуг не принадлежат данной студии или отключены',
        );
      }

      const multipliers = company.pricing_multipliers || {};
      const bodyMul =
        Number(multipliers?.body?.[bodyClass]) || DEFAULT_BODY_MUL[bodyClass];
      const segMul =
        Number(multipliers?.segment?.[segmentClass]) ||
        DEFAULT_SEG_MUL[segmentClass];

      const snapshot = srvRes.rows.map((s) => ({
        id: s.id,
        name: s.name,
        price_from: computeServicePrice(
          s.price_from,
          bodyMul,
          segMul,
          Boolean(s.is_fixed),
        ),
        duration_minutes: s.duration_minutes,
      }));

      const totalPrice = snapshot.reduce((acc, s) => acc + s.price_from, 0);
      const totalDuration = Math.min(
        1440,
        snapshot.reduce((acc, s) => acc + s.duration_minutes, 0),
      );
      const endsDate = new Date(startsDate.getTime() + totalDuration * 60_000);

      const blockRes = await tx.query<{ cnt: string }>(
        `SELECT COUNT(*)::text AS cnt
         FROM blocked_intervals
         WHERE company_id = $1 AND starts_at < $2 AND ends_at > $3`,
        [company.id, endsDate.toISOString(), startsDate.toISOString()],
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
           AND (
             status = 'confirmed'
             OR (status = 'pending' AND created_at > NOW() - INTERVAL '30 minutes')
           )
           AND starts_at < $2
           AND ends_at > $3`,
        [company.id, endsDate.toISOString(), startsDate.toISOString()],
      );
      if (Number(overlapRes.rows[0]?.cnt || 0) >= company.boxes_count) {
        throw new ConflictException(
          'Все боксы студии на это время уже заняты. Пожалуйста, выберите другой слот.',
        );
      }

      const publicCode = `${company.slug
        .replace(/[^a-z0-9]/g, '')
        .slice(0, 2)
        .toUpperCase()}-${crypto.randomInt(1000, 9999)}`;

      const bookingId = crypto.randomUUID();
      const insertRes = await tx.query(
        `INSERT INTO bookings (
          id, company_id, public_code, client_name, client_phone,
          car_make, car_model, body_class, segment_class,
          services_snapshot, total_price_from, total_duration_minutes,
          starts_at, ends_at, status, source, comment, idempotency_key, client_ip
        ) VALUES (
          $1, $2, $3, $4, $5,
          $6, $7, $8, $9,
          $10::jsonb, $11, $12,
          $13, $14, 'pending', 'online', $15, $16, $17
        ) RETURNING ${PUBLIC_BOOKING_COLUMNS}`,
        [
          bookingId,
          company.id,
          publicCode,
          cleanName,
          sanitizeText(params.clientPhone, 28),
          sanitizeText(params.carMake || 'Авто', 60) || 'Авто',
          sanitizeText(params.carModel || '', 60),
          bodyClass,
          segmentClass,
          JSON.stringify(snapshot),
          totalPrice,
          totalDuration,
          startsDate.toISOString(),
          endsDate.toISOString(),
          sanitizeText(params.comment || '', 400),
          cleanIdemKey,
          params.clientIp || null,
        ],
      );

      return insertRes.rows[0];
    });
  }
}
