import React from 'react'
import type { Service, Company } from '../../types/database'
import { Check, Clock, ArrowDown, Info } from '@phosphor-icons/react'
import { formatDurationHuman } from '../../lib/detailing-engine'

export type BodyType = 'sedan' | 'crossover' | 'suv'

export interface BodyOption {
  id: BodyType
  label: string
  shortLabel: string
  multiplier: number
  icon: (active: boolean) => React.ReactNode
}

export const BODY_OPTIONS: BodyOption[] = [
  {
    id: 'sedan',
    label: 'Седан / Купе',
    shortLabel: 'Седан',
    multiplier: 1.0,
    icon: (active) => (
      <svg
        width="22"
        height="12"
        viewBox="0 0 28 14"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        className={active ? 'text-black' : 'text-zinc-400 group-hover:text-zinc-200'}
      >
        {/* Sleek sedan silhouette */}
        <path d="M2 10h2.5m19 0H26M4.5 10c0-1.2.9-2 2-2s2 .8 2 2m11 0c0-1.2.9-2 2-2s2 .8 2 2" />
        <path d="M2 10V8.5L5 5.5h5l3-3h6l3.5 3H26v4.5" />
      </svg>
    ),
  },
  {
    id: 'crossover',
    label: 'Кроссовер / Универсал',
    shortLabel: 'Кроссовер',
    multiplier: 1.2,
    icon: (active) => (
      <svg
        width="22"
        height="13"
        viewBox="0 0 28 15"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        className={active ? 'text-black' : 'text-zinc-400 group-hover:text-zinc-200'}
      >
        {/* Crossover silhouette */}
        <path d="M2 11h2m20 0h2M4 11c0-1.2.9-2 2-2s2 .8 2 2m12 0c0-1.2.9-2 2-2s2 .8 2 2" />
        <path d="M2 11V8l3.5-3.5h7l3.5-2.5h7l2 3H26v6" />
      </svg>
    ),
  },
  {
    id: 'suv',
    label: 'Внедорожник / Минивэн',
    shortLabel: 'Внедорожник',
    multiplier: 1.4,
    icon: (active) => (
      <svg
        width="22"
        height="14"
        viewBox="0 0 28 16"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        className={active ? 'text-black' : 'text-zinc-400 group-hover:text-zinc-200'}
      >
        {/* Large SUV silhouette */}
        <path d="M2 12h2m20 0h2M4 12c0-1.3 1-2.2 2.2-2.2S8.4 10.7 8.4 12m11.2 0c0-1.3 1-2.2 2.2-2.2s2.2.9 2.2 2.2" />
        <path d="M2 12V7l4-4h15.5l3.5 3.5V12" />
      </svg>
    ),
  },
]

export function calculateServicePrice(basePrice: number, multiplier = 1.0): number {
  if (multiplier === 1.0) return basePrice
  return Math.round((basePrice * multiplier) / 1000) * 1000
}

interface ServicesBlockProps {
  company?: Company
  services: Service[]
  selectedServiceIds: string[]
  selectedBodyType: BodyType
  onSelectBodyType: (body: BodyType) => void
  onToggleService: (serviceId: string) => void
  onProceedToBooking: () => void
  isBookingVisible?: boolean
  brandColor?: string
}

