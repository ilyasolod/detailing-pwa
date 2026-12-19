-- ============================================================================
-- 003_STRICT_TENANT_RLS.SQL — Fail-closed Row-Level Security for tenant tables
-- ============================================================================
-- Ранее политики из 002_security_hardening.sql разрешали доступ, если
-- app.current_company_id не задан (fail-open): любой запрос в обход withTenant()
-- видел строки всех студий. Теперь доступ к строкам возможен ТОЛЬКО при
-- совпадении company_id с app.current_company_id (transaction-local),
-- который выставляется в DatabaseService.withTenant().
-- ============================================================================

DO $$
DECLARE
  tbl TEXT;
  pol TEXT;
BEGIN
  FOREACH tbl IN ARRAY ARRAY['services', 'gallery_photos', 'weekly_schedules', 'blocked_intervals', 'bookings']
  LOOP
    pol := tbl || '_tenant_isolation_policy';
    EXECUTE format('DROP POLICY IF EXISTS %I ON %I', pol, tbl);
    EXECUTE format(
      'CREATE POLICY %I ON %I
       USING (company_id::text = NULLIF(current_setting(''app.current_company_id'', true), ''''))
       WITH CHECK (company_id::text = NULLIF(current_setting(''app.current_company_id'', true), ''''))',
      pol,
      tbl
    );
  END LOOP;
END $$;
