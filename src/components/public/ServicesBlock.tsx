import React from 'react'
import type { Service, Company } from '../../types/database'
import { Check, Clock, ArrowDown, Info } from '@phosphor-icons/react'
import { formatDurationHuman } from '../../lib/detailing-engine'

interface ServicesBlockProps {
  company?: Company
  services: Service[]
  selectedServiceIds: string[]
  onToggleService: (serviceId: string) => void
  onProceedToBooking: () => void
  brandColor?: string
}

export const ServicesBlock: React.FC<ServicesBlockProps> = ({
  company,
  services,
  selectedServiceIds,
  onToggleService,
  onProceedToBooking,
  brandColor = 'var(--accent, #F4F4F2)',
}) => {
  const selectedServices = services.filter((s) => selectedServiceIds.includes(s.id))
  const totalPrice = selectedServices.reduce((sum, s) => sum + s.price_from, 0)
  const isSumMode = company?.duration_calculation_mode === 'sum'
  const totalDuration = isSumMode
    ? selectedServices.reduce((sum, s) => sum + s.duration_minutes, 0)
    : (selectedServices.length ? Math.max(...selectedServices.map((s) => s.duration_minutes)) : 0)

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
              <span className="text-zinc-500 font-normal">· Выберите нужные позиции</span>
            </h2>
          </div>

          <div className="font-mono-tag text-xs text-zinc-400">
            {services.length} {services.length === 1 ? 'услуга' : services.length < 5 ? 'услуги' : 'услуг'}
          </div>
        </div>
      </div>

      {/* Editorial List-Rows (Clean horizontal rows with 1px dividers, NOT separated floating cards) */}
      <div className="mt-4 divide-y divide-white/[0.08] border-b border-white/[0.08]" role="list">
        {services.map((service) => {
          const isSelected = selectedServiceIds.includes(service.id)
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
                isSelected
                  ? 'bg-white/[0.05]'
                  : 'hover:bg-white/[0.02]'
              }`}
            >
              {/* Left Column: Checkbox indicator, Name, Description, Duration */}
              <div className="flex items-start gap-3.5 min-w-0">
                {/* Square checkbox indicator */}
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
                  от {service.price_from.toLocaleString('ru-RU')} ₸
                </span>
              </div>
            </div>
          )
        })}
      </div>

      {/* Floating / Sticky Calculation Bar (Mobile-first, safe-area padded) */}
      {selectedServices.length > 0 && (
        <aside
          aria-label="Итоговый расчет выбранных услуг"
          className="fixed inset-x-0 bottom-0 z-40 border-t border-white/[0.12] bg-[#0C0D0E]/95 px-4 pt-3.5 pb-[max(16px,env(safe-area-inset-bottom))] shadow-2xl backdrop-blur-md"
        >
          <div className="mx-auto flex max-w-4xl flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="flex items-center gap-2 font-mono-tag text-xs text-zinc-300">
                <span>Выбрано: {selectedServices.length}</span>
                <span className="text-zinc-600">/</span>
                <span>~{formatDurationHuman(totalDuration)}</span>
                <span className="text-zinc-600">/</span>
                <span className="font-bold text-white">
                  от {totalPrice.toLocaleString('ru-RU')} ₸
                </span>
              </div>

              <div className="mt-1 flex items-center gap-1.5 text-[11px] text-zinc-400">
                <Info size={13} className="flex-shrink-0 text-zinc-500" />
                <span className="truncate">Предварительно, итог после осмотра авто</span>
              </div>
            </div>

            <button
              type="button"
              onClick={onProceedToBooking}
              className="flex min-h-[46px] w-full sm:w-auto items-center justify-center gap-2 rounded-xl px-6 text-sm font-bold shadow-md transition-all hover:brightness-110 active:scale-[0.98] cursor-pointer"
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
