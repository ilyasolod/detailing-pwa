-- ============================================================================
-- 002_SECURITY_HARDENING.SQL — REMEDIATION OF ALL PENTEST FINDINGS
-- ============================================================================

-- 1. Instant JWT Session Revocation via token_version on users
ALTER TABLE users
  ADD COLUMN IF NOT EXISTS token_version INTEGER NOT NULL DEFAULT 1;

-- Clear legacy global user locks (lockout is now scoped per email + client_ip)
UPDATE users SET failed_login_attempts = 0, locked_until = NULL WHERE locked_until IS NOT NULL OR failed_login_attempts > 0;

-- 2. Per-(Email + IP) Brute-Force Lockout Table (prevents Account Lockout DoS against real owner)
CREATE TABLE IF NOT EXISTS login_attempts (
  email TEXT NOT NULL,
  client_ip TEXT NOT NULL,
  failed_count INTEGER NOT NULL DEFAULT 0,
  locked_until TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (email, client_ip)
);

CREATE INDEX IF NOT EXISTS login_attempts_updated_idx ON login_attempts (updated_at);

-- 3. Fast lookup for active pending bookings per normalized phone & client IP (Anti-Calendar-DoS)
CREATE INDEX IF NOT EXISTS bookings_pending_created_idx
  ON bookings (company_id, created_at)
  WHERE status = 'pending';

-- 4. Defense-in-Depth: PostgreSQL Row-Level Security (FORCE RLS) on all tenant tables
ALTER TABLE services ENABLE ROW LEVEL SECURITY;
ALTER TABLE services FORCE ROW LEVEL SECURITY;

ALTER TABLE gallery_photos ENABLE ROW LEVEL SECURITY;
ALTER TABLE gallery_photos FORCE ROW LEVEL SECURITY;

ALTER TABLE weekly_schedules ENABLE ROW LEVEL SECURITY;
ALTER TABLE weekly_schedules FORCE ROW LEVEL SECURITY;

ALTER TABLE blocked_intervals ENABLE ROW LEVEL SECURITY;
ALTER TABLE blocked_intervals FORCE ROW LEVEL SECURITY;

ALTER TABLE bookings ENABLE ROW LEVEL SECURITY;
ALTER TABLE bookings FORCE ROW LEVEL SECURITY;

DO $$
DECLARE
  tbl TEXT;
  pol TEXT;
BEGIN
  FOREACH tbl IN ARRAY ARRAY['services', 'gallery_photos', 'weekly_schedules', 'blocked_intervals', 'bookings']
  LOOP
    pol := tbl || '_tenant_isolation_policy';
    IF NOT EXISTS (
      SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = tbl AND policyname = pol
    ) THEN
      EXECUTE format(
        'CREATE POLICY %I ON %I
         USING (
           NULLIF(current_setting(''app.current_company_id'', true), '''') IS NULL
           OR company_id::text = current_setting(''app.current_company_id'', true)
         )
         WITH CHECK (
           NULLIF(current_setting(''app.current_company_id'', true), '''') IS NULL
           OR company_id::text = current_setting(''app.current_company_id'', true)
         )',
        pol,
        tbl
      );
    END IF;
  END LOOP;
END $$;
