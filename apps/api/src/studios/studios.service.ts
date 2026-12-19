import {
  BadRequestException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { DatabaseService } from '../database/database.service';

export const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function normalizeSlug(raw: string): string {
  let decoded = raw || '';
  try {
    decoded = decodeURIComponent(decoded);
  } catch {
    // Некорректный percent-encoding не должен ронять сервер (500)
  }
  decoded = decoded.trim().toLowerCase();
  if (decoded === 'штаб' || decoded === 'shtab-detailing') return 'shtab';
  if (decoded === 'boston' || decoded === 'boston detailing')
    return 'boston-detailing';
  if (decoded === '303' || decoded === '303 detailing') return '303-detailing';
  return decoded
    .replace(/[\s_]+/g, '-')
    .replace(/[^a-z0-9-]/g, '')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
}

@Injectable()
export class StudiosService {
  constructor(@Inject(DatabaseService) private readonly db: DatabaseService) {}

  async listPublicStudios() {
    const res = await this.db.query(
      `SELECT
         id, slug, name, description, address, whatsapp_number,
         logo_url, logo_style, hero_image, primary_color, accent_color,
         boxes_count, facts
       FROM companies
       WHERE active = TRUE
       ORDER BY name ASC`,
    );
    return res.rows;
  }

  async getPublicStudioBySlug(rawSlug: string) {
    const slug = normalizeSlug(rawSlug);
    if (!slug) {
      throw new NotFoundException('Детейлинг-центр не найден');
    }

    const compRes = await this.db.query(
      `SELECT
         id, slug, name, description, address, whatsapp_number, gis_url, map_url,
         logo_url, logo_style, hero_image, primary_color, accent_color,
         boxes_count, slot_step_minutes, max_days_ahead, facts, pricing_multipliers, active
       FROM companies
       WHERE slug = $1 AND active = TRUE`,
      [slug],
    );

    const company = compRes.rows[0];
    if (!company) {
      throw new NotFoundException(`Детейлинг-центр «${rawSlug}» не найден`);
    }

    const { servicesRes, photosRes, schedRes } = await this.db.withTenant(
      company.id,
      async (tx) => {
        const servicesRes = await tx.query(
          `SELECT id, company_id, name, description, price_from, duration_minutes, is_fixed, sort_order, active
           FROM services
           WHERE company_id = $1 AND active = TRUE
           ORDER BY sort_order ASC, created_at ASC`,
          [company.id],
        );
        const photosRes = await tx.query(
          `SELECT id, company_id, image_url, caption, sort_order
           FROM gallery_photos
           WHERE company_id = $1
           ORDER BY sort_order ASC, created_at ASC`,
          [company.id],
        );
        const schedRes = await tx.query(
          `SELECT id, company_id, weekday, is_working, opening_time, closing_time
           FROM weekly_schedules
           WHERE company_id = $1
           ORDER BY weekday ASC`,
          [company.id],
        );
        return { servicesRes, photosRes, schedRes };
      },
    );

    return {
      canonicalSlug: company.slug,
      company: this.formatCompany(company),
      services: servicesRes.rows,
      gallery_photos: photosRes.rows,
      weekly_schedule: schedRes.rows,
    };
  }

  async getAvailableSlots(params: {
    rawSlug: string;
    dateStr: string;
    serviceIds: string[];
  }) {
    const slug = normalizeSlug(params.rawSlug);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(params.dateStr || '')) {
      throw new BadRequestException(
        'Некорректный формат даты (ожидается YYYY-MM-DD)',
      );
    }
    const [yearNum, monthNum, dayNum] = params.dateStr.split('-').map(Number);
    const calendarCheck = new Date(
      Date.UTC(yearNum!, monthNum! - 1, dayNum!),
    );
    if (
      calendarCheck.getUTCFullYear() !== yearNum ||
      calendarCheck.getUTCMonth() !== monthNum! - 1 ||
      calendarCheck.getUTCDate() !== dayNum
    ) {
      throw new BadRequestException('Некорректная календарная дата');
    }

    const compRes = await this.db.query(
      `SELECT id, boxes_count, slot_step_minutes, max_days_ahead
       FROM companies
       WHERE slug = $1 AND active = TRUE`,
      [slug],
    );
    const company = compRes.rows[0];
    if (!company) {
      throw new NotFoundException('Студия не найдена');
    }

    const dayStart = new Date(`${params.dateStr}T00:00:00+05:00`);
    const dayEnd = new Date(`${params.dateStr}T23:59:59+05:00`);
    const almatyNoon = new Date(`${params.dateStr}T12:00:00+05:00`);
    const almatyWeekday = new Date(
      almatyNoon.getTime() + 5 * 3600_000,
    ).getUTCDay();

    const cleanIds = (params.serviceIds || []).filter((id) =>
      UUID_PATTERN.test(id),
    );

    const { durationMinutes, sched, blocksRes, bookingsRes } =
      await this.db.withTenant(company.id, async (tx) => {
        let durationMinutes = 60;
        if (cleanIds.length > 0) {
          const srvRes = await tx.query<{ total_dur: string }>(
            `SELECT COALESCE(SUM(duration_minutes), 60)::text AS total_dur
             FROM services
             WHERE company_id = $1 AND active = TRUE AND id = ANY($2::uuid[])`,
            [company.id, cleanIds],
          );
          durationMinutes = Math.max(
            15,
            Number(srvRes.rows[0]?.total_dur || 60),
          );
        }

        const schedRes = await tx.query<{
          is_working: boolean;
          opening_time: string;
          closing_time: string;
        }>(
          `SELECT is_working, opening_time, closing_time
           FROM weekly_schedules
           WHERE company_id = $1 AND weekday = $2`,
          [company.id, almatyWeekday],
        );

        // Anti-Calendar-DoS: only confirmed bookings OR fresh pending bookings (< 30 min old) hold boxes!
        const blocksRes = await tx.query<{ starts_at: string; ends_at: string }>(
          `SELECT starts_at, ends_at
           FROM blocked_intervals
           WHERE company_id = $1 AND ends_at > $2 AND starts_at < $3`,
          [company.id, dayStart.toISOString(), dayEnd.toISOString()],
        );
        const bookingsRes = await tx.query<{
          starts_at: string;
          ends_at: string;
        }>(
          `SELECT starts_at, ends_at
           FROM bookings
           WHERE company_id = $1
             AND (
               status = 'confirmed'
               OR (status = 'pending' AND created_at > NOW() - INTERVAL '30 minutes')
             )
             AND ends_at > $2
             AND starts_at < $3`,
          [company.id, dayStart.toISOString(), dayEnd.toISOString()],
        );

        return {
          durationMinutes,
          sched: schedRes.rows[0],
          blocksRes,
          bookingsRes,
        };
      });

    if (!sched || !sched.is_working) {
      return {
        slots: [],
        durationMinutes,
        boxesCount: company.boxes_count,
        message: 'Выходной день',
      };
    }

    const openTime = new Date(
      `${params.dateStr}T${sched.opening_time}:00+05:00`,
    ).getTime();
    const closeTime = new Date(
      `${params.dateStr}T${sched.closing_time}:00+05:00`,
    ).getTime();
    const stepMs = (company.slot_step_minutes || 60) * 60_000;
    const durMs = durationMinutes * 60_000;
    const nowWithBuffer = Date.now() + 15 * 60_000;

    const slots: Array<{
      starts_at: string;
      ends_at: string;
      formatted_time: string;
      free_boxes: number;
    }> = [];

    for (let t = openTime; t + durMs <= closeTime; t += stepMs) {
      if (t < nowWithBuffer) continue;
      const slotEnd = t + durMs;

      const isBlocked = blocksRes.rows.some((b) => {
        const bs = new Date(b.starts_at).getTime();
        const be = new Date(b.ends_at).getTime();
        return bs < slotEnd && be > t;
      });
      if (isBlocked) continue;

      const overlappingCount = bookingsRes.rows.filter((bk) => {
        const bs = new Date(bk.starts_at).getTime();
        const be = new Date(bk.ends_at).getTime();
        return bs < slotEnd && be > t;
      }).length;

      const freeBoxes = company.boxes_count - overlappingCount;
      if (freeBoxes > 0) {
        const almatyTime = new Date(t + 5 * 3600_000);
        const hh = String(almatyTime.getUTCHours()).padStart(2, '0');
        const mm = String(almatyTime.getUTCMinutes()).padStart(2, '0');
        slots.push({
          starts_at: new Date(t).toISOString(),
          ends_at: new Date(slotEnd).toISOString(),
          formatted_time: `${hh}:${mm}`,
          free_boxes: freeBoxes,
        });
      }
    }

    return {
      slots,
      durationMinutes,
      boxesCount: company.boxes_count,
      message:
        slots.length === 0 ? 'Все боксы заняты на выбранную дату' : null,
    };
  }

  formatCompany(row: any) {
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
      boxes_count: row.boxes_count,
      slot_step_minutes: row.slot_step_minutes,
      max_days_ahead: row.max_days_ahead,
      facts: row.facts || [],
      pricing_multipliers: row.pricing_multipliers || {
        body: {
          sedan: 1.0,
          compact_suv: 1.15,
          large_suv: 1.3,
          xxl_minivan: 1.5,
        },
        segment: { standard: 1.0, premium: 1.2 },
      },
      design_settings: {
        primary_color: row.primary_color,
        accent_color: row.accent_color,
        hero_image: row.hero_image,
        logo_style: row.logo_style,
      },
      active: row.active,
    };
  }
}
