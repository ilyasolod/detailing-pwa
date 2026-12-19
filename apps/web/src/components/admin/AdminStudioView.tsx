'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  ArrowSquareOut,
  CalendarBlank,
  Car,
  CheckCircle,
  ClipboardText,
  Clock,
  Eye,
  EyeSlash,
  Gear,
  Images,
  Lock,
  PencilSimple,
  Phone,
  Plus,
  ShieldCheck,
  SignOut,
  SpinnerGap,
  Trash,
  User,
  WarningCircle,
  WhatsappLogo,
  Wrench,
  XCircle,
} from '@phosphor-icons/react';
import type {
  AdminDashboardPayload,
  Booking,
  Company,
  Service,
  WeeklyScheduleDay,
} from '@/types/studio';
import { apiFetch, formatDurationHuman } from '@/lib/api';
import { getBrandThemeVars } from '@/lib/theme';

interface AdminStudioViewProps {
  initialCompany: Company;
}

type TabKey = 'bookings' | 'services' | 'portfolio' | 'schedule' | 'settings';

export const AdminStudioView: React.FC<AdminStudioViewProps> = ({
  initialCompany,
}) => {
  const [company, setCompany] = useState<Company>(initialCompany);
  const [checkingAuth, setCheckingAuth] = useState<boolean>(true);
  const [authenticated, setAuthenticated] = useState<boolean>(false);
  const [ownerEmail, setOwnerEmail] = useState<string>('');
  const [tenantMismatchFrom, setTenantMismatchFrom] = useState<string | null>(
    null,
  );

  // Login form state
  const [emailInput, setEmailInput] = useState<string>('');
  const [passwordInput, setPasswordInput] = useState<string>('');
  const [showPassword, setShowPassword] = useState<boolean>(false);
  const [loginLoading, setLoginLoading] = useState<boolean>(false);
  const [loginError, setLoginError] = useState<string | null>(null);

  // Dashboard state
  const [activeTab, setActiveTab] = useState<TabKey>('bookings');
  const [dashLoading, setDashLoading] = useState<boolean>(false);
  const [dashboard, setDashboard] = useState<AdminDashboardPayload | null>(
    null,
  );
  const [toast, setToast] = useState<{
    text: string;
    type: 'success' | 'error';
  } | null>(null);
  const [bookingFilter, setBookingFilter] = useState<
    'all' | 'pending' | 'confirmed' | 'completed' | 'cancelled'
  >('all');

  // Modals & forms
  const [manualModalOpen, setManualModalOpen] = useState(false);
  const [manualForm, setManualForm] = useState({
    clientName: '',
    clientPhone: '+7 ',
    carMake: '',
    carModel: '',
    serviceName: 'Комплексный детейлинг',
    totalPrice: 35000,
    date: new Date().toISOString().slice(0, 10),
    startTime: '11:00',
    endTime: '14:00',
  });

  const [rescheduleTarget, setRescheduleTarget] = useState<Booking | null>(
    null,
  );
  const [rescheduleDate, setRescheduleDate] = useState<string>('');
  const [rescheduleTime, setRescheduleTime] = useState<string>('12:00');

  const [serviceModalOpen, setServiceModalOpen] = useState(false);
  const [editingService, setEditingService] = useState<Service | null>(null);
  const [serviceForm, setServiceForm] = useState({
    name: '',
    description: '',
    priceFrom: 25000,
    durationMinutes: 120,
    isFixed: false,
    active: true,
  });

  const [newPhotoUrl, setNewPhotoUrl] = useState('');
  const [blockForm, setBlockForm] = useState({
    date: new Date().toISOString().slice(0, 10),
    startTime: '13:00',
    endTime: '15:00',
    reason: 'Технический перерыв / Обслуживание оборудования',
  });

  const [scheduleDraft, setScheduleDraft] = useState<WeeklyScheduleDay[]>([]);
  const [settingsForm, setSettingsForm] = useState({
    name: initialCompany.name,
    description: initialCompany.description,
    address: initialCompany.address,
    whatsappNumber: initialCompany.whatsapp_number,
    primaryColor: initialCompany.design_settings?.primary_color || '#22C55E',
    boxesCount: initialCompany.boxes_count || 2,
  });

  const [loginForm, setLoginForm] = useState({
    currentPassword: '',
    newEmail: '',
  });
  const [loginChangeLoading, setLoginChangeLoading] = useState(false);

  const [pwdForm, setPwdForm] = useState({
    currentPassword: '',
    newPassword: '',
  });
  const [pwdChangeLoading, setPwdChangeLoading] = useState(false);

  const notify = (text: string, type: 'success' | 'error' = 'success') => {
    setToast({ text, type });
    setTimeout(() => setToast(null), 4000);
  };

  const loadDashboard = useCallback(async () => {
    setDashLoading(true);
    try {
      const data = await apiFetch<AdminDashboardPayload>(
        `/api/admin/${encodeURIComponent(company.slug)}/dashboard`,
      );
      setDashboard(data);
      setCompany(data.company);
      setScheduleDraft(data.weekly_schedule);
      setSettingsForm({
        name: data.company.name,
        description: data.company.description,
        address: data.company.address,
        whatsappNumber: data.company.whatsapp_number,
        primaryColor: data.company.design_settings?.primary_color || '#22C55E',
        boxesCount: data.company.boxes_count || 2,
      });
    } catch (err: unknown) {
      notify(
        err instanceof Error ? err.message : 'Ошибка загрузки кабинета',
        'error',
      );
    } finally {
      setDashLoading(false);
    }
  }, [company.slug]);

  useEffect(() => {
    let active = true;
    setCheckingAuth(true);

    apiFetch<{
      authenticated: boolean;
      reason?: string;
      activeCompanySlug?: string;
      user?: { email: string };
    }>(`/api/auth/me?slug=${encodeURIComponent(company.slug)}`)
      .then((res) => {
        if (!active) return;
        if (res.authenticated) {
          setAuthenticated(true);
          setOwnerEmail(res.user?.email || '');
          setTenantMismatchFrom(null);
          loadDashboard();
        } else {
          setAuthenticated(false);
          if (res.reason === 'TENANT_MISMATCH' && res.activeCompanySlug) {
            setTenantMismatchFrom(res.activeCompanySlug);
          }
        }
      })
      .catch(() => {
        if (active) setAuthenticated(false);
      })
      .finally(() => {
        if (active) setCheckingAuth(false);
      });

    return () => {
      active = false;
    };
  }, [company.slug, loadDashboard]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError(null);
    setLoginLoading(true);
    try {
      const res = await apiFetch<{
        authenticated: boolean;
        user: { email: string };
      }>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({
          slug: company.slug,
          email: emailInput.trim(),
          password: passwordInput,
        }),
      });
      setAuthenticated(true);
      setOwnerEmail(res.user.email);
      setTenantMismatchFrom(null);
      setPasswordInput('');
      await loadDashboard();
    } catch (err: unknown) {
      setLoginError(
        err instanceof Error ? err.message : 'Неверный email или пароль',
      );
    } finally {
      setLoginLoading(false);
    }
  };

  const handleLogout = async () => {
    await apiFetch('/api/auth/logout', { method: 'POST' }).catch(() => null);
    setAuthenticated(false);
    setDashboard(null);
    setOwnerEmail('');
  };

  const handleUpdateBookingStatus = async (
    bookingId: string,
    status: 'confirmed' | 'completed' | 'cancelled',
  ) => {
    try {
      await apiFetch(
        `/api/admin/${encodeURIComponent(company.slug)}/bookings/${bookingId}/status`,
        {
          method: 'PATCH',
          body: JSON.stringify({ status }),
        },
      );
      notify('Статус записи обновлён');
      loadDashboard();
    } catch (err: unknown) {
      notify(err instanceof Error ? err.message : 'Ошибка', 'error');
    }
  };

  const handleRescheduleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rescheduleTarget) return;
    try {
      const startsAt = `${rescheduleDate}T${rescheduleTime}:00+05:00`;
      await apiFetch(
        `/api/admin/${encodeURIComponent(company.slug)}/bookings/${rescheduleTarget.id}/reschedule`,
        {
          method: 'PATCH',
          body: JSON.stringify({ startsAt }),
        },
      );
      setRescheduleTarget(null);
      notify('Запись успешно перенесена');
      loadDashboard();
    } catch (err: unknown) {
      notify(err instanceof Error ? err.message : 'Ошибка переноса', 'error');
    }
  };

  const handleManualBookingSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch(
        `/api/admin/${encodeURIComponent(company.slug)}/bookings/manual`,
        {
          method: 'POST',
          body: JSON.stringify({
            clientName: manualForm.clientName,
            clientPhone: manualForm.clientPhone,
            carMake: manualForm.carMake || 'Авто',
            carModel: manualForm.carModel,
            serviceName: manualForm.serviceName,
            totalPrice: Number(manualForm.totalPrice),
            startsAt: `${manualForm.date}T${manualForm.startTime}:00+05:00`,
            endsAt: `${manualForm.date}T${manualForm.endTime}:00+05:00`,
          }),
        },
      );
      setManualModalOpen(false);
      notify('Ручная запись добавлена в расписание');
      loadDashboard();
    } catch (err: unknown) {
      notify(err instanceof Error ? err.message : 'Ошибка', 'error');
    }
  };

  const handleSaveService = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const url = editingService
        ? `/api/admin/${encodeURIComponent(company.slug)}/services/${editingService.id}`
        : `/api/admin/${encodeURIComponent(company.slug)}/services`;
      await apiFetch(url, {
        method: editingService ? 'PATCH' : 'POST',
        body: JSON.stringify({
          name: serviceForm.name,
          description: serviceForm.description,
          priceFrom: Number(serviceForm.priceFrom),
          durationMinutes: Number(serviceForm.durationMinutes),
          isFixed: serviceForm.isFixed,
          active: serviceForm.active,
        }),
      });
      setServiceModalOpen(false);
      setEditingService(null);
      notify(editingService ? 'Услуга обновлена' : 'Услуга добавлена');
      loadDashboard();
    } catch (err: unknown) {
      notify(err instanceof Error ? err.message : 'Ошибка сохранения', 'error');
    }
  };

  const handleDeleteService = async (serviceId: string) => {
    try {
      await apiFetch(
        `/api/admin/${encodeURIComponent(company.slug)}/services/${serviceId}`,
        { method: 'DELETE' },
      );
      notify('Услуга удалена');
      loadDashboard();
    } catch (err: unknown) {
      notify(err instanceof Error ? err.message : 'Ошибка удаления', 'error');
    }
  };

  const handleAddPhoto = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPhotoUrl.trim()) return;
    try {
      await apiFetch(
        `/api/admin/${encodeURIComponent(company.slug)}/photos`,
        {
          method: 'POST',
          body: JSON.stringify({ imageUrl: newPhotoUrl.trim() }),
        },
      );
      setNewPhotoUrl('');
      notify('Фотография добавлена в портфолио');
      loadDashboard();
    } catch (err: unknown) {
      notify(err instanceof Error ? err.message : 'Ошибка', 'error');
    }
  };

  const handleDeletePhoto = async (photoId: string) => {
    try {
      await apiFetch(
        `/api/admin/${encodeURIComponent(company.slug)}/photos/${photoId}`,
        { method: 'DELETE' },
      );
      notify('Фото удалено');
      loadDashboard();
    } catch (err: unknown) {
      notify(err instanceof Error ? err.message : 'Ошибка', 'error');
    }
  };

  const handleCreateBlock = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch(
        `/api/admin/${encodeURIComponent(company.slug)}/blocks`,
        {
          method: 'POST',
          body: JSON.stringify({
            startsAt: `${blockForm.date}T${blockForm.startTime}:00+05:00`,
            endsAt: `${blockForm.date}T${blockForm.endTime}:00+05:00`,
            reason: blockForm.reason,
          }),
        },
      );
      notify('Техническая блокировка добавлена');
      loadDashboard();
    } catch (err: unknown) {
      notify(err instanceof Error ? err.message : 'Ошибка', 'error');
    }
  };

  const handleDeleteBlock = async (blockId: string) => {
    try {
      await apiFetch(
        `/api/admin/${encodeURIComponent(company.slug)}/blocks/${blockId}`,
        { method: 'DELETE' },
      );
      notify('Блокировка снята');
      loadDashboard();
    } catch (err: unknown) {
      notify(err instanceof Error ? err.message : 'Ошибка', 'error');
    }
  };

  const handleSaveSchedule = async () => {
    try {
      await apiFetch(
        `/api/admin/${encodeURIComponent(company.slug)}/schedule`,
        {
          method: 'PUT',
          body: JSON.stringify({ days: scheduleDraft }),
        },
      );
      notify('График работы сохранён');
      loadDashboard();
    } catch (err: unknown) {
      notify(err instanceof Error ? err.message : 'Ошибка', 'error');
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const updated = await apiFetch<Company>(
        `/api/admin/${encodeURIComponent(company.slug)}/settings`,
        {
          method: 'PATCH',
          body: JSON.stringify(settingsForm),
        },
      );
      setCompany(updated);
      notify('Настройки студии и фирменный цвет сохранены');
      loadDashboard();
    } catch (err: unknown) {
      notify(err instanceof Error ? err.message : 'Ошибка', 'error');
    }
  };

  const handleChangeLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loginChangeLoading) return;
    setLoginChangeLoading(true);
    try {
      const res = await apiFetch<{ ok: boolean; email: string }>(
        '/api/auth/login',
        {
          method: 'PATCH',
          body: JSON.stringify({
            currentPassword: loginForm.currentPassword,
            newEmail: loginForm.newEmail.trim(),
          }),
        },
      );
      setOwnerEmail(res.email);
      setEmailInput(res.email);
      setLoginForm({ currentPassword: '', newEmail: '' });
      notify('Логин (email) успешно изменён');
    } catch (err: unknown) {
      notify(
        err instanceof Error ? err.message : 'Ошибка смены логина',
        'error',
      );
    } finally {
      setLoginChangeLoading(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (pwdChangeLoading) return;
    setPwdChangeLoading(true);
    try {
      await apiFetch('/api/auth/password', {
        method: 'PATCH',
        body: JSON.stringify(pwdForm),
      });
      setPwdForm({ currentPassword: '', newPassword: '' });
      notify('Пароль владельца успешно обновлён');
    } catch (err: unknown) {
      notify(err instanceof Error ? err.message : 'Ошибка смены пароля', 'error');
    } finally {
      setPwdChangeLoading(false);
    }
  };

  const brandVars = getBrandThemeVars(
    settingsForm.primaryColor || company.design_settings?.primary_color,
  );

  if (checkingAuth) {
    return (
      <div
        style={brandVars}
        className="solvik-site min-h-screen flex flex-col items-center justify-center bg-[#0B0D0C] text-white"
      >
        <SpinnerGap
          size={36}
          className="animate-spin mb-3"
          style={{ color: 'var(--s-accent)' }}
        />
        <p className="font-mono-tag text-xs text-zinc-400">
          Проверка входа...
        </p>
      </div>
    );
  }

  // ─── LOGIN VIEW (Solvik Dark Liquid Glass + Brand Logo Gradient) ───
  if (!authenticated) {
    return (
      <div
        style={brandVars}
        className="solvik-site relative min-h-screen flex items-center justify-center bg-[#0B0D0C] px-4 py-12 text-[#F2F4F0]"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-0"
          style={{
            background:
              'radial-gradient(720px 440px at 50% 18%, rgba(var(--s-accent-rgb), 0.14) 0%, transparent 65%)',
          }}
        />

        <div className="relative z-10 w-full max-w-md s-card p-7 sm:p-8">
          <div className="text-center">
            {company.logo_url ? (
              <div className="mx-auto mb-4 h-16 w-16 aspect-square overflow-hidden rounded-2xl border border-white/15 p-0 shadow-xl">
                <img
                  src={company.logo_url}
                  alt={company.name}
                  className="h-full w-full object-cover block"
                />
              </div>
            ) : (
              <div
                className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl font-extrabold"
                style={{
                  background: 'var(--s-accent)',
                  color: 'var(--s-on-accent)',
                }}
              >
                <ShieldCheck size={28} weight="fill" />
              </div>
            )}

            <div
              className="font-mono-tag text-[10.5px] uppercase tracking-wider font-semibold"
              style={{ color: 'var(--s-accent-text)' }}
            >
              Кабинет владельца
            </div>
            <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-white">
              {company.name}
            </h1>
            <p className="mt-1 text-xs text-zinc-400">
              Панель управления студией
            </p>
          </div>

          {tenantMismatchFrom && (
            <div className="mt-5 rounded-2xl border border-amber-400/30 bg-amber-400/10 p-3.5 text-xs text-amber-200">
              Вы вошли как владелец другой студии (<strong>{tenantMismatchFrom}</strong>
              ). Чтобы открыть панель студии <strong>{company.name}</strong>,
              выйдите и войдите под учётной записью этой студии.
            </div>
          )}

          <form onSubmit={handleLogin} className="mt-6 space-y-4">
            <div>
              <label className="block text-xs font-medium text-zinc-400 mb-1.5">
                Email владельца студии
              </label>
              <div className="relative">
                <User
                  size={18}
                  className="absolute left-3.5 top-3.5 text-zinc-500"
                />
                <input
                  type="email"
                  required
                  value={emailInput}
                  onChange={(e) => setEmailInput(e.target.value)}
                  placeholder={`owner@${company.slug}.kz`}
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  className="s-input w-full py-3 pl-10 pr-4 text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-400 mb-1.5">
                Пароль
              </label>
              <div className="relative">
                <Lock
                  size={18}
                  className="absolute left-3.5 top-3.5 text-zinc-500"
                />
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={passwordInput}
                  onChange={(e) => setPasswordInput(e.target.value)}
                  placeholder="••••••••••••"
                  className="s-input w-full py-3 pl-10 pr-11 text-sm"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3.5 top-3.5 text-zinc-400 hover:text-white transition-colors cursor-pointer"
                  aria-label="Показать пароль"
                >
                  {showPassword ? <EyeSlash size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </div>

            {loginError && (
              <div className="flex items-start gap-2 rounded-2xl border border-red-500/30 bg-red-500/10 p-3.5 text-xs text-red-300 animate-fade-up">
                <WarningCircle size={18} className="flex-shrink-0 mt-0.5" />
                <span>{loginError}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={loginLoading}
              className="s-btn-brand flex min-h-[48px] w-full items-center justify-center gap-2 text-sm cursor-pointer disabled:opacity-50"
            >
              {loginLoading ? (
                <>
                  <SpinnerGap size={18} className="animate-spin" />
                  <span>Проверка прав доступа...</span>
                </>
              ) : (
                <span>Войти в кабинет студии</span>
              )}
            </button>
          </form>

          <div className="mt-6 pt-4 border-t border-white/[0.08] flex items-center justify-between text-xs text-zinc-400">
            <Link
              href={`/c/${company.slug}`}
              className="inline-flex items-center gap-1.5 hover:text-white transition-colors"
            >
              <ArrowLeft size={14} />
              <span>На сайт студии</span>
            </Link>
            <Link href="/" className="hover:text-white transition-colors">
              Все центры (3)
            </Link>
          </div>
        </div>
      </div>
    );
  }

  // ─── AUTHENTICATED OWNER DASHBOARD ───
  const bookings = dashboard?.bookings || [];
  const filteredBookings =
    bookingFilter === 'all'
      ? bookings
      : bookings.filter((b) => b.status === bookingFilter);
  const weekdayNames = [
    'Воскресенье',
    'Понедельник',
    'Вторник',
    'Среда',
    'Четверг',
    'Пятница',
    'Суббота',
  ];

  const statusBadge = (status: Booking['status']) => {
    switch (status) {
      case 'pending':
        return (
          <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-amber-400/15 text-amber-300 border border-amber-400/30">
            Ожидает
          </span>
        );
      case 'confirmed':
        return (
          <span
            className="px-2.5 py-1 rounded-full text-[11px] font-bold border"
            style={{
              background: 'rgba(var(--s-accent-rgb), 0.16)',
              color: 'var(--s-accent-text)',
              borderColor: 'rgba(var(--s-accent-rgb), 0.35)',
            }}
          >
            Подтверждена
          </span>
        );
      case 'completed':
        return (
          <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-sky-400/15 text-sky-300 border border-sky-400/30">
            Завершена
          </span>
        );
      case 'cancelled':
        return (
          <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-zinc-700/40 text-zinc-400 border border-white/10">
            Отменена
          </span>
        );
    }
  };

  return (
    <div
      style={brandVars}
      className="solvik-site relative min-h-screen bg-[#0B0D0C] text-[#F2F4F0] pb-20"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0"
        style={{
          background:
            'radial-gradient(880px 480px at 86% 6%, rgba(var(--s-accent-rgb), 0.11) 0%, transparent 62%), radial-gradient(700px 460px at 10% 80%, rgba(var(--s-accent-rgb), 0.06) 0%, transparent 65%)',
        }}
      />

      {/* Sticky Top Glass Header */}
      <header className="sticky top-0 z-30 border-b border-white/[0.08] bg-[#0B0D0C]/85 backdrop-blur-2xl">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            {company.logo_url && (
              <div className="h-10 w-10 aspect-square flex-shrink-0 overflow-hidden rounded-xl border border-white/15 p-0">
                <img
                  src={company.logo_url}
                  alt={company.name}
                  className="h-full w-full object-cover block"
                />
              </div>
            )}
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="text-base sm:text-lg font-extrabold text-white truncate">
                  {company.name}
                </h1>
                <span
                  className="hidden sm:inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider border"
                  style={{
                    background: 'rgba(var(--s-accent-rgb), 0.14)',
                    color: 'var(--s-accent-text)',
                    borderColor: 'rgba(var(--s-accent-rgb), 0.3)',
                  }}
                >
                  Боксов: {company.boxes_count}
                </span>
              </div>
              <div className="text-[11px] text-zinc-400 truncate">
                {ownerEmail}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Link
              href={`/c/${company.slug}`}
              target="_blank"
              className="liquid-tile inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-semibold text-zinc-200 hover:text-white"
            >
              <span>Сайт студии</span>
              <ArrowSquareOut size={14} />
            </Link>

            <button
              type="button"
              onClick={handleLogout}
              className="liquid-tile inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-semibold text-red-300 hover:text-red-200 cursor-pointer"
            >
              <SignOut size={15} />
              <span className="hidden sm:inline">Выйти</span>
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="mx-auto max-w-6xl px-4 sm:px-6 pb-3 flex gap-2 overflow-x-auto no-scrollbar">
          {[
            {
              id: 'bookings' as const,
              label: `Заявки (${bookings.length})`,
              icon: ClipboardText,
            },
            {
              id: 'services' as const,
              label: `Услуги (${dashboard?.services.length || 0})`,
              icon: Wrench,
            },
            {
              id: 'portfolio' as const,
              label: `Портфолио (${dashboard?.gallery_photos.length || 0})`,
              icon: Images,
            },
            {
              id: 'schedule' as const,
              label: 'График и блокировки',
              icon: Clock,
            },
            {
              id: 'settings' as const,
              label: 'Бренд и безопасность',
              icon: Gear,
            },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                style={
                  active
                    ? {
                        background: 'var(--s-accent)',
                        color: 'var(--s-on-accent)',
                      }
                    : undefined
                }
                className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-bold whitespace-nowrap transition-all cursor-pointer ${
                  active ? 'shadow-lg' : 'liquid-tile text-zinc-300'
                }`}
              >
                <Icon size={15} weight={active ? 'bold' : 'regular'} />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </header>

      {/* Toast Notification */}
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 max-w-sm rounded-2xl border border-white/15 bg-[#161B1A]/95 px-4 py-3 text-xs font-semibold shadow-2xl backdrop-blur-xl animate-fade-up flex items-center gap-2">
          {toast.type === 'success' ? (
            <CheckCircle
              size={18}
              weight="fill"
              style={{ color: 'var(--s-accent)' }}
            />
          ) : (
            <WarningCircle size={18} weight="fill" className="text-red-400" />
          )}
          <span>{toast.text}</span>
        </div>
      )}

      <main className="relative z-10 mx-auto max-w-6xl px-4 sm:px-6 pt-8">
        {dashLoading && !dashboard ? (
          <div className="flex items-center justify-center py-20">
            <SpinnerGap
              size={32}
              className="animate-spin"
              style={{ color: 'var(--s-accent)' }}
            />
          </div>
        ) : (
          <>
            {/* ─── TAB 1: BOOKINGS ─── */}
            {activeTab === 'bookings' && (
              <div className="space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap gap-1.5">
                    {(
                      [
                        ['all', 'Все'],
                        ['pending', 'Ожидают'],
                        ['confirmed', 'Подтверждены'],
                        ['completed', 'Завершены'],
                        ['cancelled', 'Отменены'],
                      ] as const
                    ).map(([key, label]) => (
                      <button
                        key={key}
                        type="button"
                        onClick={() => setBookingFilter(key)}
                        className={`rounded-full px-3.5 py-1.5 text-xs font-semibold cursor-pointer transition-all ${
                          bookingFilter === key
                            ? 'bg-white text-black font-bold'
                            : 'liquid-tile text-zinc-400 hover:text-white'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>

                  <button
                    type="button"
                    onClick={() => setManualModalOpen(true)}
                    className="s-btn-brand inline-flex items-center gap-1.5 px-4 py-2.5 text-xs cursor-pointer"
                  >
                    <Plus size={15} weight="bold" />
                    <span>Ручная запись</span>
                  </button>
                </div>

                {filteredBookings.length === 0 ? (
                  <div className="liquid-glass rounded-[22px] p-10 text-center text-sm text-zinc-400">
                    Записей в выбранном статусе пока нет.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 gap-4">
                    {filteredBookings.map((bk) => {
                      const start = new Date(bk.starts_at);
                      const end = new Date(bk.ends_at);
                      const cleanClientPhone = (bk.client_phone || '').replace(
                        /\D/g,
                        '',
                      );
                      return (
                        <div
                          key={bk.id}
                          className="liquid-glass rounded-[22px] p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                        >
                          <div className="space-y-2 min-w-0">
                            <div className="flex flex-wrap items-center gap-2.5">
                              <span className="font-mono-tag text-xs font-bold px-2.5 py-1 rounded-lg bg-white/10 text-white">
                                № {bk.public_code}
                              </span>
                              {statusBadge(bk.status)}
                              <span className="tnum text-xs text-zinc-300 font-semibold flex items-center gap-1">
                                <CalendarBlank size={14} />
                                {start.toLocaleDateString('ru-RU')} •{' '}
                                {start.toLocaleTimeString('ru-RU', {
                                  hour: '2-digit',
                                  minute: '2-digit',
                                })}
                                {' – '}
                                {end.toLocaleTimeString('ru-RU', {
                                  hour: '2-digit',
                                  minute: '2-digit',
                                })}
                              </span>
                            </div>

                            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
                              <span className="font-bold text-white">
                                {bk.client_name}
                              </span>
                              <span className="tnum text-zinc-300 inline-flex items-center gap-1">
                                <Phone size={14} className="text-zinc-400" />
                                {bk.client_phone}
                              </span>
                              <span className="text-zinc-300 inline-flex items-center gap-1">
                                <Car size={15} className="text-zinc-400" />
                                {bk.car_make} {bk.car_model}
                              </span>
                            </div>

                            <div className="text-xs text-zinc-400">
                              {(bk.services_snapshot || [])
                                .map((s) => s.name)
                                .join(' + ')}
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-2 lg:justify-end lg:max-w-[52%]">
                            <div
                              className="tnum text-base font-extrabold mr-2"
                              style={{ color: 'var(--s-accent-text)' }}
                            >
                              от {bk.total_price_from.toLocaleString('ru-RU')} ₸
                            </div>

                            {cleanClientPhone && (
                              <a
                                href={`https://wa.me/${cleanClientPhone}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="liquid-tile inline-flex items-center gap-1 rounded-full px-3 py-2 text-xs font-semibold text-emerald-300"
                              >
                                <WhatsappLogo size={15} weight="fill" />
                                <span>Чат</span>
                              </a>
                            )}

                            {bk.status === 'pending' && (
                              <button
                                type="button"
                                onClick={() =>
                                  handleUpdateBookingStatus(bk.id, 'confirmed')
                                }
                                className="s-btn-brand inline-flex items-center gap-1 px-3.5 py-2 text-xs cursor-pointer"
                              >
                                <CheckCircle size={15} weight="bold" />
                                <span>Подтвердить</span>
                              </button>
                            )}

                            {bk.status === 'confirmed' && (
                              <button
                                type="button"
                                onClick={() =>
                                  handleUpdateBookingStatus(bk.id, 'completed')
                                }
                                className="liquid-tile inline-flex items-center gap-1 rounded-full px-3.5 py-2 text-xs font-semibold text-sky-300 cursor-pointer"
                              >
                                <CheckCircle size={15} />
                                <span>Завершить</span>
                              </button>
                            )}

                            {bk.status !== 'cancelled' &&
                              bk.status !== 'completed' && (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setRescheduleTarget(bk);
                                      setRescheduleDate(
                                        bk.starts_at.slice(0, 10),
                                      );
                                    }}
                                    className="liquid-tile rounded-full px-3 py-2 text-xs font-semibold text-zinc-300 cursor-pointer"
                                  >
                                    Перенести
                                  </button>

                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleUpdateBookingStatus(
                                        bk.id,
                                        'cancelled',
                                      )
                                    }
                                    className="liquid-tile inline-flex items-center gap-1 rounded-full px-3 py-2 text-xs font-semibold text-red-300 cursor-pointer"
                                  >
                                    <XCircle size={15} />
                                    <span>Отменить</span>
                                  </button>
                                </>
                              )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* ─── TAB 2: SERVICES ─── */}
            {activeTab === 'services' && (
              <div className="space-y-5">
                <div className="flex items-center justify-between">
                  <h2 className="text-lg font-bold text-white">
                    Прайс-лист студии
                  </h2>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingService(null);
                      setServiceForm({
                        name: '',
                        description: '',
                        priceFrom: 25000,
                        durationMinutes: 120,
                        isFixed: false,
                        active: true,
                      });
                      setServiceModalOpen(true);
                    }}
                    className="s-btn-brand inline-flex items-center gap-1.5 px-4 py-2.5 text-xs cursor-pointer"
                  >
                    <Plus size={15} weight="bold" />
                    <span>Добавить услугу</span>
                  </button>
                </div>

                <div className="grid grid-cols-1 gap-3">
                  {(dashboard?.services || []).map((srv) => (
                    <div
                      key={srv.id}
                      className="liquid-glass rounded-[20px] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-white text-sm sm:text-base">
                            {srv.name}
                          </span>
                          {srv.is_fixed && (
                            <span className="text-[10px] px-2 py-0.5 rounded-full bg-white/10 text-zinc-300 font-mono-tag">
                              Фикс.
                            </span>
                          )}
                          {!srv.active && (
                            <span className="text-[10px] px-2 py-0.5 rounded-full bg-red-500/20 text-red-300">
                              Скрыта
                            </span>
                          )}
                        </div>
                        <p className="mt-1 text-xs text-zinc-400">
                          {srv.description}
                        </p>
                        <div className="mt-2 text-xs text-zinc-400 font-mono-tag">
                          Длительность: ~
                          {formatDurationHuman(srv.duration_minutes)}
                        </div>
                      </div>

                      <div className="flex items-center gap-2.5 flex-shrink-0">
                        <span
                          className="tnum font-bold text-base mr-2"
                          style={{ color: 'var(--s-accent-text)' }}
                        >
                          от {srv.price_from.toLocaleString('ru-RU')} ₸
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingService(srv);
                            setServiceForm({
                              name: srv.name,
                              description: srv.description,
                              priceFrom: srv.price_from,
                              durationMinutes: srv.duration_minutes,
                              isFixed: srv.is_fixed,
                              active: srv.active,
                            });
                            setServiceModalOpen(true);
                          }}
                          className="liquid-tile p-2.5 rounded-full text-zinc-300 hover:text-white cursor-pointer"
                          aria-label="Редактировать услугу"
                        >
                          <PencilSimple size={16} />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteService(srv.id)}
                          className="liquid-tile p-2.5 rounded-full text-red-300 hover:text-red-200 cursor-pointer"
                          aria-label="Удалить услугу"
                        >
                          <Trash size={16} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* ─── TAB 3: PORTFOLIO ─── */}
            {activeTab === 'portfolio' && (
              <div className="space-y-6">
                <form
                  onSubmit={handleAddPhoto}
                  className="liquid-glass rounded-[22px] p-5 flex flex-col sm:flex-row gap-3"
                >
                  <input
                    type="text"
                    value={newPhotoUrl}
                    onChange={(e) => setNewPhotoUrl(e.target.value)}
                    placeholder="HTTPS-ссылка на реальное фото автомобиля..."
                    className="s-input flex-1 h-11 px-4 text-sm"
                  />
                  <button
                    type="submit"
                    className="s-btn-brand px-5 h-11 text-xs cursor-pointer"
                  >
                    Добавить фото работы
                  </button>
                </form>

                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-4">
                  {(dashboard?.gallery_photos || []).map((p) => (
                    <div
                      key={p.id}
                      className="group relative aspect-[4/5] rounded-[20px] overflow-hidden border border-white/10 bg-zinc-900"
                    >
                      <img
                        src={p.image_url}
                        alt="Работа студии"
                        className="h-full w-full object-cover"
                      />
                      <button
                        type="button"
                        onClick={() => handleDeletePhoto(p.id)}
                        className="absolute top-2.5 right-2.5 flex h-8 w-8 items-center justify-center rounded-full bg-black/75 text-red-300 hover:text-red-200 border border-white/15 cursor-pointer"
                        aria-label="Удалить фото"
                      >
                        <Trash size={15} />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* ─── TAB 4: SCHEDULE & BLOCKS ─── */}
            {activeTab === 'schedule' && (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
                <div className="liquid-glass rounded-[22px] p-5 sm:p-6 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-base font-bold text-white">
                      Еженедельный график
                    </h3>
                    <button
                      type="button"
                      onClick={handleSaveSchedule}
                      className="s-btn-brand px-4 py-2 text-xs cursor-pointer"
                    >
                      Сохранить график
                    </button>
                  </div>

                  <div className="space-y-2.5">
                    {scheduleDraft.map((day, idx) => (
                      <div
                        key={day.weekday}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-white/[0.03] border border-white/[0.06] px-3.5 py-2.5 text-xs"
                      >
                        <label className="flex items-center gap-2 font-semibold text-white cursor-pointer">
                          <input
                            type="checkbox"
                            checked={day.is_working}
                            onChange={(e) => {
                              const copy = [...scheduleDraft];
                              copy[idx] = {
                                ...day,
                                is_working: e.target.checked,
                              };
                              setScheduleDraft(copy);
                            }}
                          />
                          <span>{weekdayNames[day.weekday]}</span>
                        </label>

                        {day.is_working ? (
                          <div className="flex items-center gap-1.5 tnum">
                            <input
                              type="time"
                              value={day.opening_time}
                              onChange={(e) => {
                                const copy = [...scheduleDraft];
                                copy[idx] = {
                                  ...day,
                                  opening_time: e.target.value,
                                };
                                setScheduleDraft(copy);
                              }}
                              className="s-input px-2 py-1 text-xs"
                            />
                            <span>–</span>
                            <input
                              type="time"
                              value={day.closing_time}
                              onChange={(e) => {
                                const copy = [...scheduleDraft];
                                copy[idx] = {
                                  ...day,
                                  closing_time: e.target.value,
                                };
                                setScheduleDraft(copy);
                              }}
                              className="s-input px-2 py-1 text-xs"
                            />
                          </div>
                        ) : (
                          <span className="text-zinc-500">Выходной</span>
                        )}
                      </div>
                    ))}
                  </div>
                </div>

                <div className="liquid-glass rounded-[22px] p-5 sm:p-6 space-y-4">
                  <h3 className="text-base font-bold text-white">
                    Блокировка боксов (санитарный / тех. час)
                  </h3>
                  <form onSubmit={handleCreateBlock} className="space-y-3">
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                      <input
                        type="date"
                        value={blockForm.date}
                        onChange={(e) =>
                          setBlockForm({ ...blockForm, date: e.target.value })
                        }
                        className="s-input col-span-2 sm:col-span-1 min-w-0 w-full px-3 py-2 text-xs"
                      />
                      <input
                        type="time"
                        value={blockForm.startTime}
                        onChange={(e) =>
                          setBlockForm({
                            ...blockForm,
                            startTime: e.target.value,
                          })
                        }
                        className="s-input min-w-0 w-full px-3 py-2 text-xs"
                      />
                      <input
                        type="time"
                        value={blockForm.endTime}
                        onChange={(e) =>
                          setBlockForm({
                            ...blockForm,
                            endTime: e.target.value,
                          })
                        }
                        className="s-input min-w-0 w-full px-3 py-2 text-xs"
                      />
                    </div>
                    <input
                      type="text"
                      value={blockForm.reason}
                      onChange={(e) =>
                        setBlockForm({ ...blockForm, reason: e.target.value })
                      }
                      placeholder="Причина блокировки"
                      className="s-input w-full px-3.5 py-2.5 text-xs"
                    />
                    <button
                      type="submit"
                      className="s-btn-brand w-full py-2.5 text-xs cursor-pointer"
                    >
                      Заблокировать интервал
                    </button>
                  </form>

                  <div className="space-y-2 pt-2">
                    {(dashboard?.blocked_intervals || []).map((b) => (
                      <div
                        key={b.id}
                        className="flex items-center justify-between rounded-xl bg-white/[0.04] border border-white/[0.08] px-3.5 py-2.5 text-xs"
                      >
                        <div>
                          <div className="font-bold text-white tnum">
                            {new Date(b.starts_at).toLocaleString('ru-RU', {
                              day: '2-digit',
                              month: '2-digit',
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                            {' – '}
                            {new Date(b.ends_at).toLocaleTimeString('ru-RU', {
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </div>
                          <div className="text-zinc-400">{b.reason}</div>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleDeleteBlock(b.id)}
                          className="text-red-300 hover:text-red-200 cursor-pointer p-1"
                        >
                          <Trash size={16} />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* ─── TAB 5: BRAND COLOR & SECURITY SETTINGS ─── */}
            {activeTab === 'settings' && (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
                <form
                  onSubmit={handleSaveSettings}
                  className="liquid-glass rounded-[22px] p-5 sm:p-6 space-y-4 lg:col-span-2"
                >
                  <h3 className="text-base font-bold text-white">
                    Фирменный стиль и параметры студии
                  </h3>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs text-zinc-400 mb-1">
                        Название студии
                      </label>
                      <input
                        type="text"
                        value={settingsForm.name}
                        onChange={(e) =>
                          setSettingsForm({
                            ...settingsForm,
                            name: e.target.value,
                          })
                        }
                        className="s-input w-full px-3.5 py-2.5 text-sm"
                      />
                    </div>

                    <div>
                      <label className="block text-xs text-zinc-400 mb-1">
                        WhatsApp (только цифры)
                      </label>
                      <input
                        type="text"
                        value={settingsForm.whatsappNumber}
                        onChange={(e) =>
                          setSettingsForm({
                            ...settingsForm,
                            whatsappNumber: e.target.value,
                          })
                        }
                        className="s-input w-full px-3.5 py-2.5 text-sm tnum"
                      />
                    </div>

                    <div className="sm:col-span-2">
                      <label className="block text-xs text-zinc-400 mb-1">
                        Описание / слоган
                      </label>
                      <textarea
                        rows={2}
                        value={settingsForm.description}
                        onChange={(e) =>
                          setSettingsForm({
                            ...settingsForm,
                            description: e.target.value,
                          })
                        }
                        className="s-input w-full px-3.5 py-2.5 text-sm"
                      />
                    </div>

                    <div>
                      <label className="block text-xs text-zinc-400 mb-1">
                        Количество боксов (постов)
                      </label>
                      <input
                        type="number"
                        min={1}
                        max={20}
                        value={settingsForm.boxesCount}
                        onChange={(e) =>
                          setSettingsForm({
                            ...settingsForm,
                            boxesCount: Number(e.target.value),
                          })
                        }
                        className="s-input w-full px-3.5 py-2.5 text-sm tnum"
                      />
                    </div>

                    <div>
                      <label className="block text-xs text-zinc-400 mb-1.5">
                        Фирменный цвет градиента (под логотип студии)
                      </label>
                      <div className="flex items-center gap-3">
                        <input
                          type="color"
                          value={settingsForm.primaryColor}
                          onChange={(e) =>
                            setSettingsForm({
                              ...settingsForm,
                              primaryColor: e.target.value,
                            })
                          }
                          className="h-11 w-14 rounded-xl border border-white/15 bg-transparent cursor-pointer shrink-0"
                        />
                        <input
                          type="text"
                          value={settingsForm.primaryColor}
                          onChange={(e) =>
                            setSettingsForm({
                              ...settingsForm,
                              primaryColor: e.target.value,
                            })
                          }
                          className="s-input flex-1 min-w-0 px-3.5 py-2.5 text-sm font-mono-tag"
                        />
                      </div>
                    </div>
                  </div>

                  <div className="flex justify-end">
                    <button
                      type="submit"
                      className="s-btn-brand w-full sm:w-auto px-8 py-3 text-xs cursor-pointer"
                    >
                      Сохранить настройки студии
                    </button>
                  </div>
                </form>

                <form
                  onSubmit={handleChangeLogin}
                  className="liquid-glass rounded-[22px] p-5 sm:p-6 flex flex-col gap-4 h-full"
                >
                  <div>
                    <h3 className="text-base font-bold text-white">
                      Смена логина (email)
                    </h3>
                    <p className="mt-1 text-xs text-zinc-400">
                      Текущий логин: <strong className="text-zinc-200">{ownerEmail || '—'}</strong>
                    </p>
                  </div>
                  <div>
                    <label className="block text-xs text-zinc-400 mb-1">
                      Новый логин (email)
                    </label>
                    <input
                      type="email"
                      required
                      autoComplete="username"
                      autoCapitalize="none"
                      autoCorrect="off"
                      spellCheck={false}
                      value={loginForm.newEmail}
                      onChange={(e) =>
                        setLoginForm({ ...loginForm, newEmail: e.target.value })
                      }
                      placeholder="owner@studio.kz"
                      className="s-input w-full px-3.5 py-2.5 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-zinc-400 mb-1">
                      Текущий пароль
                    </label>
                    <input
                      type="password"
                      required
                      autoComplete="current-password"
                      value={loginForm.currentPassword}
                      onChange={(e) =>
                        setLoginForm({
                          ...loginForm,
                          currentPassword: e.target.value,
                        })
                      }
                      className="s-input w-full px-3.5 py-2.5 text-sm"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={loginChangeLoading}
                    className="liquid-tile mt-auto w-full rounded-full py-3 text-xs font-bold text-white cursor-pointer disabled:opacity-50"
                  >
                    {loginChangeLoading ? 'Сохранение...' : 'Изменить логин'}
                  </button>
                </form>

                <form
                  onSubmit={handleChangePassword}
                  className="liquid-glass rounded-[22px] p-5 sm:p-6 flex flex-col gap-4 h-full"
                >
                  <div>
                    <h3 className="text-base font-bold text-white">
                      Смена пароля владельца
                    </h3>
                    <p className="mt-1 text-xs text-zinc-400">
                      После обновления потребуется повторный вход на других устройствах
                    </p>
                  </div>
                  <div>
                    <label className="block text-xs text-zinc-400 mb-1">
                      Текущий пароль
                    </label>
                    <input
                      type="password"
                      required
                      autoComplete="current-password"
                      value={pwdForm.currentPassword}
                      onChange={(e) =>
                        setPwdForm({
                          ...pwdForm,
                          currentPassword: e.target.value,
                        })
                      }
                      className="s-input w-full px-3.5 py-2.5 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-zinc-400 mb-1">
                      Новый пароль (мин. 8 символов)
                    </label>
                    <input
                      type="password"
                      required
                      minLength={8}
                      autoComplete="new-password"
                      value={pwdForm.newPassword}
                      onChange={(e) =>
                        setPwdForm({ ...pwdForm, newPassword: e.target.value })
                      }
                      className="s-input w-full px-3.5 py-2.5 text-sm"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={pwdChangeLoading}
                    className="liquid-tile mt-auto w-full rounded-full py-3 text-xs font-bold text-white cursor-pointer disabled:opacity-50"
                  >
                    {pwdChangeLoading ? 'Сохранение...' : 'Обновить пароль'}
                  </button>
                </form>
              </div>
            )}
          </>
        )}
      </main>

      {/* Manual Booking Modal */}
      {manualModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-md">
          <form
            onSubmit={handleManualBookingSubmit}
            className="w-full max-w-md s-card p-6 space-y-3.5"
          >
            <h3 className="text-lg font-bold text-white">
              Новая ручная запись
            </h3>
            <input
              type="text"
              required
              placeholder="Имя клиента"
              value={manualForm.clientName}
              onChange={(e) =>
                setManualForm({ ...manualForm, clientName: e.target.value })
              }
              className="s-input w-full px-3.5 py-2.5 text-sm"
            />
            <input
              type="text"
              required
              placeholder="Телефон (+7...)"
              value={manualForm.clientPhone}
              onChange={(e) =>
                setManualForm({ ...manualForm, clientPhone: e.target.value })
              }
              className="s-input w-full px-3.5 py-2.5 text-sm"
            />
            <div className="grid grid-cols-2 gap-2.5">
              <input
                type="text"
                placeholder="Марка (BMW)"
                value={manualForm.carMake}
                onChange={(e) =>
                  setManualForm({ ...manualForm, carMake: e.target.value })
                }
                className="s-input px-3.5 py-2.5 text-sm"
              />
              <input
                type="text"
                placeholder="Модель (X5)"
                value={manualForm.carModel}
                onChange={(e) =>
                  setManualForm({ ...manualForm, carModel: e.target.value })
                }
                className="s-input px-3.5 py-2.5 text-sm"
              />
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <input
                type="text"
                required
                placeholder="Услуга"
                value={manualForm.serviceName}
                onChange={(e) =>
                  setManualForm({ ...manualForm, serviceName: e.target.value })
                }
                className="s-input px-3.5 py-2.5 text-sm"
              />
              <input
                type="number"
                required
                placeholder="Сумма ₸"
                value={manualForm.totalPrice}
                onChange={(e) =>
                  setManualForm({
                    ...manualForm,
                    totalPrice: Number(e.target.value),
                  })
                }
                className="s-input px-3.5 py-2.5 text-sm"
              />
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              <input
                type="date"
                required
                value={manualForm.date}
                onChange={(e) =>
                  setManualForm({ ...manualForm, date: e.target.value })
                }
                className="s-input col-span-2 sm:col-span-1 min-w-0 w-full px-2.5 py-2 text-xs"
              />
              <input
                type="time"
                required
                value={manualForm.startTime}
                onChange={(e) =>
                  setManualForm({ ...manualForm, startTime: e.target.value })
                }
                className="s-input min-w-0 w-full px-2.5 py-2 text-xs"
              />
              <input
                type="time"
                required
                value={manualForm.endTime}
                onChange={(e) =>
                  setManualForm({ ...manualForm, endTime: e.target.value })
                }
                className="s-input min-w-0 w-full px-2.5 py-2 text-xs"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setManualModalOpen(false)}
                className="liquid-tile rounded-full px-4 py-2 text-xs cursor-pointer"
              >
                Отмена
              </button>
              <button
                type="submit"
                className="s-btn-brand px-5 py-2 text-xs cursor-pointer"
              >
                Создать запись
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Reschedule Modal */}
      {rescheduleTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-md">
          <form
            onSubmit={handleRescheduleSubmit}
            className="w-full max-w-sm s-card p-6 space-y-4"
          >
            <h3 className="text-base font-bold text-white">
              Перенос заявки № {rescheduleTarget.public_code}
            </h3>
            <div className="grid grid-cols-2 gap-2.5">
              <input
                type="date"
                required
                value={rescheduleDate}
                onChange={(e) => setRescheduleDate(e.target.value)}
                className="s-input min-w-0 w-full px-3 py-2.5 text-xs"
              />
              <input
                type="time"
                required
                value={rescheduleTime}
                onChange={(e) => setRescheduleTime(e.target.value)}
                className="s-input min-w-0 w-full px-3 py-2.5 text-xs"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRescheduleTarget(null)}
                className="liquid-tile rounded-full px-4 py-2 text-xs cursor-pointer"
              >
                Отмена
              </button>
              <button
                type="submit"
                className="s-btn-brand px-5 py-2 text-xs cursor-pointer"
              >
                Сохранить
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Add/Edit Service Modal */}
      {serviceModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-md">
          <form
            onSubmit={handleSaveService}
            className="w-full max-w-md s-card p-6 space-y-3.5"
          >
            <h3 className="text-lg font-bold text-white">
              {editingService ? 'Редактировать услугу' : 'Новая услуга'}
            </h3>
            <input
              type="text"
              required
              placeholder="Название услуги"
              value={serviceForm.name}
              onChange={(e) =>
                setServiceForm({ ...serviceForm, name: e.target.value })
              }
              className="s-input w-full px-3.5 py-2.5 text-sm"
            />
            <textarea
              rows={2}
              placeholder="Описание"
              value={serviceForm.description}
              onChange={(e) =>
                setServiceForm({ ...serviceForm, description: e.target.value })
              }
              className="s-input w-full px-3.5 py-2.5 text-sm"
            />
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[11px] text-zinc-400 mb-1">
                  Базовая цена (₸)
                </label>
                <input
                  type="number"
                  required
                  min={0}
                  value={serviceForm.priceFrom}
                  onChange={(e) =>
                    setServiceForm({
                      ...serviceForm,
                      priceFrom: Number(e.target.value),
                    })
                  }
                  className="s-input w-full px-3.5 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-[11px] text-zinc-400 mb-1">
                  Длительность (мин)
                </label>
                <input
                  type="number"
                  required
                  min={15}
                  step={15}
                  value={serviceForm.durationMinutes}
                  onChange={(e) =>
                    setServiceForm({
                      ...serviceForm,
                      durationMinutes: Number(e.target.value),
                    })
                  }
                  className="s-input w-full px-3.5 py-2 text-sm"
                />
              </div>
            </div>
            <label className="flex items-center gap-2 text-xs text-zinc-300 cursor-pointer pt-1">
              <input
                type="checkbox"
                checked={serviceForm.isFixed}
                onChange={(e) =>
                  setServiceForm({ ...serviceForm, isFixed: e.target.checked })
                }
              />
              <span>Фиксированная цена (не умножать на класс кузова)</span>
            </label>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setServiceModalOpen(false)}
                className="liquid-tile rounded-full px-4 py-2 text-xs cursor-pointer"
              >
                Отмена
              </button>
              <button
                type="submit"
                className="s-btn-brand px-5 py-2 text-xs cursor-pointer"
              >
                Сохранить
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
