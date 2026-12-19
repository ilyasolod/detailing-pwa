import { Inject, Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common';
import * as bcrypt from 'bcryptjs';
import * as crypto from 'node:crypto';
import { DatabaseService } from './database.service';

interface StudioSeedConfig {
  id: string;
  slug: string;
  name: string;
  description: string;
  address: string;
  whatsappNumber: string;
  gisUrl: string;
  logoUrl: string;
  logoStyle: 'plain' | 'plate' | 'invert';
  heroImage: string;
  primaryColor: string;
  accentColor: string;
  boxesCount: number;
  slotStepMinutes: number;
  maxDaysAhead: number;
  ownerEmail: string;
  ownerPasswordPlain: string;
  ownerName: string;
  facts: Array<{ label: string; value: string }>;
  services: Array<{
    name: string;
    description: string;
    priceFrom: number;
    durationMinutes: number;
    isFixed?: boolean;
  }>;
  photos: string[];
  schedule: { openTime: string; closeTime: string };
}

function deterministicUuid(seed: string): string {
  const hash = crypto.createHash('sha256').update(seed).digest('hex');
  return [
    hash.slice(0, 8),
    hash.slice(8, 12),
    '4' + hash.slice(13, 16),
    'a' + hash.slice(17, 20),
    hash.slice(20, 32),
  ].join('-');
}

const THREE_STUDIOS: StudioSeedConfig[] = [
  {
    id: deterministicUuid('company:boston-detailing'),
    slug: 'boston-detailing',
    name: 'Boston detailing',
    description:
      'Профессиональный детейлинг, тонирование, бронепленка и ремонт автостекол в Алматы',
    address: 'г. Алматы, ул. Гоголя, 184',
    whatsappNumber: '77777777777',
    gisUrl: 'https://2gis.kz/almaty/firm/70000001088451877',
    logoUrl: '/clients/boston-detailing/logo.webp',
    logoStyle: 'plain',
    heroImage: '/clients/boston-detailing/photos/hero.webp',
    // Forest / Emerald green matching Boston detailing official logo
    primaryColor: '#22C55E',
    accentColor: '#4ADE80',
    boxesCount: 2,
    slotStepMinutes: 60,
    maxDaysAhead: 14,
    ownerEmail: 'owner@boston-detailing.kz',
    ownerPasswordPlain: 'Boston#2026!',
    ownerName: 'Владелец Boston detailing',
    facts: [
      { label: 'Тонировка', value: 'SunTek / LLumar' },
      { label: 'Стекла', value: 'Ремонт трещин' },
      { label: 'Опыт', value: 'Более 7 лет' },
    ],
    schedule: { openTime: '09:00', closeTime: '20:00' },
    services: [
      {
        name: 'Атермальное и евротонирование стёкол',
        priceFrom: 25000,
        durationMinutes: 120,
        description:
          'Оригинальные пленки SunTek и LLumar: надежная защита салона от перегрева и выгорания.',
      },
      {
        name: 'Оклейка зон риска бронепленкой',
        priceFrom: 270000,
        durationMinutes: 360,
        description:
          'Полиуретановая броня на бампер, капот, оптику и зеркала с эффектом самозатягивания.',
      },
      {
        name: 'Восстановительная полировка кузова',
        priceFrom: 55000,
        durationMinutes: 240,
        description:
          'Удаление микроцарапин, восстановление глубокого сияния ЛКП и гладкости поверхности.',
      },
      {
        name: 'Комплексная детейлинг-химчистка салона',
        priceFrom: 38000,
        durationMinutes: 300,
        description:
          'Глубокая очистка паром, чистка ковролина и потолка, защитный кондиционер для кожи.',
      },
      {
        name: 'Ремонт сколов и трещин автостекол',
        priceFrom: 15000,
        durationMinutes: 60,
        isFixed: true,
        description:
          'Полимерная заливка и полимеризация под УФ-лучами, предотвращение распространения трещины.',
      },
    ],
    photos: [
      '/clients/boston-detailing/photos/car-1.webp',
      '/clients/boston-detailing/photos/car-2.webp',
      '/clients/boston-detailing/photos/car-3.webp',
      '/clients/boston-detailing/photos/car-4.webp',
      '/clients/boston-detailing/photos/car-5.webp',
    ],
  },
  {
    id: deterministicUuid('company:303-detailing'),
    slug: '303-detailing',
    name: '303 Detailing',
    description:
      'Премиальный детейлинг, восстановительная полировка и защита кузова в Алматы',
    address: 'г. Алматы, проспект Абая, 44/2',
    whatsappNumber: '77777777777',
    gisUrl: 'https://2gis.kz/almaty/firm/70000001053457195',
    logoUrl: '/clients/303-detailing/logo.webp',
    logoStyle: 'plain',
    heroImage: '/clients/303-detailing/photos/hero.webp',
    // Crimson racing red matching 303 Detailing official logo
    primaryColor: '#EF4444',
    accentColor: '#F87171',
    boxesCount: 2,
    slotStepMinutes: 30,
    maxDaysAhead: 30,
    ownerEmail: 'owner@303-detailing.kz',
    ownerPasswordPlain: 'Detail303#2026!',
    ownerName: 'Владелец 303 Detailing',
    facts: [
      { label: 'Автохимия', value: 'Премиум составы' },
      { label: 'Защита ЛКП', value: 'Гарантия качества' },
      { label: 'Команда', value: 'Опытные мастера' },
    ],
    schedule: { openTime: '09:00', closeTime: '21:00' },
    services: [
      {
        name: '3-фазная детейлинг-мойка',
        priceFrom: 12000,
        durationMinutes: 60,
        description:
          'Деликатная мойка кузова составами премиум-класса, очистка дисков, сушка турбосушкой и кондиционер шин.',
      },
      {
        name: 'Глубокая химчистка салона',
        priceFrom: 50000,
        durationMinutes: 240,
        description:
          'Полная химчистка всех элементов интерьера с разбором, обработка паром, консервация кожи и озонирование.',
      },
      {
        name: 'Восстановительная полировка кузова',
        priceFrom: 45000,
        durationMinutes: 180,
        description:
          'Устранение мелких царапин, паутинки и потертостей, придание глубокого глянцевого блеска ЛКП.',
      },
      {
        name: 'Керамическая защита кузова (2 слоя)',
        priceFrom: 80000,
        durationMinutes: 180,
        description:
          'Нанесение нанокерамического состава для максимального гидрофоба, защиты от реагентов и УФ-лучей.',
      },
      {
        name: 'Антигравийная бронепленка (PPF)',
        priceFrom: 150000,
        durationMinutes: 300,
        description:
          'Оклейка зон риска или кузова полиуретановой пленкой премиум-класса с эффектом самозаживления.',
      },
      {
        name: 'Антидождь на все стекла',
        priceFrom: 15000,
        durationMinutes: 60,
        isFixed: true,
        description:
          'Гидрофобное покрытие лобового и боковых стекол для безопасной езды в дождь и легкой очистки от наледи.',
      },
    ],
    photos: [
      '/clients/303-detailing/photos/car-1.webp',
      '/clients/303-detailing/photos/car-2.webp',
      '/clients/303-detailing/photos/car-3.webp',
      '/clients/303-detailing/photos/car-4.webp',
      '/clients/303-detailing/photos/car-5.webp',
    ],
  },
  {
    id: deterministicUuid('company:shtab'),
    slug: 'shtab',
    name: 'Штаб',
    description:
      'Детейлинг-центр Штаб: нанокерамика, полировка и оклейка полиуретановой плёнкой в Алматы',
    address: 'г. Алматы, ул. Каныша Сатпаева, 30а к4',
    whatsappNumber: '77777777777',
    gisUrl: 'https://2gis.kz/almaty/search/%D0%A8%D1%82%D0%B0%D0%B1%20%D0%B4%D0%B5%D1%82%D0%B5%D0%B9%D0%BB%D0%B8%D0%BD%D0%B3',
    logoUrl: '/clients/shtab/logo.webp',
    logoStyle: 'plain',
    heroImage: '/clients/shtab/photos/hero.webp',
    // Architectural Platinum / Pure White matching Штаб official monochrome logo
    primaryColor: '#F4F4F5',
    accentColor: '#FFFFFF',
    boxesCount: 2,
    slotStepMinutes: 60,
    maxDaysAhead: 14,
    ownerEmail: 'owner@shtab.kz',
    ownerPasswordPlain: 'Shtab#2026!',
    ownerName: 'Владелец Штаб',
    facts: [
      { label: 'Оборудование', value: 'Rupes / BigFoot' },
      { label: 'Автохимия', value: 'Koch Chemie / Gyeon' },
      { label: 'Гарантия', value: 'На все работы' },
    ],
    schedule: { openTime: '09:00', closeTime: '20:00' },
    services: [
      {
        name: '3-фазная детейлинг-мойка кузова',
        priceFrom: 12000,
        durationMinutes: 60,
        description:
          'Бесконтактная фаза, ручная мойка шампунем с нейтральным pH, сушка турбосушкой.',
      },
      {
        name: 'Восстановительная полировка кузова',
        priceFrom: 50000,
        durationMinutes: 240,
        description:
          'Устранение царапин, паутинки и голограмм профессиональными пастами Rupes.',
      },
      {
        name: 'Нанокерамическая защита 9H (2 слоя)',
        priceFrom: 70000,
        durationMinutes: 300,
        description:
          'Глубокий зеркальный блеск, супергидрофобный эффект и защита от реагентов.',
      },
      {
        name: 'Оклейка зон риска полиуретаном (PPF)',
        priceFrom: 240000,
        durationMinutes: 360,
        description:
          'Бронирование капота, бампера, оптики и зеркал полиуретановой плёнкой 200 микрон.',
      },
      {
        name: 'Глубокая химчистка салона с озонированием',
        priceFrom: 38000,
        durationMinutes: 300,
        description:
          'Тщательная чистка кожи, текстиля, торнадор и антибактериальная обработка.',
      },
    ],
    photos: [
      '/clients/shtab/photos/car-1.webp',
      '/clients/shtab/photos/car-2.webp',
      '/clients/shtab/photos/car-3.webp',
      '/clients/shtab/photos/car-4.webp',
      '/clients/shtab/photos/car-5.webp',
    ],
  },
];

@Injectable()
export class SeedService implements OnApplicationBootstrap {
  private readonly logger = new Logger(SeedService.name);

  constructor(@Inject(DatabaseService) private readonly db: DatabaseService) {}

  async onApplicationBootstrap(): Promise<void> {
    if (process.env.SKIP_SEED === 'true') return;

    // Fail-closed: never create demo owner accounts with known passwords in production.
    // Demo stand may explicitly opt in with ALLOW_DEMO_SEED=true and env-provided passwords.
    if (
      process.env.NODE_ENV === 'production' &&
      process.env.ALLOW_DEMO_SEED !== 'true'
    ) {
      this.logger.warn(
        'Demo seeding disabled in production (set ALLOW_DEMO_SEED=true only for demo stand with SEED_OWNER_PASSWORD_* overrides).',
      );
      return;
    }

    for (const studio of THREE_STUDIOS) {
      await this.seedStudio(studio);
    }
    this.logger.log(
      `Verified 3 multi-tenant detailing centers in PostgreSQL (${this.db.getEngineMode()})`,
    );
  }

  private async seedStudio(studio: StudioSeedConfig): Promise<void> {
    const envPasswordKey = `SEED_OWNER_PASSWORD_${studio.slug
      .replace(/[^a-z0-9]+/gi, '_')
      .toUpperCase()}`;
    const envPassword = process.env[envPasswordKey]?.trim();
    if (process.env.NODE_ENV === 'production' && !envPassword) {
      this.logger.warn(
        `Skipping demo studio "${studio.slug}": set ${envPasswordKey} to override the built-in demo password.`,
      );
      return;
    }
    const passwordHash = await bcrypt.hash(
      envPassword || studio.ownerPasswordPlain,
      10,
    );
    const userId = deterministicUuid(`user:${studio.ownerEmail}`);
    const membershipId = deterministicUuid(`membership:${studio.slug}:${studio.ownerEmail}`);

    await this.db.transaction(async (tx) => {
      // 1. Upsert company
      await tx.query(
        `INSERT INTO companies (
          id, slug, name, description, address, whatsapp_number, gis_url,
          logo_url, logo_style, hero_image, primary_color, accent_color,
          boxes_count, slot_step_minutes, max_days_ahead, facts, active
        ) VALUES (
          $1, $2, $3, $4, $5, $6, $7,
          $8, $9, $10, $11, $12,
          $13, $14, $15, $16::jsonb, TRUE
        )
        ON CONFLICT (slug) DO UPDATE SET
          name = EXCLUDED.name,
          description = EXCLUDED.description,
          address = EXCLUDED.address,
          whatsapp_number = EXCLUDED.whatsapp_number,
          gis_url = EXCLUDED.gis_url,
          logo_url = EXCLUDED.logo_url,
          hero_image = EXCLUDED.hero_image`,
        [
          studio.id,
          studio.slug,
          studio.name,
          studio.description,
          studio.address,
          studio.whatsappNumber,
          studio.gisUrl,
          studio.logoUrl,
          studio.logoStyle,
          studio.heroImage,
          studio.primaryColor,
          studio.accentColor,
          studio.boxesCount,
          studio.slotStepMinutes,
          studio.maxDaysAhead,
          JSON.stringify(studio.facts),
        ],
      );

      const companyRow = await tx.query<{ id: string }>(
        `SELECT id FROM companies WHERE slug = $1`,
        [studio.slug],
      );
      const companyId = companyRow.rows[0]!.id;

      // Scope this transaction to the seeded company (required for strict RLS)
      await tx.query(
        `SELECT set_config('app.current_company_id', $1, true)`,
        [companyId],
      );

      // 2. Upsert owner account (only sets initial password on first insert)
      await tx.query(
        `INSERT INTO users (id, email, password_hash, full_name, is_active)
         VALUES ($1, $2, $3, $4, TRUE)
         ON CONFLICT (email) DO NOTHING`,
        [userId, studio.ownerEmail.toLowerCase(), passwordHash, studio.ownerName],
      );

      const userRow = await tx.query<{ id: string }>(
        `SELECT id FROM users WHERE email = $1`,
        [studio.ownerEmail.toLowerCase()],
      );
      const actualUserId = userRow.rows[0]!.id;

      // 3. Upsert strict company membership
      await tx.query(
        `INSERT INTO company_memberships (id, company_id, user_id, role)
         VALUES ($1, $2, $3, 'owner')
         ON CONFLICT (company_id, user_id) DO NOTHING`,
        [membershipId, companyId, actualUserId],
      );

      // 4. Seed services if empty
      const srvCount = await tx.query<{ cnt: string }>(
        `SELECT COUNT(*)::text AS cnt FROM services WHERE company_id = $1`,
        [companyId],
      );
      if (Number(srvCount.rows[0]?.cnt || 0) === 0) {
        for (let i = 0; i < studio.services.length; i++) {
          const s = studio.services[i]!;
          await tx.query(
            `INSERT INTO services (
              id, company_id, name, description, price_from, duration_minutes, is_fixed, sort_order, active
            ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, TRUE)`,
            [
              deterministicUuid(`service:${studio.slug}:${i}`),
              companyId,
              s.name,
              s.description,
              s.priceFrom,
              s.durationMinutes,
              Boolean(s.isFixed),
              i + 1,
            ],
          );
        }
      }

      // 5. Seed gallery photos if empty
      const photoCount = await tx.query<{ cnt: string }>(
        `SELECT COUNT(*)::text AS cnt FROM gallery_photos WHERE company_id = $1`,
        [companyId],
      );
      if (Number(photoCount.rows[0]?.cnt || 0) === 0) {
        for (let i = 0; i < studio.photos.length; i++) {
          await tx.query(
            `INSERT INTO gallery_photos (id, company_id, image_url, sort_order)
             VALUES ($1, $2, $3, $4)`,
            [
              deterministicUuid(`photo:${studio.slug}:${i}`),
              companyId,
              studio.photos[i]!,
              i + 1,
            ],
          );
        }
      }

      // 6. Seed 7-day weekly schedule if empty
      const schedCount = await tx.query<{ cnt: string }>(
        `SELECT COUNT(*)::text AS cnt FROM weekly_schedules WHERE company_id = $1`,
        [companyId],
      );
      if (Number(schedCount.rows[0]?.cnt || 0) === 0) {
        for (let weekday = 0; weekday <= 6; weekday++) {
          await tx.query(
            `INSERT INTO weekly_schedules (id, company_id, weekday, is_working, opening_time, closing_time)
             VALUES ($1, $2, $3, TRUE, $4, $5)`,
            [
              deterministicUuid(`sched:${studio.slug}:${weekday}`),
              companyId,
              weekday,
              studio.schedule.openTime,
              studio.schedule.closeTime,
            ],
          );
        }
      }

      // 7. Seed 1 realistic initial confirmed booking tomorrow at 10:00 so each studio's dashboard has isolated demo data
      const bookCount = await tx.query<{ cnt: string }>(
        `SELECT COUNT(*)::text AS cnt FROM bookings WHERE company_id = $1`,
        [companyId],
      );
      if (Number(bookCount.rows[0]?.cnt || 0) === 0 && studio.services[0]) {
        const firstSrv = studio.services[0];
        const tomorrow = new Date();
        tomorrow.setDate(tomorrow.getDate() + 1);
        const yyyy = tomorrow.getFullYear();
        const mm = String(tomorrow.getMonth() + 1).padStart(2, '0');
        const dd = String(tomorrow.getDate()).padStart(2, '0');
        const startsIso = `${yyyy}-${mm}-${dd}T10:00:00+05:00`;
        const endsDate = new Date(new Date(startsIso).getTime() + firstSrv.durationMinutes * 60_000);

        const sampleCars: Record<string, { client: string; phone: string; make: string; model: string }> = {
          'boston-detailing': {
            client: 'Ерлан Касымов',
            phone: '+7 701 555 12 34',
            make: 'Li Auto',
            model: 'L9',
          },
          '303-detailing': {
            client: 'Алишер Садыков',
            phone: '+7 707 888 45 67',
            make: 'Porsche',
            model: 'Panamera',
          },
          shtab: {
            client: 'Данияр Нурланов',
            phone: '+7 777 321 98 76',
            make: 'Mercedes-Benz',
            model: 'E63 AMG',
          },
        };
        const sample = sampleCars[studio.slug] || sampleCars['boston-detailing']!;

        await tx.query(
          `INSERT INTO bookings (
            id, company_id, public_code, client_name, client_phone,
            car_make, car_model, body_class, segment_class,
            services_snapshot, total_price_from, total_duration_minutes,
            starts_at, ends_at, status, source, comment
          ) VALUES (
            $1, $2, $3, $4, $5,
            $6, $7, 'large_suv', 'premium',
            $8::jsonb, $9, $10,
            $11, $12, 'confirmed', 'online', 'Предварительная запись клиента'
          )`,
          [
            deterministicUuid(`sample-booking:${studio.slug}:1`),
            companyId,
            `${studio.slug.slice(0, 2).toUpperCase()}-101`,
            sample.client,
            sample.phone,
            sample.make,
            sample.model,
            JSON.stringify([
              {
                name: firstSrv.name,
                price_from: firstSrv.priceFrom,
                duration_minutes: firstSrv.durationMinutes,
              },
            ]),
            firstSrv.priceFrom,
            firstSrv.durationMinutes,
            startsIso,
            endsDate.toISOString(),
          ],
        );
      }
    });
  }
}
