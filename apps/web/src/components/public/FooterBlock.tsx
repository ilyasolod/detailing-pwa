'use client';

import React from 'react';
import Link from 'next/link';
import {
  ArrowUpRight,
  Clock,
  MapPin,
  Phone,
  WhatsappLogo,
} from '@phosphor-icons/react';
import type { Company, WeeklyScheduleDay } from '@/types/studio';

interface FooterBlockProps {
  company: Company;
  schedule: WeeklyScheduleDay[];
}

export const FooterBlock: React.FC<FooterBlockProps> = ({
  company,
  schedule,
}) => {
  const weekdayNames = [
    'Воскресенье',
    'Понедельник',
    'Вторник',
    'Среда',
    'Четверг',
    'Пятница',
    'Суббота',
  ];
  const currentWeekday = new Date().getDay();

  const cleanPhone = (company.whatsapp_number || '').replace(/\D/g, '');
  const mapUrl =
    company.map_url ||
    (company.address
      ? `https://maps.google.com/?q=${encodeURIComponent(company.address)}`
      : undefined);
  const gisUrl =
    company.gis_url && company.gis_url.startsWith('http')
      ? company.gis_url
      : null;

  return (
    <footer
      id="footer-section"
      className="relative pt-24 sm:pt-28 pb-40 sm:pb-44 text-xs text-zinc-400 overflow-hidden"
      style={{
        background:
          'linear-gradient(to bottom, rgba(5, 6, 7, 0) 0%, rgba(5, 6, 7, 0.38) 14%, rgba(5, 6, 7, 0.8) 34%, #050607 62%, #040506 100%)',
      }}
    >
      <div className="mx-auto max-w-4xl px-4 sm:px-6">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-10 pb-12 border-b border-white/[0.08]">
          {/* 1. Studio Info */}
          <div className="space-y-4">
            <div className="text-base font-bold tracking-tight text-white">
              {company.name}
            </div>

            {company.description && (
              <p className="text-zinc-400 leading-relaxed text-xs">
                {company.description}
              </p>
            )}

            {company.address && (
              <div className="pt-1">
                <div className="font-mono-tag text-[10px] uppercase text-zinc-500 mb-1">
                  Адрес студии
                </div>
                <div className="flex items-start gap-2 text-zinc-300">
                  <MapPin
                    size={16}
                    className="flex-shrink-0 mt-0.5"
                    style={{ color: 'var(--s-accent-text)' }}
                  />
                  <span>{company.address}</span>
                </div>

                {mapUrl && (
                  <a
                    href={mapUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 mt-2 text-xs font-medium text-zinc-300 hover:text-white transition-colors underline decoration-white/20 underline-offset-4"
                  >
                    <span>Открыть на карте</span>
                    <ArrowUpRight size={13} />
                  </a>
                )}
              </div>
            )}
          </div>

          {/* 2. Weekly Schedule */}
          <div>
            <div className="font-mono-tag text-[10px] uppercase text-zinc-500 mb-3 flex items-center gap-1.5">
              <Clock size={14} className="text-zinc-400" />
              <span>Режим работы</span>
            </div>

            <div className="space-y-2">
              {schedule.map((day) => {
                const isToday = day.weekday === currentWeekday;
                return (
                  <div
                    key={day.weekday}
                    className={`flex items-center justify-between text-xs py-0.5 ${
                      isToday ? 'font-bold text-white' : 'text-zinc-400'
                    }`}
                  >
                    <span className="flex items-center gap-1.5">
                      {isToday && (
                        <span
                          className="h-1.5 w-1.5 rounded-full"
                          style={{ background: 'var(--s-accent)' }}
                        />
                      )}
                      <span>{weekdayNames[day.weekday]}</span>
                    </span>

                    <span className="tnum text-[11px]">
                      {day.is_working
                        ? `${day.opening_time} – ${day.closing_time}`
                        : 'Выходной'}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* 3. Direct Contact Buttons */}
          <div>
            <div className="font-mono-tag text-[10px] uppercase text-zinc-500 mb-3">
              Связь с администрацией
            </div>
            <p className="text-zinc-400 mb-4 leading-relaxed">
              Индивидуальные пожелания, корпоративные клиенты или вопросы по
              детейлингу:
            </p>

            <div className="flex flex-col gap-2.5 items-start">
              <a
                href={`https://wa.me/${cleanPhone}`}
                target="_blank"
                rel="noopener noreferrer"
                className="liquid-tile inline-flex min-h-[44px] w-full sm:w-auto items-center justify-center gap-2 rounded-full px-5 py-2.5 font-semibold text-white"
              >
                <WhatsappLogo size={18} className="text-emerald-400" />
                <span>Написать в WhatsApp</span>
              </a>

              {cleanPhone && (
                <a
                  href={`tel:+${cleanPhone}`}
                  className="inline-flex items-center gap-2 tnum text-xs text-zinc-300 hover:text-white transition-colors py-1"
                >
                  <Phone size={14} className="text-zinc-400" />
                  <span>+{cleanPhone}</span>
                </a>
              )}

              {gisUrl && (
                <a
                  href={gisUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-xs text-zinc-400 hover:text-white transition-colors pt-1"
                >
                  <span>Карточка в 2ГИС</span>
                  <ArrowUpRight size={13} />
                </a>
              )}
            </div>
          </div>
        </div>

        {/* Full-width Responsive SVG Wordmark (never truncates with ...) */}
        <div className="pt-12 pb-8 overflow-hidden select-none pointer-events-none w-full flex items-center justify-center">
          <svg
            viewBox="0 0 1000 130"
            className="w-full h-auto max-h-[140px]"
            preserveAspectRatio="xMidYMid meet"
          >
            <text
              x="50%"
              y="60%"
              textAnchor="middle"
              dominantBaseline="middle"
              className="font-black uppercase"
              style={{
                fill: 'rgba(var(--s-accent-rgb), 0.08)',
                fontSize: `${Math.max(
                  42,
                  Math.min(125, Math.floor(1000 / (company.name.length * 0.62))),
                )}px`,
                fontWeight: 900,
                letterSpacing: '-0.035em',
                fontFamily: 'inherit',
              }}
            >
              {company.name}
            </text>
          </svg>
        </div>

        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-6 border-t border-white/[0.05] text-[11px] text-zinc-500 font-mono-tag">
          <div>
            © {new Date().getFullYear()} {company.name}. Все права защищены.
          </div>

          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="text-zinc-500 hover:text-zinc-300 transition-colors"
            >
              Все студии (3)
            </Link>
            <span>/</span>
            <Link
              href={`/c/${company.slug}/admin`}
              className="text-zinc-400 hover:text-white transition-colors underline decoration-white/20 underline-offset-4"
            >
              Вход для владельца
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
};
