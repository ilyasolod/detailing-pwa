import React, { useState, useEffect } from 'react'
import type { Company, Service, AvailableSlot, Booking } from '../../types/database'
import {
  Clock,
  WhatsappLogo,
  ArrowCounterClockwise,
  WarningCircle,
  CheckCircle,
} from '@phosphor-icons/react'
import { formatDurationHuman } from '../../lib/detailing-engine'
import {
  getAvailableSlots,
  submitBooking,
  buildWhatsAppLink,
} from '../../lib/data-provider'

interface BookingFormBlockProps {
  company: Company
  services: Service[]
  selectedServiceIds: string[]
  onBookingCreated: (booking: Booking) => void
  brandColor?: string
}

// Generate the upcoming calendar days
function getUpcomingDays(count = 14): Array<{ dateStr: string; label: string; weekdayName: string; dayNum: string }> {
  const days: Array<{ dateStr: string; label: string; weekdayName: string; dayNum: string }> = []
  const now = new Date()

  const weekdayNames = ['Вс', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб']
  const monthNames = [
    'янв', 'фев', 'мар', 'апр', 'май', 'июн',
    'июл', 'авг', 'сен', 'окт', 'ноя', 'дек',
  ]

  for (let i = 0; i < count; i++) {
    const d = new Date(now)
    d.setDate(d.getDate() + i)

    const year = d.getFullYear()
    const month = String(d.getMonth() + 1).padStart(2, '0')
    const day = String(d.getDate()).padStart(2, '0')
    const dateStr = `${year}-${month}-${day}`

    let label = `${d.getDate()} ${monthNames[d.getMonth()]}`
    if (i === 0) label = 'Сегодня'
    if (i === 1) label = 'Завтра'

    days.push({
      dateStr,
      label,
      weekdayName: weekdayNames[d.getDay()] ?? 'Пн',
      dayNum: day,
    })
  }

  return days
}

export const BookingFormBlock: React.FC<BookingFormBlockProps> = ({
  company,
  services,
  selectedServiceIds,
  onBookingCreated,
  brandColor = 'var(--accent, #F4F4F2)',
}) => {
  const maxDays = (company as any).max_days_ahead || 14
  const upcomingDays = getUpcomingDays(Math.min(Math.max(Number(maxDays) || 14, 1), 60))
  const [selectedDate, setSelectedDate] = useState<string>(upcomingDays[0]?.dateStr ?? '')
  const [slots, setSlots] = useState<AvailableSlot[]>([])
  const [slotsCustomMessage, setSlotsCustomMessage] = useState<string | null>(null)
  const [selectedSlot, setSelectedSlot] = useState<AvailableSlot | null>(null)
  const [loadingSlots, setLoadingSlots] = useState<boolean>(false)
  const [slotsError, setSlotsError] = useState<string | null>(null)
  const [slotsRetryCount, setSlotsRetryCount] = useState<number>(0)

  // Customer vehicle & contact inputs
  const [clientName, setClientName] = useState<string>('')
  const [clientPhone, setClientPhone] = useState<string>('+7 ')
  const [carMake, setCarMake] = useState<string>('')
  const [carModel, setCarModel] = useState<string>('')
  const [website, setWebsite] = useState<string>('') // Honeypot-поле защиты от спама

  // Submission state
  const [submitting, setSubmitting] = useState<boolean>(false)
  const [formError, setFormError] = useState<string | null>(null)
  const [idempotencyKey, setIdempotencyKey] = useState<string>(() =>
    typeof crypto !== 'undefined' && crypto.randomUUID
      ? crypto.randomUUID()
      : 'bkey-' + Math.random().toString(36).slice(2)
  )

  const selectedServices = services.filter((s) => selectedServiceIds.includes(s.id))
  const isSumMode = company.duration_calculation_mode === 'sum'
  const totalPrice = selectedServices.reduce((sum, s) => sum + s.price_from, 0)
  const totalDuration = isSumMode
    ? selectedServices.reduce((sum, s) => sum + s.duration_minutes, 0)
    : (selectedServices.length ? Math.max(...selectedServices.map((s) => s.duration_minutes)) : 0)

  // Validation flags
  const hasServices = selectedServices.length > 0
  const hasSlot = selectedSlot !== null
  const hasName = clientName.trim().length > 0
  const hasPhone = clientPhone.replace(/\D/g, '').length >= 11
  const hasCar = carMake.trim().length > 0 && carModel.trim().length > 0
  const isFormComplete = hasServices && hasSlot && hasName && hasPhone && hasCar

  // Human-readable missing requirement helper
  const getMissingRequirementText = (): string | null => {
    if (!hasServices) return 'Выберите хотя бы одну услугу в прайс-листе выше'
    if (!hasSlot) return 'Выберите удобное время в сетке слотов'
    if (!hasName) return 'Укажите ваше имя'
    if (!hasPhone) return 'Укажите номер телефона WhatsApp (+7...)'
    if (!hasCar) return 'Укажите марку и модель автомобиля'
    return null
  }

  // Fetch free slots when selected services or date changes
  useEffect(() => {
    let isCurrent = true
    if (!selectedServiceIds.length) {
      setSlots([])
      setSelectedSlot(null)
      setSlotsError(null)
      return
    }

    setLoadingSlots(true)
    setSelectedSlot(null)
    setSlotsError(null)

    getAvailableSlots(company.id, selectedServiceIds, selectedDate)
      .then((data) => {
        if (isCurrent) {
          setSlots(data)
          setSlotsCustomMessage((data as any).message || null)
          setSlotsError(null)
          if (data.length > 0 && data[0]) {
            setSelectedSlot(data[0])
          }
        }
      })
      .catch((err) => {
        if (isCurrent) {
          setSlots([])
          setSlotsCustomMessage(null)
          setSelectedSlot(null)
          setSlotsError(
            err instanceof Error
              ? err.message
              : 'Не удалось загрузить доступные интервалы с сервера.'
          )
        }
      })
      .finally(() => {
        if (isCurrent) setLoadingSlots(false)
      })

    return () => {
      isCurrent = false
    }
  }, [company.id, selectedServiceIds, selectedDate, slotsRetryCount])

  const handleRetrySlots = () => {
    setSlotsRetryCount((c) => c + 1)
  }

  const handlePhoneChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    let val = e.target.value
    if (!val.startsWith('+7')) val = '+7 '
    setClientPhone(val)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (submitting) return
    setFormError(null)

    if (!selectedServiceIds.length) {
      setFormError('Пожалуйста, выберите хотя бы одну услугу в каталоге выше')
      document.getElementById('services-section')?.scrollIntoView({ behavior: 'smooth' })
      return
    }

    if (!selectedSlot) {
      setFormError('Пожалуйста, выберите свободное время')
      return
    }

    if (!clientName.trim()) {
      setFormError('Пожалуйста, укажите ваше имя')
      return
    }

    const cleanDigits = clientPhone.replace(/\D/g, '')
    if (cleanDigits.length < 11) {
      setFormError('Пожалуйста, укажите корректный номер телефона (например, +7 707 123 45 67)')
      return
    }

    if (!carMake.trim() || !carModel.trim()) {
      setFormError('Пожалуйста, укажите марку и модель автомобиля')
      return
    }

    setSubmitting(true)
    try {
      const booking = await submitBooking({
        companyId: company.id,
        serviceIds: selectedServiceIds,
        clientName,
        clientPhone,
        carMake,
        carModel,
        startsAt: selectedSlot.starts_at,
        website,
        idempotencyKey,
      })

      // Generate a fresh idempotency key for any future booking attempts
      setIdempotencyKey(
        typeof crypto !== 'undefined' && crypto.randomUUID
          ? crypto.randomUUID()
          : 'bkey-' + Math.random().toString(36).slice(2)
      )

      // 1. Show confirmation modal in the app
      onBookingCreated(booking)

      // 2. Build WhatsApp link with complete reservation details
      const waUrl = buildWhatsAppLink(company, booking)

      // 3. Open WhatsApp: on Mobile redirect; on Desktop open in new tab
      const isMobile =
        typeof navigator !== 'undefined' &&
        /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent)

      if (isMobile) {
        window.location.href = waUrl
      } else {
        try {
          window.open(waUrl, '_blank', 'noopener,noreferrer')
        } catch {
          // Modal will have direct button
        }
      }
    } catch (err: unknown) {
      const rawMessage = err instanceof Error ? err.message : ''
      if (
        rawMessage.includes('только что было зарезервировано') ||
        rawMessage.includes('уже занято') ||
        rawMessage.includes('занято')
      ) {
        setFormError('Это время только что было занято другим клиентом. Пожалуйста, выберите другое время в списке.')
        handleRetrySlots()
      } else {
        setFormError(rawMessage || 'Ошибка при сохранении заявки. Попробуйте еще раз.')
      }
    } finally {
      setSubmitting(false)
    }
  }

  const missingText = getMissingRequirementText()

  return (
    <section id="booking-section" className="mx-auto max-w-4xl px-4 py-12 sm:px-6">
      {/* Header */}
      <div className="border-b border-white/[0.08] pb-4">
        <div className="font-mono-tag text-[11px] font-medium uppercase tracking-wider text-zinc-500">
          // 03 ОНЛАЙН-ЗАПИСЬ
        </div>
        <h2
          className="mt-1 font-bold tracking-tight text-white leading-tight [text-wrap:balance]"
          style={{ fontSize: 'clamp(22px, 5vw, 32px)', letterSpacing: '-0.02em' }}
        >
          <span>Оформление заявки</span>{' '}
          <span className="text-zinc-500 font-normal">· Дата, время и контакт</span>
        </h2>
      </div>

      {/* Selected Services Summary Strip */}
      <div className="mt-6 rounded-xl border border-white/[0.08] bg-white/[0.02] p-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <div className="font-mono-tag text-xs text-zinc-400">
              Выбранный комплекс ({selectedServices.length}):
            </div>
            <div className="mt-1 text-sm font-semibold text-white">
              {selectedServices.length > 0
                ? selectedServices.map((s) => s.name).join(' + ')
                : 'Услуги не выбраны'}
            </div>
          </div>

          <div className="flex items-baseline gap-2 font-mono-tag">
            <span className="text-xs text-zinc-400">~{formatDurationHuman(totalDuration)}</span>
            <span className="text-zinc-600">/</span>
            <span className="text-base font-bold text-white">
              от {totalPrice.toLocaleString('ru-RU')} ₸
            </span>
          </div>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="mt-8 space-y-8">
        {/* 1. Date Selection Rail */}
        <div>
          <label className="block text-xs font-mono-tag font-semibold uppercase tracking-wider text-zinc-400 mb-3">
            1. Выберите дату записи
          </label>

          <div
            role="radiogroup"
            aria-label="Выбор даты записи"
            className="flex gap-2.5 overflow-x-auto pb-2 no-scrollbar"
            style={{ scrollPaddingLeft: '4px' }}
          >
            {upcomingDays.map((day) => {
              const isSelected = selectedDate === day.dateStr
              return (
                <button
                  key={day.dateStr}
                  type="button"
                  role="radio"
                  aria-checked={isSelected}
                  onClick={() => setSelectedDate(day.dateStr)}
                  className={`flex flex-col items-center justify-center min-w-[70px] h-[72px] flex-shrink-0 rounded-xl border transition-all cursor-pointer focus:outline-none ${
                    isSelected
                      ? 'border-white bg-white text-black font-bold shadow-md'
                      : 'border-white/[0.08] bg-white/[0.02] text-zinc-300 hover:border-white/20 hover:bg-white/[0.04]'
                  }`}
                >
                  <span className={`text-[11px] font-mono-tag ${isSelected ? 'text-black/70' : 'text-zinc-500'}`}>
                    {day.weekdayName}
                  </span>
                  <span className="text-base font-mono-tag font-bold leading-tight mt-0.5">
                    {day.dayNum}
                  </span>
                  <span className={`text-[10px] mt-0.5 font-medium ${isSelected ? 'text-black/80' : 'text-zinc-400'}`}>
                    {day.label}
                  </span>
                </button>
              )
            })}
          </div>
        </div>

        {/* 2. Time Slots Grid */}
        <div>
          <div className="flex items-center justify-between mb-3">
            <label className="block text-xs font-mono-tag font-semibold uppercase tracking-wider text-zinc-400">
              2. Доступное время (длительность ~{formatDurationHuman(totalDuration)})
            </label>

            {loadingSlots && (
              <span className="font-mono-tag text-xs text-zinc-400 animate-pulse">
                Проверка слотов...
              </span>
            )}
          </div>

          {/* Skeletons on loading */}
          {loadingSlots ? (
            <div className="grid grid-cols-3 sm:grid-cols-4 gap-2.5">
              {[...Array(8)].map((_, i) => (
                <div
                  key={i}
                  className="h-12 rounded-lg border border-white/[0.06] bg-white/[0.03] animate-pulse"
                />
              ))}
            </div>
          ) : slotsError ? (
            /* Error state with retry */
            <div className="rounded-xl border border-red-500/20 bg-red-500/10 p-4 text-center">
              <WarningCircle size={24} className="mx-auto text-red-400 mb-2" />
              <p className="text-xs text-red-200">{slotsError}</p>
              <button
                type="button"
                onClick={handleRetrySlots}
                className="mt-3 inline-flex items-center gap-1.5 rounded-lg border border-red-500/30 bg-red-500/20 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-500/30 cursor-pointer"
              >
                <ArrowCounterClockwise size={14} />
                <span>Повторить запрос</span>
              </button>
            </div>
          ) : slots.length === 0 ? (
            /* Closed / Empty day state */
            <div className="rounded-xl border border-white/[0.08] bg-white/[0.02] p-6 text-center text-zinc-400">
              <Clock size={24} className="mx-auto text-zinc-500 mb-2" />
              <p className="text-sm font-semibold text-zinc-300">
                {slotsCustomMessage || 'На выбранную дату нет свободных интервалов'}
              </p>
              <p className="mt-1 text-xs text-zinc-500">
                Пожалуйста, выберите другой день в календаре выше
              </p>
            </div>
          ) : (
            /* Normal slots grid */
            <div className="grid grid-cols-3 sm:grid-cols-4 gap-2.5">
              {slots.map((slot) => {
                const isSelected = selectedSlot?.starts_at === slot.starts_at
                return (
                  <button
                    key={slot.starts_at}
                    type="button"
                    onClick={() => setSelectedSlot(slot)}
                    className={`flex h-12 items-center justify-center rounded-lg border font-mono-tag text-sm font-semibold transition-all cursor-pointer focus:outline-none ${
                      isSelected
                        ? 'border-white bg-white text-black font-bold shadow-md'
                        : 'border-white/[0.08] bg-white/[0.02] text-zinc-200 hover:border-white/20 hover:bg-white/[0.05]'
                    }`}
                  >
                    {slot.formatted_time || (slot as any).start_time || slot.starts_at.slice(11, 16)}
                  </button>
                )
              })}
            </div>
          )}
        </div>

        {/* 3. Contact & Vehicle Fields (With labels ABOVE inputs!) */}
        <div className="space-y-4 pt-2">
          <label className="block text-xs font-mono-tag font-semibold uppercase tracking-wider text-zinc-400">
            3. Данные клиента и автомобиля
          </label>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Name */}
            <div>
              <label htmlFor="client-name" className="block text-xs font-medium text-zinc-300 mb-1.5">
                Ваше имя <span className="text-zinc-500">*</span>
              </label>
              <input
                id="client-name"
                type="text"
                autoComplete="name"
                required
                value={clientName}
                onChange={(e) => setClientName(e.target.value)}
                placeholder="Как к вам обращаться"
                className="w-full h-12 rounded-lg border border-white/[0.12] bg-[#141619] px-3.5 text-white text-[16px] outline-none transition-colors focus:border-white/40"
              />
            </div>

            {/* Phone */}
            <div>
              <label htmlFor="client-phone" className="block text-xs font-medium text-zinc-300 mb-1.5">
                Телефон WhatsApp <span className="text-zinc-500">*</span>
              </label>
              <input
                id="client-phone"
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                required
                value={clientPhone}
                onChange={handlePhoneChange}
                placeholder="+7 (___) ___-__-__"
                className="w-full h-12 rounded-lg border border-white/[0.12] bg-[#141619] px-3.5 font-mono-tag text-white text-[16px] outline-none transition-colors focus:border-white/40"
              />
            </div>

            {/* Car Make */}
            <div>
              <label htmlFor="car-make" className="block text-xs font-medium text-zinc-300 mb-1.5">
                Марка авто <span className="text-zinc-500">*</span>
              </label>
              <input
                id="car-make"
                type="text"
                required
                value={carMake}
                onChange={(e) => setCarMake(e.target.value)}
                placeholder="Например: BMW, Toyota, Porsche"
                className="w-full h-12 rounded-lg border border-white/[0.12] bg-[#141619] px-3.5 text-white text-[16px] outline-none transition-colors focus:border-white/40"
              />
            </div>

            {/* Car Model */}
            <div>
              <label htmlFor="car-model" className="block text-xs font-medium text-zinc-300 mb-1.5">
                Модель авто <span className="text-zinc-500">*</span>
              </label>
              <input
                id="car-model"
                type="text"
                required
                value={carModel}
                onChange={(e) => setCarModel(e.target.value)}
                placeholder="Например: X5, Camry, Cayenne"
                className="w-full h-12 rounded-lg border border-white/[0.12] bg-[#141619] px-3.5 text-white text-[16px] outline-none transition-colors focus:border-white/40"
              />
            </div>
          </div>

          {/* Hidden Honeypot protection field */}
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

        {/* Error message */}
        {formError && (
          <div className="rounded-xl border border-red-500/25 bg-red-500/10 p-3.5 text-xs text-red-200 flex items-start gap-2">
            <WarningCircle size={16} className="text-red-400 flex-shrink-0 mt-0.5" />
            <span>{formError}</span>
          </div>
        )}

        {/* 4. Action Button with Helper text */}
        <div className="pt-2">
          <button
            type="submit"
            disabled={!isFormComplete || submitting}
            className={`flex min-h-[52px] w-full items-center justify-center gap-2.5 rounded-xl px-6 text-base font-bold shadow-md transition-all ${
              isFormComplete && !submitting
                ? 'hover:brightness-110 active:scale-[0.99] cursor-pointer'
                : 'opacity-40 cursor-not-allowed bg-zinc-800 text-zinc-400'
            }`}
            style={{
              backgroundColor: isFormComplete && !submitting ? brandColor : undefined,
              color: isFormComplete && !submitting ? 'var(--accent-text, #0C0D0E)' : undefined,
            }}
          >
            <WhatsappLogo size={22} weight="fill" />
            <span>
              {submitting ? 'Оформление записи...' : 'Записаться через WhatsApp'}
            </span>
          </button>

          {/* Helper hint explaining what remains to be filled */}
          {!isFormComplete && missingText && (
            <p className="mt-2 text-center text-xs text-zinc-400">
              Подсказка: {missingText}
            </p>
          )}

          {isFormComplete && (
            <p className="mt-2 text-center text-[11px] text-zinc-500 flex items-center justify-center gap-1">
              <CheckCircle size={13} className="text-emerald-400" />
              <span>После нажатия откроется диалог в WhatsApp с готовым текстом брони</span>
            </p>
          )}
        </div>
      </form>
    </section>
  )
}
