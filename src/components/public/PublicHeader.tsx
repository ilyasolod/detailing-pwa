import React from 'react'
import type { Company } from '../../types/database'
import { CalendarCheck } from '@phosphor-icons/react'

interface PublicHeaderProps {
  company: Company
  onScrollToBooking: () => void
  brandColor?: string
}

export const PublicHeader: React.FC<PublicHeaderProps> = ({
  company,
  onScrollToBooking,
  brandColor = 'var(--accent, #E5A93C)',
}) => {
  const logoStyle = company.logo_style || (company.design_settings as any)?.logo_style || 'plain'

  return (
    <header className="sticky top-0 z-40 w-full border-b border-white/[0.08] bg-[#0C0D0E]/95 backdrop-blur-sm">
      <div className="mx-auto flex h-14 max-w-4xl items-center justify-between px-4 sm:px-6">
        {/* Brand identity */}
        <div className="flex items-center gap-2.5 min-w-0">
          {company.logo_url ? (
            <div
              className={`flex h-8 w-8 flex-shrink-0 items-center justify-center overflow-hidden rounded-md ${
                logoStyle === 'plate'
                  ? 'bg-white p-0.5'
                  : 'bg-white/[0.04] border border-white/10'
              }`}
            >
              <img
                src={company.logo_url}
                alt={company.name}
                className={`h-full w-full object-contain ${
                  logoStyle === 'invert' ? 'filter invert' : ''
                }`}
                loading="eager"
              />
            </div>
          ) : (
            <div
              className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-md border border-white/10 bg-white/[0.06] font-mono-tag text-xs font-bold text-white"
            >
              {company.name.slice(0, 2).toUpperCase()}
            </div>
          )}

          <span className="truncate text-sm font-bold tracking-tight text-white">
            {company.name}
          </span>
        </div>

        {/* Quick CTA button */}
        <button
          type="button"
          onClick={onScrollToBooking}
          className="flex h-9 items-center justify-center gap-1.5 rounded-lg px-3.5 text-xs font-bold text-black transition-all hover:brightness-110 active:scale-[0.98] cursor-pointer shadow-sm"
          style={{
            backgroundColor: brandColor,
            color: 'var(--accent-text, #0C0D0E)',
          }}
          aria-label="Перейти к онлайн-записи"
        >
          <CalendarCheck size={16} weight="bold" />
          <span>Записаться</span>
        </button>
      </div>
    </header>
  )
}
