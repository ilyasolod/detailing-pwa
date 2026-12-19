'use client';

import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowDown,
  Check,
  Clock,
  Info,
  ShieldCheck,
  Sparkle,
} from '@phosphor-icons/react';
import type { Company, PricingMultipliers, Service } from '@/types/studio';
import { formatDurationHuman } from '@/lib/api';
import { useScrollReveal } from '@/hooks/useScrollReveal';
import {
  BODY_CLASSES,
  SEGMENT_CLASSES,
  type BodyClass,
  type SegmentClass,
} from '@/lib/carClassifier';

export type BodyType = BodyClass;
export type SegmentType = SegmentClass;

export interface BodyOption {
  id: BodyClass;
  label: string;
  shortLabel: string;
  subtext: string;
  defaultMultiplier: number;
  icon: (active: boolean) => React.ReactNode;
}

export const BODY_OPTIONS: BodyOption[] = [
  {
    id: 'sedan',
    label: BODY_CLASSES.sedan.title,
    shortLabel: BODY_CLASSES.sedan.shortTitle,
    subtext: BODY_CLASSES.sedan.subtext,
    defaultMultiplier: 1.0,
    icon: (active) => (
      <svg
        width="32"
        height="18"
        viewBox="0 0 32 18"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        className={
          active ? 'text-black' : 'text-zinc-400 group-hover:text-zinc-200'
        }
      >
        <path d="M3 13h2.5m19 0H29M5.5 13c0-1.4 1.1-2.5 2.5-2.5s2.5 1.1 2.5 2.5m11 0c0-1.4 1.1-2.5 2.5-2.5s2.5 1.1 2.5 2.5" />
        <path d="M3 13V10.5L6.5 7h6l4-4h7.5l4 4H29v6" />
      </svg>
    ),
  },
  {
    id: 'compact_suv',
    label: BODY_CLASSES.compact_suv.title,
    shortLabel: BODY_CLASSES.compact_suv.shortTitle,
    subtext: BODY_CLASSES.compact_suv.subtext,
    defaultMultiplier: 1.15,
    icon: (active) => (
      <svg
        width="32"
        height="19"
        viewBox="0 0 32 19"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        className={
          active ? 'text-black' : 'text-zinc-400 group-hover:text-zinc-200'
        }
      >
        <path d="M3 14h2.5m19 0H29M5.5 14c0-1.4 1.1-2.5 2.5-2.5s2.5 1.1 2.5 2.5m11 0c0-1.4 1.1-2.5 2.5-2.5s2.5 1.1 2.5 2.5" />
        <path d="M3 14v-4l4.5-4.5h8l4-3h6.5l3 3.5v8" />
      </svg>
    ),
  },
  {
    id: 'large_suv',
    label: BODY_CLASSES.large_suv.title,
    shortLabel: BODY_CLASSES.large_suv.shortTitle,
    subtext: BODY_CLASSES.large_suv.subtext,
    defaultMultiplier: 1.3,
    icon: (active) => (
      <svg
        width="32"
        height="20"
        viewBox="0 0 32 20"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        className={
          active ? 'text-black' : 'text-zinc-400 group-hover:text-zinc-200'
        }
      >
        <path d="M3 15h2m20 0h4M5 15c0-1.5 1.2-2.8 2.8-2.8s2.8 1.3 2.8 2.8m11.4 0c0-1.5 1.2-2.8 2.8-2.8s2.8 1.3 2.8 2.8" />
        <path d="M3 15V8.5L7.5 4h15l4 4.5V15" />
        <path d="M9 2.5h11" strokeWidth="1.4" strokeDasharray="1 1" />
      </svg>
    ),
  },
  {
    id: 'xxl_minivan',
    label: BODY_CLASSES.xxl_minivan.title,
    shortLabel: BODY_CLASSES.xxl_minivan.shortTitle,
    subtext: BODY_CLASSES.xxl_minivan.subtext,
    defaultMultiplier: 1.5,
    icon: (active) => (
      <svg
        width="32"
        height="20"
        viewBox="0 0 32 20"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        className={
          active ? 'text-black' : 'text-zinc-400 group-hover:text-zinc-200'
        }
      >
        <path d="M2 15h2m22 0h4M4 15c0-1.5 1.2-2.8 2.8-2.8s2.8 1.3 2.8 2.8m13.4 0c0-1.5 1.2-2.8 2.8-2.8s2.8 1.3 2.8 2.8" />
        <path d="M2 15V9l4-6h19v12" />
        <path d="M14 3v9M20 3v9" strokeWidth="1.2" />
      </svg>
    ),
  },
];

