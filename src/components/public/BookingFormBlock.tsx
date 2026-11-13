import React, { useState, useId } from 'react'
import type { Company, Service, Booking } from '../../types/database'
import { submitBooking, buildWhatsAppLink } from '../../lib/data-provider'
import { BODY_OPTIONS, calculateServicePrice, type BodyType } from './ServicesBlock'
import {
  WhatsappLogo,
  WarningCircle,
  CheckCircle,
  SunHorizon,
  Sun,
  Moon,
} from '@phosphor-icons/react'

export interface TimeInterval {
  id: 'morning' | 'day' | 'evening'
  title: string
  timeRange: string
  timeStr: string // e.g. "09:00"
  icon: React.ReactNode
}

export const TIME_INTERVALS: TimeInterval[] = [
  {
    id: 'morning',
    title: 'Утро',
    timeRange: '09:00 – 12:00',
    timeStr: '09:00',
    icon: <SunHorizon size={20} className="text-amber-400" />,
  },
  {
    id: 'day',
    title: 'День',
    timeRange: '12:00 – 16:00',
    timeStr: '12:00',
    icon: <Sun size={20} className="text-yellow-400" />,
  },
  {
    id: 'evening',
    title: 'Вечер',
    timeRange: '16:00 – 20:00',
    timeStr: '16:00',
    icon: <Moon size={20} className="text-indigo-400" />,
  },
]

interface BookingFormBlockProps {
  company: Company
  services: Service[]
  selectedServiceIds: string[]
  selectedBodyType?: BodyType
  onBookingCreated: (booking: Booking) => void
  brandColor?: string
}

