'use client';

import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  CaretRight,
  CheckCircle,
  Clock,
  Moon,
  Sparkle,
  SpinnerGap,
  Sun,
  SunHorizon,
  WarningCircle,
  WhatsappLogo,
} from '@phosphor-icons/react';
import type { AvailableSlot, Booking, Company, Service } from '@/types/studio';
import { apiFetch, buildWhatsAppLink } from '@/lib/api';
import { useScrollReveal } from '@/hooks/useScrollReveal';
import {
  BODY_CLASSES,
  SEGMENT_CLASSES,
  classifyCar,
  searchCarModels,
  type CarModelEntry,
} from '@/lib/carClassifier';
import {
  BODY_OPTIONS,
  calculateServicePrice,
  getEffectiveMultiplier,
  type BodyType,
  type SegmentType,
} from './ServicesBlock';

export interface TimeInterval {
  id: 'morning' | 'day' | 'evening';
  title: string;
  timeRange: string;
  timeStr: string;
  icon: (active: boolean) => React.ReactNode;
}

export const TIME_INTERVALS: TimeInterval[] = [
  {
    id: 'morning',
    title: 'Утро',
    timeRange: '09:00 – 12:00',
    timeStr: '09:00',
    icon: (active) => (
      <SunHorizon
        size={22}
        className={
          active ? 'text-black' : 'text-zinc-400 group-hover:text-zinc-200'
        }
      />
    ),
  },
  {
    id: 'day',
    title: 'День',
    timeRange: '12:00 – 16:00',
    timeStr: '12:00',
    icon: (active) => (
      <Sun
        size={22}
        className={
          active ? 'text-black' : 'text-zinc-400 group-hover:text-zinc-200'
        }
      />
    ),
  },
  {
    id: 'evening',
    title: 'Вечер',
    timeRange: '16:00 – 20:00',
    timeStr: '16:00',
    icon: (active) => (
      <Moon
        size={22}
        className={
          active ? 'text-black' : 'text-zinc-400 group-hover:text-zinc-200'
        }
      />
    ),
  },
];

interface BookingFormBlockProps {
  company: Company;
  services: Service[];
  selectedServiceIds: string[];
  selectedBodyType: BodyType;
  selectedSegmentType: SegmentType;
  onSelectBodyType: (body: BodyType) => void;
  onSelectSegmentType: (segment: SegmentType) => void;
  onBookingCreated: (booking: Booking) => void;
}