export function getEffectiveMultiplier(
  bodyType: BodyClass,
  segmentType: SegmentClass,
  customMultipliers?: PricingMultipliers,
): { bodyMul: number; segmentMul: number; totalMul: number } {
  const bodyMul =
    customMultipliers?.body?.[bodyType] ??
    BODY_CLASSES[bodyType]?.defaultMultiplier ??
    1.0;

  const segmentMul =
    customMultipliers?.segment?.[segmentType] ??
    SEGMENT_CLASSES[segmentType]?.defaultMultiplier ??
    1.0;

  const totalMul = Number((bodyMul * segmentMul).toFixed(3));
  return { bodyMul, segmentMul, totalMul };
}

export function calculateServicePrice(
  basePrice: number,
  bodyMultiplier = 1.0,
  segmentMultiplier = 1.0,
  isFixed = false,
): number {
  if (isFixed) return basePrice;
  const combined = bodyMultiplier * segmentMultiplier;
  if (combined === 1.0) return basePrice;
  return Math.round((basePrice * combined) / 1000) * 1000;
}

interface ServicesBlockProps {
  company: Company;
  services: Service[];
  selectedServiceIds: string[];
  selectedBodyType: BodyClass;
  selectedSegmentType: SegmentClass;
  onSelectBodyType: (body: BodyClass) => void;
  onSelectSegmentType: (segment: SegmentClass) => void;
  onProceedToBooking: () => void;
  onToggleService: (serviceId: string) => void;
  isBookingVisible?: boolean;
}

