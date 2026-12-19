-- ============================================================================
-- 009_lockdown_legacy_anon.sql — Final fail-closed lockdown for legacy Supabase
-- ============================================================================
-- Идемпотентно закрывает остаточные публичные SELECT-политики из 002_rls.sql
-- (дублирует 005_tenant_security.sql для защиты от неполного порядка миграций)
-- и отзывает у роли anon прямые права на таблицы public.
--
-- Публичные страницы legacy-приложения читают данные только через
-- SECURITY DEFINER RPC (get_company_by_slug, get_available_slots, create_booking),
-- поэтому отзыв табличных прав у anon не ломает публичный сайт и запись.
-- Права authenticated/service_role и владельцев таблиц не затрагиваются.
-- ============================================================================

BEGIN;

-- 1. Удаляем все публичные политики чтения (anon/authenticated) с USING (true)
DROP POLICY IF EXISTS companies_select_public ON public.companies;
DROP POLICY IF EXISTS services_select_public ON public.services;
DROP POLICY IF EXISTS gallery_select_public ON public.gallery_photos;
DROP POLICY IF EXISTS weekly_schedule_select_public ON public.weekly_schedule;
DROP POLICY IF EXISTS schedule_breaks_select_public ON public.schedule_breaks;

-- 2. Defense-in-depth: anon не может обращаться к таблицам напрямую через PostgREST.
--    RPC-функции выполняются как SECURITY DEFINER (владелец) и остаются доступны.
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM anon;
REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM anon;

-- 3. Новые таблицы в public по умолчанию также не получают прав у anon
ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON TABLES FROM anon;
ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON SEQUENCES FROM anon;

COMMIT;
