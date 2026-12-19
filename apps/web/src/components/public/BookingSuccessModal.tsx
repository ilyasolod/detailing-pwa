'use client';

import React from 'react';
import {
  CalendarBlank,
  Car,
  Check,
  Clock,
  WhatsappLogo,
  X,
} from '@phosphor-icons/react';
import type { Booking, Company } from '@/types/studio';
import { buildWhatsAppLink, formatDurationHuman } from '@/lib/api';

interface BookingSuccessModalProps {
  company: Company;
  booking: Booking;
  onClose: () => void;
}

export const BookingSuccessModal: React.FC<BookingSuccessModalProps> = ({
  company,
  booking,
  onClose,
}) => {
  const whatsappUrl = buildWhatsAppLink(company, booking);

  const dateObj = new Date(booking.starts_at);
  const dateFormatted = dateObj.toLocaleDateString('ru-RU', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
  const timeFormatted = dateObj.toLocaleTimeString('ru-RU', {
    hour: '2-digit',
    minute: '2-digit',
  });

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="booking-success-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-md animate-fade-up"
    >
      <div className="relative w-full max-w-lg rounded-[26px] border border-white/[0.16] bg-[#161B1A]/96 p-6 sm:p-8 shadow-2xl backdrop-blur-2xl text-left">
        <button
          type="button"
          onClick={onClose}
          className="absolute top-5 right-5 flex h-9 w-9 items-center justify-center rounded-full border border-white/[0.12] bg-white/[0.06] text-[#c2c7c1] hover:text-white hover:bg-white/[0.12] transition-colors cursor-pointer"
          aria-label="Закрыть окно подтверждения"
        >
          <X size={18} />
        </button>

        <div className="flex items-start gap-3.5">
          <div
            className="flex h-12 w-12 flex-shrink-0 items-center justify-center rounded-2xl"
            style={{
              background: 'var(--s-accent)',
              color: 'var(--s-on-accent)',
            }}
          >
            <Check size={24} weight="bold" />
          </div>

          <div>
            <div
              className="text-[11px] font-bold uppercase tracking-wider"
              style={{ color: 'var(--s-accent-text)' }}
            >
              Заявка зарегистрирована
            </div>
            <h3
              id="booking-success-title"
              className="tnum text-2xl font-bold text-white mt-0.5"
            >
              № {booking.public_code}
            </h3>
          </div>
        </div>

        <div className="mt-5 s-tile p-3.5">
          <div className="flex items-start gap-2.5">
            <Clock
              size={18}
              className="flex-shrink-0 mt-0.5"
              style={{ color: 'var(--s-accent-text)' }}
            />
            <p className="text-xs text-[#d2d7d1] leading-relaxed">
              <strong>Бокс зарезервирован в расписании студии.</strong>{' '}
              Отправьте чек в WhatsApp — администратор подтвердит визит.
            </p>
          </div>
        </div>

        <div className="mt-5 space-y-3 rounded-[18px] border border-white/[0.08] bg-black/30 p-4 text-xs">
          <div className="flex items-center justify-between border-b border-white/[0.06] pb-2.5">
            <span className="flex items-center gap-1.5 text-[#929992]">
              <Car size={15} />
              Автомобиль:
            </span>
            <span className="font-semibold text-white">
              {booking.car_make} {booking.car_model}
            </span>
          </div>

          <div className="flex items-center justify-between border-b border-white/[0.06] pb-2.5">
            <span className="flex items-center gap-1.5 text-[#929992]">
              <CalendarBlank size={15} />
              Дата и время:
            </span>
            <span className="tnum font-semibold text-white">
              {dateFormatted} в {timeFormatted}
            </span>
          </div>

          <div className="flex items-center justify-between border-b border-white/[0.06] pb-2.5">
            <span className="flex items-center gap-1.5 text-[#929992]">
              <Clock size={15} />
              Длительность:
            </span>
            <span className="tnum text-[#d2d7d1]">
              ~{formatDurationHuman(booking.total_duration_minutes)}
            </span>
          </div>

          <div className="pt-1">
            <span className="text-[#929992] block mb-1.5 font-medium">
              Состав комплекса:
            </span>
            <ul className="space-y-1.5">
              {(booking.services_snapshot || []).map((s, idx) => (
                <li
                  key={idx}
                  className="flex justify-between items-baseline text-[#d2d7d1]"
                >
                  <span className="line-clamp-1 mr-2">• {s.name}</span>
                  <span className="tnum font-semibold flex-shrink-0">
                    от {Number(s.price_from).toLocaleString('ru-RU')} ₸
                  </span>
                </li>
              ))}
            </ul>
          </div>

          <div className="flex items-center justify-between border-t border-white/[0.1] pt-3">
            <span className="text-[#c2c7c1] text-xs">
              Предварительная сумма:
            </span>
            <span
              className="tnum text-lg font-bold"
              style={{ color: 'var(--s-accent-text)' }}
            >
              от {booking.total_price_from.toLocaleString('ru-RU')} ₸
            </span>
          </div>
        </div>

        <div className="mt-6">
          <a
            href={whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex min-h-[52px] w-full items-center justify-center gap-2 rounded-full bg-[#25D366] hover:brightness-105 text-[#0c120d] font-bold text-sm sm:text-base transition-all active:scale-[0.985] shadow-lg"
          >
            <WhatsappLogo size={22} weight="fill" />
            <span>Подтвердить в WhatsApp</span>
          </a>
        </div>
      </div>
    </div>
  );
};