export const ServicesBlock: React.FC<ServicesBlockProps> = ({
  services,
  selectedServiceIds,
  selectedBodyType,
  onSelectBodyType,
  onToggleService,
  onProceedToBooking,
  isBookingVisible = false,
  brandColor = 'var(--accent, #F4F4F2)',
}) => {
  const currentBody = BODY_OPTIONS.find((b) => b.id === selectedBodyType) || BODY_OPTIONS[0]!
  const multiplier = currentBody.multiplier

  const selectedServices = services.filter((s) => selectedServiceIds.includes(s.id))
  const totalPrice = selectedServices.reduce(
    (sum, s) => sum + calculateServicePrice(s.price_from, multiplier),
    0
  )

  return (
    <section id="services-section" className="mx-auto max-w-4xl px-4 py-12 sm:px-6">
      {/* Header with Monospace Micro-label and Two-Tone Title */}
      <div className="border-b border-white/[0.08] pb-4">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div>
            <div className="font-mono-tag text-[11px] font-medium uppercase tracking-wider text-zinc-500">
              // 02 УСЛУГИ И СТОИМОСТЬ
            </div>
            <h2
              className="mt-1 font-bold tracking-tight text-white leading-tight [text-wrap:balance]"
              style={{ fontSize: 'clamp(22px, 5vw, 32px)', letterSpacing: '-0.02em' }}
            >
              <span>Прайс-лист</span>{' '}
              <span className="text-zinc-500 font-normal">· Выберите кузов и услуги</span>
            </h2>
          </div>

          <div className="font-mono-tag text-xs text-zinc-400">
            {services.length} {services.length === 1 ? 'услуга' : services.length < 5 ? 'услуги' : 'услуг'}
          </div>
        </div>
      </div>

      {/* Body Type Segmented Control (Killer Feature: Instant calculation for Sedan, Crossover, SUV) */}
      <div className="mt-6">
        <div className="flex items-center justify-between mb-2.5">
          <label className="text-xs font-mono-tag font-semibold uppercase tracking-wider text-zinc-400">
            Тип кузова автомобиля:
          </label>
          <span className="text-[11px] font-mono-tag text-zinc-500">
            Коэффициент: {multiplier === 1.0 ? 'базовый' : `×${multiplier}`}
          </span>
        </div>

        <div
          role="radiogroup"
          aria-label="Выбор типа кузова автомобиля"
          className="grid grid-cols-3 gap-2 p-1 rounded-2xl bg-white/[0.03] border border-white/[0.08]"
        >
          {BODY_OPTIONS.map((option) => {
            const isSelected = selectedBodyType === option.id
            return (
              <button
                key={option.id}
                type="button"
                role="radio"
                aria-checked={isSelected}
                onClick={() => onSelectBodyType(option.id)}
                className={`group relative flex flex-col sm:flex-row items-center justify-center gap-2 py-3 px-2 sm:px-4 rounded-xl font-medium text-xs sm:text-sm transition-all duration-200 cursor-pointer select-none focus:outline-none ${
                  isSelected
                    ? 'bg-white text-black font-bold shadow-lg shadow-white/10 scale-[1.01]'
                    : 'text-zinc-400 hover:text-zinc-200 hover:bg-white/[0.04]'
                }`}
              >
                {option.icon(isSelected)}
                <span className="truncate">{option.label}</span>
              </button>
            )
          })}
        </div>
      </div>

      {/* Editorial List-Rows */}
      <div className="mt-6 divide-y divide-white/[0.08] border-b border-white/[0.08]" role="list">
        {services.map((service) => {
          const isSelected = selectedServiceIds.includes(service.id)
          const computedPrice = calculateServicePrice(service.price_from, multiplier)

          return (
            <div
              key={service.id}
              role="checkbox"
              aria-checked={isSelected}
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === ' ' || e.key === 'Enter') {
                  e.preventDefault()
                  onToggleService(service.id)
                }
              }}
              onClick={() => onToggleService(service.id)}
              className={`group relative flex flex-col sm:flex-row sm:items-center justify-between gap-4 py-5 px-3 -mx-3 rounded-xl transition-all duration-150 cursor-pointer focus:outline-none focus:ring-1 focus:ring-white/30 ${
                isSelected ? 'bg-white/[0.05]' : 'hover:bg-white/[0.02]'
              }`}
            >
              {/* Left Column: Checkbox indicator, Name, Description, Duration */}
              <div className="flex items-start gap-3.5 min-w-0">
                <div
                  className={`mt-0.5 flex h-5 w-5 flex-shrink-0 items-center justify-center rounded-md border transition-all ${
                    isSelected
                      ? 'border-transparent text-black'
                      : 'border-white/20 bg-white/[0.02] group-hover:border-white/40'
                  }`}
                  style={{
                    backgroundColor: isSelected ? brandColor : undefined,
                    color: isSelected ? 'var(--accent-text, #0C0D0E)' : undefined,
                  }}
                >
                  {isSelected && <Check size={14} weight="bold" />}
                </div>

                <div className="min-w-0">
                  <h3 className="text-base font-semibold text-white group-hover:text-zinc-100 transition-colors">
                    {service.name}
                  </h3>

                  {service.description && (
                    <p className="mt-1 text-xs sm:text-sm text-zinc-400 line-clamp-2 leading-relaxed">
                      {service.description}
                    </p>
                  )}

                  {/* Keep duration in service cards as required */}
                  <div className="mt-2 flex items-center gap-3 text-xs text-zinc-400">
                    <span className="inline-flex items-center gap-1 font-mono-tag">
                      <Clock size={13} className="text-zinc-500" />
                      ~{formatDurationHuman(service.duration_minutes)}
                    </span>
                  </div>
                </div>
              </div>

              {/* Right Column: Tabular price */}
              <div className="flex items-baseline justify-between sm:flex-col sm:items-end sm:justify-center flex-shrink-0 pt-1 sm:pt-0 pl-8 sm:pl-0">
                <span className="sm:hidden text-xs text-zinc-400">Стоимость:</span>
                <span className="font-mono-tag text-base sm:text-lg font-bold text-white whitespace-nowrap">
                  от {computedPrice.toLocaleString('ru-RU')} ₸
                </span>
              </div>
            </div>
          )
        })}
      </div>

      {/* Floating Sticky Calculation Bar (Fixed at bottom 12px, smoothly hides when booking is in view) */}
      {selectedServices.length > 0 && (
        <aside
          aria-label="Итоговый расчет выбранных услуг"
          className={`fixed bottom-3 inset-x-0 z-50 px-4 transition-all duration-300 ease-out ${
            isBookingVisible
              ? 'translate-y-[150%] opacity-0 pointer-events-none'
              : 'translate-y-0 opacity-100'
          }`}
        >
          <div className="mx-auto max-w-4xl rounded-2xl border border-white/[0.15] bg-[#0C0D0E]/95 p-3.5 sm:px-6 sm:py-3.5 shadow-2xl backdrop-blur-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2 font-mono-tag text-xs sm:text-sm text-zinc-300">
                <span>Выбрано: {selectedServices.length} усл.</span>
                <span className="text-zinc-600">•</span>
                <span className="text-zinc-300">{currentBody.shortLabel}</span>
                <span className="text-zinc-600">•</span>
                <span className="font-bold text-white text-sm sm:text-base">
                  от {totalPrice.toLocaleString('ru-RU')} ₸
                </span>
              </div>

              <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-zinc-400">
                <Info size={13} className="flex-shrink-0 text-zinc-500" />
                <span className="truncate">Предварительно, итог после осмотра авто</span>
              </div>
            </div>

            <button
              type="button"
              onClick={onProceedToBooking}
              className="flex min-h-[46px] w-full sm:w-auto items-center justify-center gap-2 rounded-xl px-6 text-sm font-bold shadow-md transition-all hover:brightness-110 active:scale-[0.98] cursor-pointer flex-shrink-0"
              style={{
                backgroundColor: brandColor,
                color: 'var(--accent-text, #0C0D0E)',
              }}
            >
              <span>Перейти к записи</span>
              <ArrowDown size={16} weight="bold" />
            </button>
          </div>
        </aside>
      )}
    </section>
  )
}