export const BookingFormBlock: React.FC<BookingFormBlockProps> = ({
  company,
  services,
  selectedServiceIds,
  selectedBodyType = 'sedan',
  onBookingCreated,
}) => {
  const formUid = useId()

  // Generate the next 14 calendar days
  const upcomingDays = React.useMemo(() => {
    const days: Array<{
      dateStr: string
      dayNum: string
      weekdayName: string
      label: string
    }> = []

    const weekdayShort = ['Вс', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб']
    const monthNames = [
      'янв', 'фев', 'мар', 'апр', 'май', 'июн',
      'июл', 'авг', 'сен', 'окт', 'ноя', 'дек',
    ]

    const today = new Date()
    for (let i = 0; i < 14; i++) {
      const d = new Date(today)
      d.setDate(today.getDate() + i)

      const year = d.getFullYear()
      const month = String(d.getMonth() + 1).padStart(2, '0')
      const day = String(d.getDate()).padStart(2, '0')
      const dateStr = `${year}-${month}-${day}`

      let label = `${d.getDate()} ${monthNames[d.getMonth()]}`
      if (i === 0) label = 'Сегодня'
      else if (i === 1) label = 'Завтра'

      days.push({
        dateStr,
        dayNum: String(d.getDate()),
        weekdayName: weekdayShort[d.getDay()] || '',
        label,
      })
    }
    return days
  }, [])

  // Selected date & interval state
  const [selectedDate, setSelectedDate] = useState<string>(
    upcomingDays[0]?.dateStr || new Date().toISOString().slice(0, 10)
  )
  const [selectedIntervalId, setSelectedIntervalId] = useState<'morning' | 'day' | 'evening'>('day')

  // Client inputs
  const [clientName, setClientName] = useState<string>('')
  const [clientPhone, setClientPhone] = useState<string>('+7 ')
  const [carMake, setCarMake] = useState<string>('')
  const [carModel, setCarModel] = useState<string>('')
  const [website, setWebsite] = useState<string>('') // Honeypot anti-spam

  // Validation & highlight state
  const [highlightField, setHighlightField] = useState<'name' | 'phone' | null>(null)
  const [submitting, setSubmitting] = useState<boolean>(false)
  const [formError, setFormError] = useState<string | null>(null)
  const [idempotencyKey, setIdempotencyKey] = useState<string>(() =>
    typeof crypto !== 'undefined' && crypto.randomUUID
      ? crypto.randomUUID()
      : 'bkey-' + Math.random().toString(36).slice(2)
  )

  const currentBody = BODY_OPTIONS.find((b) => b.id === selectedBodyType) || BODY_OPTIONS[0]!
  const multiplier = currentBody.multiplier

  const selectedServices = services.filter((s) => selectedServiceIds.includes(s.id))
  const totalPrice = selectedServices.reduce(
    (sum, s) => sum + calculateServicePrice(s.price_from, multiplier),
    0
  )

  // Validation flags (Name & Phone are required for WhatsApp booking)
  const hasServices = selectedServices.length > 0
  const hasName = clientName.trim().length > 0
  const hasPhone = clientPhone.replace(/\D/g, '').length >= 11
  const isFormComplete = hasServices && hasName && hasPhone

  const handlePhoneChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    let val = e.target.value
    if (!val.startsWith('+7')) val = '+7 '
    setClientPhone(val)
  }

  // Intercept click on disabled button to focus and shake empty field
  const handleButtonClick = (e: React.MouseEvent) => {
    if (!isFormComplete) {
      e.preventDefault()
      if (!hasServices) {
        setFormError('Пожалуйста, выберите хотя бы одну услугу в каталоге выше')
        document.getElementById('services-section')?.scrollIntoView({ behavior: 'smooth' })
        return
      }
      if (!hasName) {
        setHighlightField('name')
        const el = document.getElementById(`client-name-${formUid}`)
        el?.scrollIntoView({ behavior: 'smooth', block: 'center' })
        el?.focus()
        setTimeout(() => setHighlightField(null), 1400)
        return
      }
      if (!hasPhone) {
        setHighlightField('phone')
        const el = document.getElementById(`client-phone-${formUid}`)
        el?.scrollIntoView({ behavior: 'smooth', block: 'center' })
        el?.focus()
        setTimeout(() => setHighlightField(null), 1400)
        return
      }
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!isFormComplete || submitting) return
    setFormError(null)

    const interval = TIME_INTERVALS.find((i) => i.id === selectedIntervalId) || TIME_INTERVALS[1]!
    const startsAt = `${selectedDate}T${interval.timeStr}:00.000+05:00`

    setSubmitting(true)
    try {
      const booking = await submitBooking({
        companyId: company.id,
        serviceIds: selectedServiceIds,
        clientName: clientName.trim(),
        clientPhone: clientPhone.trim(),
        carMake: carMake.trim() || 'Авто',
        carModel: carModel.trim() || currentBody.shortLabel,
        startsAt,
        website,
        idempotencyKey,
        comment: `Интервал: ${interval.title} (${interval.timeRange}) • Кузов: ${currentBody.label}`,
      })

      // Generate a fresh idempotency key
      setIdempotencyKey(
        typeof crypto !== 'undefined' && crypto.randomUUID
          ? crypto.randomUUID()
          : 'bkey-' + Math.random().toString(36).slice(2)
      )

      // 1. Show confirmation modal in the app
      onBookingCreated(booking)

      // 2. Build WhatsApp link with complete receipt details
      const waUrl = buildWhatsAppLink(company, booking, {
        bodyTypeName: currentBody.label,
        intervalName: `${interval.title} (${interval.timeRange})`,
        customTotal: totalPrice,
      })

      // 3. Open WhatsApp
      const isMobile =
        typeof navigator !== 'undefined' &&
        /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent)

      if (isMobile) {
        window.location.href = waUrl
      } else {
        try {
          window.open(waUrl, '_blank', 'noopener,noreferrer')
        } catch {
          // Modal has direct fallback
        }
      }
    } catch (err: unknown) {
      setFormError(
        err instanceof Error
          ? err.message
          : 'Ошибка при сохранении заявки. Попробуйте еще раз.'
      )
    } finally {
      setSubmitting(false)
    }
  }

  const selectedInterval =
    TIME_INTERVALS.find((i) => i.id === selectedIntervalId) || TIME_INTERVALS[1]!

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
      <div className="mt-6 rounded-2xl border border-white/[0.08] bg-white/[0.02] p-4 sm:p-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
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
            <span className="text-xs text-zinc-400">{currentBody.shortLabel}</span>
            <span className="text-zinc-600">•</span>
            <span className="text-base sm:text-lg font-bold text-white">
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
                  <span
                    className={`text-[11px] font-mono-tag ${
                      isSelected ? 'text-black/70' : 'text-zinc-500'
                    }`}
                  >
                    {day.weekdayName}
                  </span>
                  <span className="text-base font-mono-tag font-bold leading-tight mt-0.5">
                    {day.dayNum}
                  </span>
                  <span
                    className={`text-[10px] mt-0.5 font-medium ${
                      isSelected ? 'text-black/80' : 'text-zinc-400'
                    }`}
                  >
                    {day.label}
                  </span>
                </button>
              )
            })}
          </div>
        </div>

        {/* 2. Time Intervals Cards (Point 5: Утро, День, Вечер) */}
        <div>
          <label className="block text-xs font-mono-tag font-semibold uppercase tracking-wider text-zinc-400 mb-3">
            2. Выберите удобное время для визита / осмотра
          </label>

          <div
            role="radiogroup"
            aria-label="Выбор интервала времени визита"
            className="grid grid-cols-1 sm:grid-cols-3 gap-3"
          >
            {TIME_INTERVALS.map((interval) => {
              const isSelected = selectedIntervalId === interval.id
              return (
                <button
                  key={interval.id}
                  type="button"
                  role="radio"
                  aria-checked={isSelected}
                  onClick={() => setSelectedIntervalId(interval.id)}
                  className={`flex items-center sm:flex-col justify-between sm:justify-center gap-3 p-4 rounded-xl border transition-all duration-200 cursor-pointer focus:outline-none text-left sm:text-center ${
                    isSelected
                      ? 'border-white bg-white text-black shadow-lg shadow-white/10'
                      : 'border-white/[0.08] bg-white/[0.02] text-zinc-300 hover:border-white/20 hover:bg-white/[0.05]'
                  }`}
                >
                  <div className="flex items-center gap-2.5 sm:flex-col">
                    <span className="text-xl">{interval.icon}</span>
                    <span className="font-bold text-sm sm:text-base leading-tight">
                      {interval.title}
                    </span>
                  </div>

                  <span
                    className={`font-mono-tag text-xs font-semibold ${
                      isSelected ? 'text-black/80' : 'text-zinc-400'
                    }`}
                  >
                    {interval.timeRange}
                  </span>
                </button>
              )
            })}
          </div>
        </div>

        {/* 3. Contact & Vehicle Fields */}
        <div className="space-y-4 pt-2">
          <label className="block text-xs font-mono-tag font-semibold uppercase tracking-wider text-zinc-400">
            3. Данные клиента и автомобиля
          </label>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Name */}
            <div>
              <label
                htmlFor={`client-name-${formUid}`}
                className="block text-xs font-medium text-zinc-300 mb-1.5"
              >
                Ваше имя <span className="text-zinc-500">*</span>
              </label>
              <input
                id={`client-name-${formUid}`}
                type="text"
                autoComplete="name"
                required
                value={clientName}
                onChange={(e) => setClientName(e.target.value)}
                placeholder="Как к вам обращаться"
                className={`w-full h-12 rounded-xl border bg-[#141619] px-3.5 text-white text-[16px] outline-none transition-all ${
                  highlightField === 'name'
                    ? 'border-amber-400 ring-2 ring-amber-400/50 animate-pulse'
                    : 'border-white/[0.12] focus:border-white/40'
                }`}
              />
            </div>

            {/* Phone */}
            <div>
              <label
                htmlFor={`client-phone-${formUid}`}
                className="block text-xs font-medium text-zinc-300 mb-1.5"
              >
                Телефон WhatsApp <span className="text-zinc-500">*</span>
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
                className={`w-full h-12 rounded-xl border bg-[#141619] px-3.5 font-mono-tag text-white text-[16px] outline-none transition-all ${
                  highlightField === 'phone'
                    ? 'border-amber-400 ring-2 ring-amber-400/50 animate-pulse'
                    : 'border-white/[0.12] focus:border-white/40'
                }`}
              />
            </div>

            {/* Car Make */}
            <div>
              <label
                htmlFor={`car-make-${formUid}`}
                className="block text-xs font-medium text-zinc-300 mb-1.5"
              >
                Марка авто <span className="text-zinc-500">(опционально)</span>
              </label>
              <input
                id={`car-make-${formUid}`}
                type="text"
                value={carMake}
                onChange={(e) => setCarMake(e.target.value)}
                placeholder="Например: BMW, Toyota, Porsche"
                className="w-full h-12 rounded-xl border border-white/[0.12] bg-[#141619] px-3.5 text-white text-[16px] outline-none transition-colors focus:border-white/40"
              />
            </div>

            {/* Car Model */}
            <div>
              <label
                htmlFor={`car-model-${formUid}`}
                className="block text-xs font-medium text-zinc-300 mb-1.5"
              >
                Модель авто <span className="text-zinc-500">(опционально)</span>
              </label>
              <input
                id={`car-model-${formUid}`}
                type="text"
                value={carModel}
                onChange={(e) => setCarModel(e.target.value)}
                placeholder="Например: X5, Camry, Cayenne"
                className="w-full h-12 rounded-xl border border-white/[0.12] bg-[#141619] px-3.5 text-white text-[16px] outline-none transition-colors focus:border-white/40"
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

        {/* 4. Action Button (Point 4: Smart Disabled vs Active UX) */}
        <div className="pt-2">
          <button
            type="submit"
            onClick={handleButtonClick}
            disabled={submitting}
            className={`flex min-h-[52px] w-full items-center justify-center gap-2.5 rounded-xl px-6 text-sm sm:text-base font-bold shadow-lg transition-all duration-200 cursor-pointer ${
              isFormComplete && !submitting
                ? 'bg-[#25D366] text-[#0C0D0E] hover:brightness-105 active:scale-[0.99] shadow-emerald-500/20'
                : 'bg-zinc-800/80 border border-white/10 text-zinc-400 hover:border-white/25 hover:text-zinc-200'
            }`}
          >
            <WhatsappLogo
              size={22}
              weight="fill"
              className={isFormComplete ? 'text-[#0C0D0E]' : 'text-zinc-500'}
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
            <p className="mt-2.5 text-center text-[11px] text-zinc-400 flex items-center justify-center gap-1.5 font-mono-tag">
              <CheckCircle size={14} className="text-emerald-400" />
              <span>
                {selectedDate} • {selectedInterval.title} • Откроется диалог в WhatsApp с расчетом
              </span>
            </p>
          )}
        </div>
      </form>
    </section>
  )
}
