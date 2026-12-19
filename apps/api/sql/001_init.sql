-- ============================================================================
-- DETAILING PWA — POSTGRESQL 16 PRODUCTION SCHEMA
-- Stack: TypeScript / NestJS / Next.js / PostgreSQL
-- Best Practices Applied:
--   - Timezone-aware TIMESTAMPTZ everywhere
--   - Explicit indexes on all Foreign Key columns
--   - Strict CHECK constraints on prices, durations, weekdays, statuses
--   - Multi-tenant isolation by company_id on every operational table
-- ============================================================================

CREATE TABLE IF NOT EXISTS companies (
  id UUID PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  name TEXT NOT NULL CHECK (char_length(trim(name)) > 0),
  description TEXT NOT NULL DEFAULT '',
  address TEXT NOT NULL DEFAULT '',
  whatsapp_number TEXT NOT NULL CHECK (char_length(trim(whatsapp_number)) >= 10),
  gis_url TEXT,
  map_url TEXT,
  logo_url TEXT,
  logo_style TEXT NOT NULL DEFAULT 'plain' CHECK (logo_style IN ('plain', 'plate', 'invert')),
  hero_image TEXT,
  primary_color TEXT NOT NULL DEFAULT '#22C55E' CHECK (primary_color ~ '^#[0-9A-Fa-f]{6}$'),
  accent_color TEXT NOT NULL DEFAULT '#4ADE80' CHECK (accent_color ~ '^#[0-9A-Fa-f]{6}$'),
  boxes_count INTEGER NOT NULL DEFAULT 2 CHECK (boxes_count BETWEEN 1 AND 20),
  slot_step_minutes INTEGER NOT NULL DEFAULT 60 CHECK (slot_step_minutes IN (15, 30, 60)),
  max_days_ahead INTEGER NOT NULL DEFAULT 14 CHECK (max_days_ahead BETWEEN 1 AND 90),
  facts JSONB NOT NULL DEFAULT '[]'::jsonb,
  pricing_multipliers JSONB NOT NULL DEFAULT '{"body":{"sedan":1.0,"compact_suv":1.15,"large_suv":1.3,"xxl_minivan":1.5},"segment":{"standard":1.0,"premium":1.2}}'::jsonb,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY,
  email TEXT NOT NULL UNIQUE CHECK (position('@' in email) > 1),
  password_hash TEXT NOT NULL,
  full_name TEXT NOT NULL DEFAULT '',
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  failed_login_attempts INTEGER NOT NULL DEFAULT 0,
  locked_until TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS company_memberships (
  id UUID PRIMARY KEY,
  company_id UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role TEXT NOT NULL DEFAULT 'owner' CHECK (role IN ('owner', 'admin')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT company_memberships_unique UNIQUE (company_id, user_id)
);

CREATE INDEX IF NOT EXISTS company_memberships_company_id_idx ON company_memberships (company_id);
CREATE INDEX IF NOT EXISTS company_memberships_user_id_idx ON company_memberships (user_id);

CREATE TABLE IF NOT EXISTS services (
  id UUID PRIMARY KEY,
  company_id UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  name TEXT NOT NULL CHECK (char_length(trim(name)) > 0),
  description TEXT NOT NULL DEFAULT '',
  price_from INTEGER NOT NULL CHECK (price_from >= 0 AND price_from <= 50000000),
  duration_minutes INTEGER NOT NULL CHECK (duration_minutes >= 15 AND duration_minutes <= 1440),
  is_fixed BOOLEAN NOT NULL DEFAULT FALSE,
  sort_order INTEGER NOT NULL DEFAULT 0,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS services_company_id_sort_idx ON services (company_id, active, sort_order);

CREATE TABLE IF NOT EXISTS gallery_photos (
  id UUID PRIMARY KEY,
  company_id UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  image_url TEXT NOT NULL CHECK (char_length(trim(image_url)) > 0),
  caption TEXT NOT NULL DEFAULT '',
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS gallery_photos_company_id_sort_idx ON gallery_photos (company_id, sort_order);

CREATE TABLE IF NOT EXISTS weekly_schedules (
  id UUID PRIMARY KEY,
  company_id UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  weekday SMALLINT NOT NULL CHECK (weekday BETWEEN 0 AND 6),
  is_working BOOLEAN NOT NULL DEFAULT TRUE,
  opening_time TEXT NOT NULL DEFAULT '09:00' CHECK (opening_time ~ '^[0-2][0-9]:[0-5][0-9]$'),
  closing_time TEXT NOT NULL DEFAULT '20:00' CHECK (closing_time ~ '^[0-2][0-9]:[0-5][0-9]$'),
  CONSTRAINT weekly_schedules_company_weekday_unique UNIQUE (company_id, weekday)
);

CREATE INDEX IF NOT EXISTS weekly_schedules_company_id_idx ON weekly_schedules (company_id);

CREATE TABLE IF NOT EXISTS blocked_intervals (
  id UUID PRIMARY KEY,
  company_id UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  starts_at TIMESTAMPTZ NOT NULL,
  ends_at TIMESTAMPTZ NOT NULL,
  reason TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT blocked_intervals_range_check CHECK (ends_at > starts_at)
);

CREATE INDEX IF NOT EXISTS blocked_intervals_company_range_idx ON blocked_intervals (company_id, starts_at, ends_at);

CREATE TABLE IF NOT EXISTS bookings (
  id UUID PRIMARY KEY,
  company_id UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  public_code TEXT NOT NULL,
  client_name TEXT NOT NULL CHECK (char_length(trim(client_name)) BETWEEN 1 AND 120),
  client_phone TEXT NOT NULL CHECK (char_length(trim(client_phone)) BETWEEN 10 AND 30),
  car_make TEXT NOT NULL DEFAULT 'Авто' CHECK (char_length(car_make) <= 80),
  car_model TEXT NOT NULL DEFAULT '' CHECK (char_length(car_model) <= 80),
  body_class TEXT NOT NULL DEFAULT 'sedan' CHECK (body_class IN ('sedan', 'compact_suv', 'large_suv', 'xxl_minivan')),
  segment_class TEXT NOT NULL DEFAULT 'standard' CHECK (segment_class IN ('standard', 'premium')),
  services_snapshot JSONB NOT NULL DEFAULT '[]'::jsonb,
  total_price_from INTEGER NOT NULL CHECK (total_price_from >= 0),
  total_duration_minutes INTEGER NOT NULL CHECK (total_duration_minutes BETWEEN 15 AND 1440),
  starts_at TIMESTAMPTZ NOT NULL,
  ends_at TIMESTAMPTZ NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'confirmed', 'completed', 'cancelled')),
  source TEXT NOT NULL DEFAULT 'online' CHECK (source IN ('online', 'manual')),
  comment TEXT NOT NULL DEFAULT '' CHECK (char_length(comment) <= 500),
  idempotency_key TEXT,
  client_ip TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT bookings_range_check CHECK (ends_at > starts_at),
  CONSTRAINT bookings_company_public_code_unique UNIQUE (company_id, public_code),
  CONSTRAINT bookings_company_idempotency_unique UNIQUE (company_id, idempotency_key)
);

CREATE INDEX IF NOT EXISTS bookings_company_starts_idx ON bookings (company_id, starts_at DESC);
CREATE INDEX IF NOT EXISTS bookings_company_active_range_idx
  ON bookings (company_id, starts_at, ends_at)
  WHERE status IN ('pending', 'confirmed');