export const ServicesBlock: React.FC<ServicesBlockProps> = ({
  company,
  services,
  selectedServiceIds,
  selectedBodyType,
  selectedSegmentType,
  onSelectBodyType,
  onSelectSegmentType,
  onToggleService,
  onProceedToBooking,
  isBookingVisible = false,
}) => {
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    setMounted(true);
  }, []);

  const multipliers = company?.pricing_multipliers;
  const { bodyMul, segmentMul, totalMul } = getEffectiveMultiplier(
    selectedBodyType,
    selectedSegmentType,
    multipliers,
  );

  const currentBody =
    BODY_OPTIONS.find((b) => b.id === selectedBodyType) || BODY_OPTIONS[0]!;

  const selectedServices = services.filter((s) =>
    selectedServiceIds.includes(s.id),
  );
  const totalPrice = selectedServices.reduce(
    (sum, s) =>
      sum +
      calculateServicePrice(s.price_from, bodyMul, segmentMul, Boolean(s.is_fixed)),
    0,
  );

  const { ref: sectionRef, visible } = useScrollReveal<HTMLElement>();
  const priceKey = `${selectedBodyType}-${selectedSegmentType}`;

  return (
    <section
      id="services-section"
      ref={sectionRef}
      className={`reveal-section ${visible ? 'is-visible' : ''} scroll-mt-24 mx-auto max-w-4xl px-4 py-12 sm:px-6`}
    >
      <div className="border-b border-white/[0.08] pb-4">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div>
            <div className="font-mono-tag text-[11px] font-medium uppercase tracking-wider text-zinc-500">
              // 02 УСЛУГИ И СТОИМОСТЬ
            </div>
            <h2
              className="mt-1 font-bold tracking-tight text-white leading-tight [text-wrap:balance]"
              style={{
                fontSize: 'clamp(22px, 5vw, 32px)',
                letterSpacing: '-0.02em',
              }}
            >
              <span>Прайс-лист</span>{' '}
              <span className="text-zinc-500 font-normal">
                · Класс авто и услуги
              </span>
            </h2>
          </div>

          <div className="tnum text-xs text-zinc-400">
            {services.length}{' '}
            {services.length === 1
              ? 'услуга'
              : services.length < 5
                ? 'услуги'
                : 'услуг'}
          </div>
        </div>
      </div>

      {/* Two-Level Car Class Selector (Dark Liquid Glass Panel) */}
      <div className="mt-8 space-y-5 liquid-glass rounded-[22px] p-4 sm:p-5">
        {/* Level A: Body Size */}
        <div>
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-mono-tag font-semibold uppercase tracking-wider text-zinc-300 flex items-center gap-2">
              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-white/10 text-[10px] text-white">
                А
              </span>
              <span>Габарит и тип кузова:</span>
            </span>
            <span className="text-[11px] font-mono-tag text-zinc-400">
              Коэфф. кузова: <span className="font-bold text-white">×{bodyMul}</span>
            </span>
          </div>

          <div
            role="radiogroup"
            aria-label="Выбор габарита и типа кузова"
            className="grid grid-cols-2 sm:grid-cols-4 gap-2.5"
          >
            {BODY_OPTIONS.map((option) => {
              const isSelected = selectedBodyType === option.id;
              const optMultiplier =
                multipliers?.body?.[option.id] ?? option.defaultMultiplier;

              return (
                <button
                  key={option.id}
                  type="button"
                  role="radio"
                  aria-checked={isSelected}
                  onClick={() => onSelectBodyType(option.id)}
                  className={`group relative flex flex-col items-start justify-between p-3.5 rounded-[16px] border text-left transition-all duration-200 cursor-pointer select-none focus:outline-none active:scale-[0.975] ${
                    isSelected
                      ? 'border-white bg-white text-black shadow-lg shadow-white/10 scale-[1.01]'
                      : 'liquid-tile text-zinc-300'
                  }`}
                >
                  <div className="w-full flex items-center justify-between mb-2">
                    {option.icon(isSelected)}
                    <span
                      className={`tnum text-[10px] px-1.5 py-0.5 rounded-full font-bold ${
                        isSelected
                          ? 'bg-black/10 text-black'
                          : 'bg-white/[0.07] text-zinc-400'
                      }`}
                    >
                      {optMultiplier === 1.0 ? '1.0' : `×${optMultiplier}`}
                    </span>
                  </div>

                  <div className="w-full min-w-0">
                    <div className="font-bold text-xs sm:text-sm leading-tight truncate">
                      {option.label}
                    </div>
                    <div
                      className={`mt-1 text-[11px] leading-snug line-clamp-2 ${
                        isSelected ? 'text-black/70' : 'text-zinc-500'
                      }`}
                    >
                      {option.subtext}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Level B: Segment Switch */}
        <div className="pt-3.5 border-t border-white/[0.07]">
          <div className="flex items-center justify-between mb-2.5">
            <span className="text-xs font-mono-tag font-semibold uppercase tracking-wider text-zinc-300 flex items-center gap-2">
              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-white/10 text-[10px] text-white">
                Б
              </span>
              <span>Сегмент автомобиля:</span>
            </span>
            <span className="text-[11px] font-mono-tag text-zinc-400">
              Коэфф. сегмента:{' '}
              <span className="font-bold text-white">×{segmentMul}</span>
            </span>
          </div>

          <div
            role="radiogroup"
            aria-label="Выбор сегмента автомобиля"
            className="grid grid-cols-1 sm:grid-cols-2 gap-2 p-1 rounded-[16px] bg-black/30 border border-white/[0.08]"
          >
            <button
              type="button"
              role="radio"
              aria-checked={selectedSegmentType === 'standard'}
              onClick={() => onSelectSegmentType('standard')}
              className={`group flex items-center justify-between py-2.5 px-3.5 rounded-[12px] text-xs sm:text-sm transition-all duration-200 cursor-pointer select-none focus:outline-none active:scale-[0.985] ${
                selectedSegmentType === 'standard'
                  ? 'bg-white text-black font-bold shadow-md'
                  : 'text-zinc-400 hover:text-zinc-200 hover:bg-white/[0.04]'
              }`}
            >
              <div className="flex items-center gap-2 min-w-0">
                <ShieldCheck
                  size={18}
                  weight={selectedSegmentType === 'standard' ? 'fill' : 'regular'}
                  className={
                    selectedSegmentType === 'standard'
                      ? 'text-black'
                      : 'text-zinc-400'
                  }
                />
                <div className="text-left">
                  <div className="font-bold leading-tight">Стандарт / Бизнес</div>
                  <div
                    className={`text-[10px] truncate ${
                      selectedSegmentType === 'standard'
                        ? 'text-black/70'
                        : 'text-zinc-500'
                    }`}
                  >
                    Базовый регламент ухода
                  </div>
                </div>
              </div>
              <span
                className={`tnum text-[10px] px-2 py-0.5 rounded-full font-bold ${
                  selectedSegmentType === 'standard'
                    ? 'bg-black/10 text-black'
                    : 'bg-white/[0.06] text-zinc-400'
                }`}
              >
                ×1.0
              </span>
            </button>

            <button
              type="button"
              role="radio"
              aria-checked={selectedSegmentType === 'premium'}
              onClick={() => onSelectSegmentType('premium')}
              style={
                selectedSegmentType === 'premium'
                  ? {
                      background: 'var(--s-accent)',
                      color: 'var(--s-on-accent)',
                      boxShadow:
                        '0 8px 20px -6px rgba(var(--s-accent-rgb), 0.45)',
                    }
                  : undefined
              }
              className={`group flex items-center justify-between py-2.5 px-3.5 rounded-[12px] text-xs sm:text-sm transition-all duration-200 cursor-pointer select-none focus:outline-none active:scale-[0.985] ${
                selectedSegmentType === 'premium'
                  ? 'font-bold'
                  : 'text-zinc-400 hover:text-zinc-200 hover:bg-white/[0.04]'
              }`}
            >
              <div className="flex items-center gap-2 min-w-0">
                <Sparkle
                  size={18}
                  weight={selectedSegmentType === 'premium' ? 'fill' : 'regular'}
                />
                <div className="text-left min-w-0">
                  <div className="font-bold leading-tight flex items-center gap-1.5">
                    <span>Премиум / Люкс</span>
                    <span className="text-[9px] uppercase px-1.5 py-0.5 rounded-full bg-black/15">
                      Сложный уход
                    </span>
                  </div>
                  <div className="text-[10px] truncate opacity-80">
                    BMW, Mercedes, Porsche, Li, Zeekr...
                  </div>
                </div>
              </div>
              <span
                className={`tnum text-[10px] px-2 py-0.5 rounded-full font-bold ${
                  selectedSegmentType === 'premium'
                    ? 'bg-black/15'
                    : 'bg-white/[0.06] text-zinc-400'
                }`}
              >
                ×{segmentMul}
              </span>
            </button>
          </div>
        </div>

        {/* Micro status strip */}
        <div className="pt-2 flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono-tag text-zinc-400">
          <div className="flex items-center gap-1.5">
            <span
              className="h-1.5 w-1.5 rounded-full"
              style={{ background: 'var(--s-accent)' }}
            />
            <span>
              Итоговый расчет: {currentBody.shortLabel} •{' '}
              {selectedSegmentType === 'premium' ? 'Премиум' : 'Стандарт'}
            </span>
          </div>
          <span className="text-zinc-500">
            Итоговый множитель: <strong className="text-white">×{totalMul}</strong>
          </span>
        </div>
      </div>

      {/* Service Rows */}
      <div
        className="mt-8 divide-y divide-white/[0.08] border-b border-white/[0.08]"
        role="list"
      >
        {services.map((service) => {
          const isSelected = selectedServiceIds.includes(service.id);
          const isFixed = Boolean(service.is_fixed);
          const computedPrice = calculateServicePrice(
            service.price_from,
            bodyMul,
            segmentMul,
            isFixed,
          );

          return (
            <div
              key={service.id}
              role="checkbox"
              aria-checked={isSelected}
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === ' ' || e.key === 'Enter') {
                  e.preventDefault();
                  onToggleService(service.id);
                }
              }}
              onClick={() => onToggleService(service.id)}
              className={`group relative flex flex-col sm:flex-row sm:items-center justify-between gap-4 py-5 px-3.5 -mx-3.5 rounded-[18px] transition-all duration-200 cursor-pointer focus:outline-none active:scale-[0.992] ${
                isSelected
                  ? 'bg-white/[0.055] shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]'
                  : 'hover:bg-white/[0.03]'
              }`}
            >
              <div className="flex items-start gap-3.5 min-w-0">
                <div
                  style={
                    isSelected
                      ? {
                          background: 'var(--s-accent)',
                          color: 'var(--s-on-accent)',
                          borderColor: 'transparent',
                        }
                      : undefined
                  }
                  className={`mt-0.5 flex h-5 w-5 flex-shrink-0 items-center justify-center rounded-[7px] border transition-all duration-200 ${
                    isSelected
                      ? 'scale-105'
                      : 'border-white/20 bg-white/[0.03] group-hover:border-white/40'
                  }`}
                >
                  {isSelected && <Check size={14} weight="bold" />}
                </div>

                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-base font-semibold text-white group-hover:text-zinc-100 transition-colors">
                      {service.name}
                    </h3>
                    {isFixed && (
                      <span className="font-mono-tag text-[10px] uppercase font-bold px-2 py-0.5 rounded-full bg-zinc-800 text-zinc-300 border border-white/10">
                        Фикс. цена
                      </span>
                    )}
                  </div>

                  {service.description && (
                    <p className="mt-1 text-xs sm:text-sm text-zinc-400 line-clamp-2 leading-relaxed">
                      {service.description}
                    </p>
                  )}

                  <div className="mt-2 flex items-center gap-3 text-xs text-zinc-400">
                    <span className="inline-flex items-center gap-1 font-mono-tag">
                      <Clock size={13} className="text-zinc-500" />~
                      {formatDurationHuman(service.duration_minutes)}
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex items-baseline justify-between sm:flex-col sm:items-end sm:justify-center flex-shrink-0 pt-1 sm:pt-0 pl-8 sm:pl-0">
                <span className="sm:hidden text-xs text-zinc-400">
                  Стоимость:
                </span>
                <span
                  key={`${service.id}-${priceKey}`}
                  className="animate-price-pop tnum text-base sm:text-lg font-bold text-white whitespace-nowrap"
                >
                  от {computedPrice.toLocaleString('ru-RU')} ₸
                </span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Floating Dark Liquid Glass Calculation Bar */}
      {mounted &&
        selectedServices.length > 0 &&
        createPortal(
          <aside
            aria-label="Итоговый расчет выбранных услуг"
            style={{
              bottom: 'max(12px, env(safe-area-inset-bottom))',
              ...((company?.design_settings?.primary_color
                ? {
                    ['--s-accent' as string]:
                      company.design_settings.primary_color,
                  }
                : {}) as React.CSSProperties),
            }}
            className={`fixed inset-x-0 z-50 px-3 sm:px-4 transition-all duration-300 ease-out ${
              isBookingVisible
                ? 'translate-y-[150%] opacity-0 pointer-events-none'
                : 'translate-y-0 opacity-100'
            }`}
          >
            <div className="mx-auto max-w-4xl rounded-[22px] sm:rounded-[24px] border border-white/[0.15] bg-[#121514]/92 p-3.5 sm:px-6 sm:py-3.5 shadow-[0_24px_60px_-14px_rgba(0,0,0,0.92),inset_0_1px_0_rgba(255,255,255,0.14)] backdrop-blur-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 font-mono-tag text-xs sm:text-sm text-zinc-300">
                  <span>Выбрано: {selectedServices.length} усл.</span>
                  <span className="text-zinc-600">•</span>
                  <span>{currentBody.shortLabel}</span>
                  <span className="text-zinc-600">•</span>
                  <span>
                    {selectedSegmentType === 'premium' ? 'Премиум' : 'Стандарт'}
                  </span>
                  <span className="text-zinc-600">•</span>
                  <span
                    key={priceKey}
                    className="animate-price-pop font-bold text-white text-sm sm:text-base"
                  >
                    от {totalPrice.toLocaleString('ru-RU')} ₸
                  </span>
                </div>

                <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-zinc-400">
                  <Info size={13} className="flex-shrink-0 text-zinc-500" />
                  <span className="truncate">
                    Предварительно, итог после осмотра авто
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={onProceedToBooking}
                className="s-btn-brand flex min-h-[46px] w-full sm:w-auto items-center justify-center gap-2 px-6 text-sm cursor-pointer flex-shrink-0 active:scale-[0.98]"
              >
                <span>Перейти к записи</span>
                <ArrowDown size={16} weight="bold" />
              </button>
            </div>
          </aside>,
          document.body,
        )}
    </section>
  );
};
