import React from 'react'
import type { Company, Booking } from '../../types/database'
import { Check, WhatsappLogo, X, Clock, Car, CalendarBlank } from '@phosphor-icons/react'
import { formatDurationHuman } from '../../lib/detailing-engine'
import { buildWhatsAppLink } from '../../lib/data-provider'

interface BookingSuccessModalProps {
  company: Company
  booking: Booking
  onClose: () => void
}

export const BookingSuccessModal: React.FC<BookingSuccessModalProps> = ({
  company,
  booking,
  onClose,
}) => {
  const whatsappUrl = buildWhatsAppLink(company, booking)

  const dateObj = new Date(booking.starts_at)
  // Format as DD.MM.YYYY per requirements
  const day = String(dateObj.getDate()).padStart(2, '0')
  const month = String(dateObj.getMonth() + 1).padStart(2, '0')
  const year = dateObj.getFullYear()
  const dateFormatted = `${day}.${month}.${year}`

  const timeFormatted = dateObj.toLocaleTimeString('ru-RU', {
    hour: '2-digit',
    minute: '2-digit',
  })

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="booking-success-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0C0D0E]/90 p-4 backdrop-blur-sm"
    >
      <div className="relative w-full max-w-lg rounded-2xl border border-white/[0.12] bg-[#141619] p-6 sm:p-8 shadow-2xl text-left">
        {/* Close Button */}
        <button
          type="button"
          onClick={onClose}
          className="absolute top-5 right-5 flex h-9 w-9 items-center justify-center rounded-lg border border-white/[0.08] bg-white/[0.04] text-zinc-400 hover:text-white hover:bg-white/[0.08] transition-colors cursor-pointer"
          aria-label="Закрыть окно подтверждения"
        >
          <X size={18} />
        </button>

        {/* Header: Status & Code */}
        <div className="flex items-start gap-3.5">
          <div className="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-400">
            <Check size={22} weight="bold" />
          </div>

          <div>
            <div className="font-mono-tag text-[11px] font-semibold uppercase tracking-wider text-emerald-400">
              Заявка успешно создана
            </div>
            <h3 id="booking-success-title" className="font-mono-tag text-2xl font-bold text-white mt-0.5">
              № {booking.public_code}
            </h3>
          </div>
        </div>

        {/* Notice: Owner Confirmation */}
        <div className="mt-5 rounded-xl border border-white/[0.08] bg-white/[0.03] p-3.5">
          <div className="flex items-start gap-2.5">
            <Clock size={18} className="text-amber-400 flex-shrink-0 mt-0.5" />
            <p className="text-xs text-zinc-300 leading-relaxed">
              <strong>Слот предварительно зарезервирован на 30 минут.</strong> Отправьте заявку в WhatsApp — владелец подтвердит запись в чате.
            </p>
          </div>
        </div>

        {/* Receipt / Summary Breakdown */}
        <div className="mt-5 space-y-3 rounded-xl border border-white/[0.08] bg-black/40 p-4 text-xs">
          <div className="flex items-center justify-between border-b border-white/[0.06] pb-2.5">
            <span className="flex items-center gap-1.5 text-zinc-400">
              <Car size={15} />
              Автомобиль:
            </span>
            <span className="font-semibold text-white">
              {booking.car_make} {booking.car_model}
            </span>
          </div>

          <div className="flex items-center justify-between border-b border-white/[0.06] pb-2.5">
            <span className="flex items-center gap-1.5 text-zinc-400">
              <CalendarBlank size={15} />
              Дата и время:
            </span>
            <span className="font-mono-tag font-semibold text-white">
              {dateFormatted} в {timeFormatted}
            </span>
          </div>

          <div className="flex items-center justify-between border-b border-white/[0.06] pb-2.5">
            <span className="flex items-center gap-1.5 text-zinc-400">
              <Clock size={15} />
              Длительность:
            </span>
            <span className="font-mono-tag text-zinc-200">
              ~{formatDurationHuman(booking.total_duration_minutes)}
            </span>
          </div>

          {/* Services snapshot */}
          <div className="pt-1">
            <span className="text-zinc-400 block mb-1.5 font-medium">Состав комплекса:</span>
            <ul className="space-y-1.5">
              {booking.services_snapshot.map((s, idx) => (
                <li key={idx} className="flex justify-between items-baseline text-zinc-200">
                  <span className="line-clamp-1 mr-2 text-zinc-300">• {s.name}</span>
                  <span className="font-mono-tag font-medium flex-shrink-0">
                    от {s.price_from.toLocaleString('ru-RU')} ₸
                  </span>
                </li>
              ))}
            </ul>
          </div>

          <div className="flex items-center justify-between border-t border-white/[0.10] pt-3 font-mono-tag">
            <span className="text-zinc-300 font-sans text-xs">Предварительная сумма:</span>
            <span className="text-lg font-bold text-white">
              от {booking.total_price_from.toLocaleString('ru-RU')} ₸
            </span>
          </div>
        </div>

        {/* WhatsApp Action */}
        <div className="mt-6">
          <a
            href={whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex min-h-[52px] w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-black font-bold text-sm sm:text-base transition-all active:scale-[0.99] shadow-lg"
          >
            <WhatsappLogo size={22} weight="fill" />
            <span>Подтвердить в WhatsApp</span>
          </a>
          <p className="mt-2 text-center text-[11px] text-zinc-400">
            Владелец студии получит готовое сообщение со всеми деталями вашей записи.
          </p>
        </div>
      </div>
    </div>
  )
}