export const BookingFormBlock: React.FC<BookingFormBlockProps> = ({
  company,
  services,
  selectedServiceIds,
  selectedBodyType,
  selectedSegmentType,
  onSelectBodyType,
  onSelectSegmentType,
  onBookingCreated,
}) => {
  const formUid = useId();

  const upcomingDays = useMemo(() => {
    const days: Array<{
      dateStr: string;
      dayNum: string;
      weekdayName: string;
      label: string;
    }> = [];
    const weekdayShort = ['Вс', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб'];
    const monthNames = [
      'янв',
      'фев',
      'мар',
      'апр',
      'май',
      'июн',
      'июл',
      'авг',
      'сен',
      'окт',
      'ноя',
      'дек',
    ];

    const today = new Date();
    for (let i = 0; i < 14; i++) {
      const d = new Date(today);
      d.setDate(today.getDate() + i);
      const year = d.getFullYear();
      const month = String(d.getMonth() + 1).padStart(2, '0');
      const day = String(d.getDate()).padStart(2, '0');
      const dateStr = `${year}-${month}-${day}`;

      let label = `${d.getDate()} ${monthNames[d.getMonth()]}`;
      if (i === 0) label = 'Сегодня';
      else if (i === 1) label = 'Завтра';

      days.push({
        dateStr,
        dayNum: String(d.getDate()),
        weekdayName: weekdayShort[d.getDay()] || '',
        label,
      });
    }
    return days;
  }, []);

  const [selectedDate, setSelectedDate] = useState<string>(
    upcomingDays[1]?.dateStr || upcomingDays[0]?.dateStr || '',
  );
  const [selectedIntervalId, setSelectedIntervalId] = useState<
    'morning' | 'day' | 'evening'
  >('day');

  // Свободные слоты из API
  const [liveSlots, setLiveSlots] = useState<AvailableSlot[]>([]);
  const [loadingSlots, setLoadingSlots] = useState<boolean>(false);
  const [selectedSlotTime, setSelectedSlotTime] = useState<string | null>(null);
  const [slotsMessage, setSlotsMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!selectedDate || selectedServiceIds.length === 0) {
      setLiveSlots([]);
      setSelectedSlotTime(null);
      return;
    }

    let isCurrent = true;
    setLoadingSlots(true);
    setSlotsMessage(null);

    const qs = new URLSearchParams({
      date: selectedDate,
      serviceIds: selectedServiceIds.join(','),
    });

    apiFetch<{
      slots: AvailableSlot[];
      message: string | null;
    }>(`/api/studios/${encodeURIComponent(company.slug)}/slots?${qs.toString()}`)
      .then((res) => {
        if (!isCurrent) return;
        const slots = res.slots || [];
        setLiveSlots(slots);
        if (slots.length > 0) {
          setSelectedSlotTime((prev) =>
            prev && slots.some((s) => s.formatted_time === prev)
              ? prev
              : slots[0]!.formatted_time,
          );
        } else {
          setSelectedSlotTime(null);
          setSlotsMessage(res.message || 'На выбранную дату все боксы заняты');
        }
      })
      .catch(() => {
        if (!isCurrent) return;
        setLiveSlots([]);
        setSelectedSlotTime(null);
      })
      .finally(() => {
        if (isCurrent) setLoadingSlots(false);
      });

    return () => {
      isCurrent = false;
    };
  }, [company.slug, selectedDate, selectedServiceIds]);

  const [clientName, setClientName] = useState<string>('');
  const [clientPhone, setClientPhone] = useState<string>('+7 ');
  const [carMake, setCarMake] = useState<string>('');
  const [carModel, setCarModel] = useState<string>('');
  const [website, setWebsite] = useState<string>('');

  const [detectedBadge, setDetectedBadge] = useState<string | null>(null);
  const [suggestions, setSuggestions] = useState<CarModelEntry[]>([]);
  const [showSuggestions, setShowSuggestions] = useState<boolean>(false);
  const searchContainerRef = useRef<HTMLDivElement>(null);

  const [highlightField, setHighlightField] = useState<'name' | 'phone' | null>(
    null,
  );
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [idempotencyKey, setIdempotencyKey] = useState<string>(() =>
    typeof crypto !== 'undefined' && crypto.randomUUID
      ? crypto.randomUUID()
      : 'bkey-' + Math.random().toString(36).slice(2),
  );

  const { bodyMul, segmentMul } = getEffectiveMultiplier(
    selectedBodyType,
    selectedSegmentType,
    company?.pricing_multipliers,
  );

  const currentBody =
    BODY_OPTIONS.find((b) => b.id === selectedBodyType) || BODY_OPTIONS[0]!;
  const selectedServices = services.filter((s) =>
    selectedServiceIds.includes(s.id),
  );
  const totalPrice = selectedServices.reduce(
    (sum, s) =>
      sum +
      calculateServicePrice(
        s.price_from,
        bodyMul,
        segmentMul,
        Boolean(s.is_fixed),
      ),
    0,
  );

  const hasServices = selectedServices.length > 0;
  const hasName = clientName.trim().length > 0;
  const hasPhone = clientPhone.replace(/\D/g, '').length >= 11;
  const isFormComplete = hasServices && hasName && hasPhone;

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (
        searchContainerRef.current &&
        !searchContainerRef.current.contains(e.target as Node)
      ) {
        setShowSuggestions(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleCarInput = (newMake: string, newModel: string) => {
    const combined = `${newMake} ${newModel}`.trim();
    if (combined.length >= 2) {
      const match = classifyCar(combined);
      if (match) {
        onSelectBodyType(match.bodyClass);
        onSelectSegmentType(match.segmentClass);
        setDetectedBadge(
          `Определено: ${match.summaryText} (цены пересчитаны)`,
        );
      }
      const found = searchCarModels(combined, 5);
      setSuggestions(found);
      setShowSuggestions(found.length > 0);
    } else {
      setSuggestions([]);
      setShowSuggestions(false);
    }
  };

  const handleSelectSuggestion = (car: CarModelEntry) => {
    setCarMake(car.brand);
    setCarModel(car.model);
    setShowSuggestions(false);
    onSelectBodyType(car.bodyClass);
    onSelectSegmentType(car.segmentClass);

    const bodyName = BODY_CLASSES[car.bodyClass].title;
    const segmentName = SEGMENT_CLASSES[car.segmentClass].shortTitle;
    setDetectedBadge(
      `Определено: ${bodyName} • ${segmentName} (цены пересчитаны)`,
    );
  };

  const handlePhoneChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    let val = e.target.value;
    if (!val.startsWith('+7')) val = '+7 ';
    setClientPhone(val);
  };

  const handleButtonClick = (e: React.MouseEvent) => {
    if (!isFormComplete) {
      e.preventDefault();
      if (!hasServices) {
        setFormError('Пожалуйста, выберите хотя бы одну услугу в прайс-листе');
        document
          .getElementById('services-section')
          ?.scrollIntoView({ behavior: 'smooth' });
        return;
      }
      if (!hasName) {
        setHighlightField('name');
        const el = document.getElementById(`client-name-${formUid}`);
        el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        el?.focus();
        setTimeout(() => setHighlightField(null), 1400);
        return;
      }
      if (!hasPhone) {
        setHighlightField('phone');
        const el = document.getElementById(`client-phone-${formUid}`);
        el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        el?.focus();
        setTimeout(() => setHighlightField(null), 1400);
      }
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isFormComplete || submitting) return;
    setFormError(null);

    const interval =
      TIME_INTERVALS.find((i) => i.id === selectedIntervalId) ||
      TIME_INTERVALS[1]!;
    const timeToUse = selectedSlotTime || interval.timeStr;
    const startsAt = `${selectedDate}T${timeToUse}:00.000+05:00`;

    const intervalLabel = selectedSlotTime
      ? `${selectedSlotTime}`
      : `${interval.title} (${interval.timeRange})`;

    const bodyTitle = BODY_CLASSES[selectedBodyType]?.title || currentBody.label;
    const segmentTitle =
      selectedSegmentType === 'premium' ? 'Премиум / Люкс' : 'Стандарт / Бизнес';
    const carSummary = `${carMake} ${carModel}`.trim() || 'Автомобиль';

    setSubmitting(true);
    try {
      const booking = await apiFetch<Booking>(
        `/api/studios/${encodeURIComponent(company.slug)}/bookings`,
        {
          method: 'POST',
          body: JSON.stringify({
            serviceIds: selectedServiceIds,
            clientName: clientName.trim(),
            clientPhone: clientPhone.trim(),
            carMake: carMake.trim() || 'Авто',
            carModel: carModel.trim() || currentBody.shortLabel,
            bodyClass: selectedBodyType,
            segmentClass: selectedSegmentType,
            startsAt,
            website,
            idempotencyKey,
            comment: `Время: ${intervalLabel} • Кузов: ${bodyTitle} (${segmentTitle})`,
          }),
        },
      );

      setIdempotencyKey(
        typeof crypto !== 'undefined' && crypto.randomUUID
          ? crypto.randomUUID()
          : 'bkey-' + Math.random().toString(36).slice(2),
      );

      onBookingCreated(booking);

      const waUrl = buildWhatsAppLink(company, booking, {
        bodyTypeName: `${bodyTitle} (${segmentTitle})`,
        intervalName: intervalLabel,
        customTotal: booking.total_price_from,
        carClassification: `${carSummary} (${bodyTitle} • ${
          selectedSegmentType === 'premium' ? 'Премиум' : 'Стандарт'
        })`,
      });

      const isMobile =
        typeof navigator !== 'undefined' &&
        /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(
          navigator.userAgent,
        );

      if (isMobile) {
        window.location.href = waUrl;
      } else {
        try {
          window.open(waUrl, '_blank', 'noopener,noreferrer');
        } catch {
          // Confirmation modal provides direct WhatsApp button
        }
      }
    } catch (err: unknown) {
      setFormError(
        err instanceof Error
          ? err.message
          : 'Ошибка при сохранении заявки. Попробуйте еще раз.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  const selectedInterval =
    TIME_INTERVALS.find((i) => i.id === selectedIntervalId) ||
    TIME_INTERVALS[1]!;

  const { ref: sectionRef, visible } = useScrollReveal<HTMLElement>();

  return (
    <section
      ref={sectionRef}
      id="booking-section"
      className={`reveal-section ${visible ? 'is-visible' : ''} scroll-mt-24 mx-auto max-w-4xl px-4 py-12 sm:px-6`}
    >
      <div className="border-b border-white/[0.08] pb-4">
        <div className="font-mono-tag text-[11px] font-medium uppercase tracking-wider text-zinc-500">
          // 03 ОНЛАЙН-ЗАПИСЬ
        </div>
        <h2
          className="mt-1 font-bold tracking-tight text-white leading-tight [text-wrap:balance]"
          style={{
            fontSize: 'clamp(22px, 5vw, 32px)',
            letterSpacing: '-0.02em',
          }}
        >
          <span>Оформление заявки</span>{' '}
          <span className="text-zinc-500 font-normal">
            · Дата, время и контакт
          </span>
        </h2>
      </div>

      {/* Selected Services Summary Strip */}
      <div className="mt-8 liquid-glass rounded-[20px] p-4 sm:p-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="text-xs font-medium text-zinc-400">
              Выбранный комплекс ({selectedServices.length}):
            </div>
            <div className="mt-1 text-sm font-bold text-white">
              {selectedServices.length > 0
                ? selectedServices.map((s) => s.name).join(' + ')
                : 'Услуги не выбраны'}
            </div>
          </div>

          <div className="flex items-baseline gap-2 tnum">
            <span className="text-xs text-zinc-400">
              {currentBody.shortLabel}
            </span>
            <span className="text-zinc-600">•</span>
            <span className="text-xs text-zinc-400">
              {selectedSegmentType === 'premium' ? 'Премиум' : 'Стандарт'}
            </span>
            <span className="text-zinc-600">•</span>
            <span
              key={`summary-total-${totalPrice}`}
              className="animate-price-pop text-base sm:text-xl font-bold"
              style={{ color: 'var(--s-accent-text)' }}
            >
              от {totalPrice.toLocaleString('ru-RU')} ₸
            </span>
          </div>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="mt-7 space-y-7">
        {/* 1. Date Rail */}
        <div>
          <label className="block font-mono-tag text-[11px] font-semibold uppercase tracking-wider text-zinc-400 mb-3">
            1. Выберите дату записи
          </label>

          <div
            role="radiogroup"
            aria-label="Выбор даты записи"
            className="flex gap-2.5 overflow-x-auto pb-2 no-scrollbar"
          >
            {upcomingDays.map((day) => {
              const isSelected = selectedDate === day.dateStr;
              return (
                <button
                  key={day.dateStr}
                  type="button"
                  role="radio"
                  aria-checked={isSelected}
                  onClick={() => setSelectedDate(day.dateStr)}
                  className={`flex flex-col items-center justify-center min-w-[74px] h-[76px] flex-shrink-0 rounded-[16px] border transition-all duration-200 cursor-pointer focus:outline-none active:scale-[0.97] ${
                    isSelected
                      ? 'border-white bg-white text-black font-bold shadow-lg shadow-white/10 scale-[1.02]'
                      : 'liquid-tile text-zinc-300'
                  }`}
                >
                  <span
                    className={`text-[11px] font-semibold ${
                      isSelected ? 'text-black/65' : 'text-zinc-500'
                    }`}
                  >
                    {day.weekdayName}
                  </span>
                  <span className="tnum text-lg font-bold leading-tight mt-0.5">
                    {day.dayNum}
                  </span>
                  <span
                    className={`text-[10px] mt-0.5 font-medium ${
                      isSelected ? 'text-black/75' : 'text-zinc-400'
                    }`}
                  >
                    {day.label}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* 2. Свободные слоты для записи */}
        <div>
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <label className="block font-mono-tag text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
              2.{' '}
              {liveSlots.length > 0
                ? 'Выберите свободное время заезда в бокс'
                : 'Выберите удобное время для визита'}
            </label>
            {liveSlots.length > 0 && (
              <span
                className="inline-flex items-center gap-1.5 text-[11px] font-semibold px-3 py-1 rounded-full border"
                style={{
                  color: 'var(--s-accent-text)',
                  background: 'rgba(var(--s-accent-rgb), 0.12)',
                  borderColor: 'rgba(var(--s-accent-rgb), 0.28)',
                }}
              >
                <span
                  className="w-1.5 h-1.5 rounded-full animate-pulse"
                  style={{ background: 'var(--s-accent)' }}
                />
                Свободные боксы ({company.boxes_count} поста)
              </span>
            )}
          </div>

          {loadingSlots && (
            <div className="flex items-center justify-center p-6 rounded-[18px] liquid-glass">
              <SpinnerGap
                size={22}
                className="animate-spin mr-2.5"
                style={{ color: 'var(--s-accent)' }}
              />
              <span className="text-xs text-zinc-400">
                Проверяем свободные боксы...
              </span>
            </div>
          )}

          {!loadingSlots && liveSlots.length > 0 && (
            <div
              role="radiogroup"
              aria-label="Выбор времени записи"
              className="grid grid-cols-3 sm:grid-cols-6 gap-2.5"
            >
              {liveSlots.map((slot) => {
                const isSelected = selectedSlotTime === slot.formatted_time;
                return (
                  <button
                    key={slot.formatted_time}
                    type="button"
                    role="radio"
                    aria-checked={isSelected}
                    onClick={() => setSelectedSlotTime(slot.formatted_time)}
                    className={`h-13 rounded-[14px] border tnum text-sm font-bold transition-all duration-200 cursor-pointer flex flex-col items-center justify-center active:scale-[0.97] ${
                      isSelected
                        ? 'border-white bg-white text-black shadow-lg shadow-white/10 scale-[1.02]'
                        : 'liquid-tile text-zinc-300'
                    }`}
                  >
                    <span>{slot.formatted_time}</span>
                    <span
                      className={`text-[9.5px] font-medium ${
                        isSelected ? 'text-black/65' : 'text-zinc-500'
                      }`}
                    >
                      своб. {slot.free_boxes}
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          {!loadingSlots && liveSlots.length === 0 && (
            <div>
              {slotsMessage && (
                <div className="mb-3 rounded-[14px] border border-amber-400/25 bg-amber-400/10 p-3 text-xs text-amber-200 flex items-center gap-2">
                  <Clock size={16} className="text-amber-300 flex-shrink-0" />
                  <span>{slotsMessage}. Выберите желаемый интервал:</span>
                </div>
              )}

              <div
                role="radiogroup"
                aria-label="Выбор интервала времени визита"
                className="grid grid-cols-1 sm:grid-cols-3 gap-3"
              >
                {TIME_INTERVALS.map((interval) => {
                  const isSelected = selectedIntervalId === interval.id;
                  return (
                    <button
                      key={interval.id}
                      type="button"
                      role="radio"
                      aria-checked={isSelected}
                      onClick={() => setSelectedIntervalId(interval.id)}
                      className={`group flex items-center sm:flex-col justify-between sm:justify-center gap-3 p-4 rounded-[16px] border transition-all duration-200 cursor-pointer focus:outline-none text-left sm:text-center active:scale-[0.98] ${
                        isSelected
                          ? 'border-white bg-white text-black shadow-lg shadow-white/10 scale-[1.01]'
                          : 'liquid-tile text-zinc-300'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 sm:flex-col">
                        <span className="flex items-center justify-center">
                          {interval.icon(isSelected)}
                        </span>
                        <span className="font-bold text-sm sm:text-base leading-tight">
                          {interval.title}
                        </span>
                      </div>

                      <span
                        className={`tnum text-xs font-semibold ${
                          isSelected
                            ? 'text-black/70'
                            : 'text-zinc-500 group-hover:text-zinc-400'
                        }`}
                      >
                        {interval.timeRange}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* 3. Contact & Vehicle Fields */}
        <div className="space-y-4 pt-1" ref={searchContainerRef}>
          <label className="block font-mono-tag text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
            3. Данные клиента и автомобиля
          </label>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor={`client-name-${formUid}`}
                className="block text-xs font-medium text-zinc-400 mb-1.5"
              >
                Ваше имя{' '}
                <span style={{ color: 'var(--s-accent-text)' }}>*</span>
              </label>
              <input
                id={`client-name-${formUid}`}
                type="text"
                autoComplete="name"
                required
                value={clientName}
                onChange={(e) => setClientName(e.target.value)}
                placeholder="Как к вам обращаться"
                className={`s-input w-full h-12 px-4 text-[16px] ${
                  highlightField === 'name'
                    ? '!border-amber-400 ring-2 ring-amber-400/35 animate-pulse'
                    : ''
                }`}
              />
            </div>

            <div>
              <label
                htmlFor={`client-phone-${formUid}`}
                className="block text-xs font-medium text-zinc-400 mb-1.5"
              >
                Телефон WhatsApp{' '}
                <span style={{ color: 'var(--s-accent-text)' }}>*</span>
              </label>
              <input
                id={`client-phone-${formUid}`}
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                required
                value={clientPhone}
                onChange={handlePhoneChange}
                placeholder="+7 (___) ___-__-__"
                className={`s-input w-full h-12 px-4 tnum text-[16px] ${
                  highlightField === 'phone'
                    ? '!border-amber-400 ring-2 ring-amber-400/35 animate-pulse'
                    : ''
                }`}
              />
            </div>

            <div className="relative">
              <label
                htmlFor={`car-make-${formUid}`}
                className="block text-xs font-medium text-zinc-400 mb-1.5"
              >
                Марка авто{' '}
                <span className="text-zinc-500">
                  (например: Toyota, BMW, Li)
                </span>
              </label>
              <input
                id={`car-make-${formUid}`}
                type="text"
                value={carMake}
                onChange={(e) => {
                  const val = e.target.value;
                  setCarMake(val);
                  handleCarInput(val, carModel);
                }}
                onFocus={() => {
                  if (suggestions.length > 0) setShowSuggestions(true);
                }}
                placeholder="Toyota, BMW, Li Auto, Zeekr..."
                className="s-input w-full h-12 px-4 text-[16px]"
              />
            </div>

            <div className="relative">
              <label
                htmlFor={`car-model-${formUid}`}
                className="block text-xs font-medium text-zinc-400 mb-1.5"
              >
                Модель авто{' '}
                <span className="text-zinc-500">
                  (например: Camry, X5, L9)
                </span>
              </label>
              <input
                id={`car-model-${formUid}`}
                type="text"
                value={carModel}
                onChange={(e) => {
                  const val = e.target.value;
                  setCarModel(val);
                  handleCarInput(carMake, val);
                }}
                onFocus={() => {
                  if (suggestions.length > 0) setShowSuggestions(true);
                }}
                placeholder="Camry, Prado, X5, L9, Zeekr 001..."
                className="s-input w-full h-12 px-4 text-[16px]"
              />

              {showSuggestions && suggestions.length > 0 && (
                <div className="absolute top-[calc(100%+6px)] inset-x-0 z-50 rounded-[16px] border border-white/[0.14] bg-[#141716]/95 p-1.5 shadow-2xl backdrop-blur-2xl divide-y divide-white/[0.06]">
                  <div className="px-3 py-1.5 text-[10.5px] uppercase tracking-wider text-zinc-500">
                    Подсказки моделей:
                  </div>
                  {suggestions.map((item) => {
                    const bName = BODY_CLASSES[item.bodyClass]?.title || '';
                    const sName =
                      SEGMENT_CLASSES[item.segmentClass]?.shortTitle || '';
                    const isPrem = item.segmentClass === 'premium';

                    return (
                      <button
                        key={item.fullName}
                        type="button"
                        onClick={() => handleSelectSuggestion(item)}
                        className="w-full flex items-center justify-between p-2.5 rounded-[10px] text-left hover:bg-white/[0.07] transition-colors cursor-pointer group"
                      >
                        <div className="min-w-0">
                          <div className="font-semibold text-xs sm:text-sm text-white truncate">
                            {item.fullName}
                          </div>
                          <div className="text-[11px] text-zinc-400">
                            {bName} • {sName}
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 flex-shrink-0">
                          {isPrem && (
                            <span
                              className="text-[10px] px-2 py-0.5 rounded-full font-bold"
                              style={{
                                background: 'rgba(var(--s-accent-rgb), 0.16)',
                                color: 'var(--s-accent-text)',
                              }}
                            >
                              Премиум
                            </span>
                          )}
                          <CaretRight
                            size={14}
                            className="text-zinc-500 group-hover:text-white"
                          />
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {detectedBadge && (
            <div
              onClick={() => {
                document
                  .getElementById('services-section')
                  ?.scrollIntoView({ behavior: 'smooth' });
              }}
              style={{
                borderColor: 'rgba(var(--s-accent-rgb), 0.34)',
                background: 'rgba(var(--s-accent-rgb), 0.11)',
                color: 'var(--s-accent-text)',
              }}
              className="mt-2.5 inline-flex items-center gap-2 rounded-full border px-4 py-2 text-xs transition-all cursor-pointer"
            >
              <Sparkle size={15} weight="fill" className="flex-shrink-0" />
              <span className="font-semibold">{detectedBadge}</span>
              <span className="text-[11px] underline underline-offset-2 ml-1">
                изменить
              </span>
            </div>
          )}

          {/* Anti-bot Honeypot */}
          <div className="hidden" aria-hidden="true">
            <input
              type="text"
              name="website"
              value={website}
              onChange={(e) => setWebsite(e.target.value)}
              tabIndex={-1}
              autoComplete="off"
            />
          </div>
        </div>

        {formError && (
          <div className="rounded-[14px] border border-red-400/30 bg-red-500/10 p-3.5 text-xs text-red-200 flex items-start gap-2">
            <WarningCircle
              size={16}
              className="text-red-400 flex-shrink-0 mt-0.5"
            />
            <span>{formError}</span>
          </div>
        )}

        {/* 4. Smart WhatsApp Action Button */}
        <div className="pt-2">
          <button
            type="submit"
            onClick={handleButtonClick}
            disabled={submitting}
            className={`flex min-h-[54px] w-full items-center justify-center gap-2.5 rounded-full px-6 text-sm sm:text-base font-bold transition-all duration-200 cursor-pointer ${
              isFormComplete && !submitting
                ? 'bg-[#25D366] text-[#09120c] hover:brightness-105 active:scale-[0.985] shadow-[0_0_0_3px_rgba(37,211,102,0.22),0_12px_28px_-6px_rgba(37,211,102,0.45)]'
                : 'liquid-tile text-zinc-400 hover:text-white'
            }`}
          >
            <WhatsappLogo
              size={22}
              weight="fill"
              className={isFormComplete ? 'text-[#09120c]' : 'text-zinc-500'}
            />
            <span>
              {submitting
                ? 'Оформление записи...'
                : isFormComplete
                  ? 'Записаться через WhatsApp →'
                  : 'Введите имя и телефон для записи через WhatsApp'}
            </span>
          </button>

          {isFormComplete && (
            <p className="mt-3 text-center text-[11px] text-zinc-400 flex items-center justify-center gap-1.5">
              <CheckCircle
                size={14}
                style={{ color: 'var(--s-accent-text)' }}
              />
              <span>
                {selectedDate} • {selectedSlotTime || selectedInterval.title} •
                Запись сохранится в базе и откроется чек в WhatsApp
              </span>
            </p>
          )}
        </div>
      </form>
    </section>
  );
};
