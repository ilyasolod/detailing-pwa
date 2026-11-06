import React from 'react'
import type { Company } from '../../types/database'
import { CalendarCheck, ArrowDownRight, MapPin } from '@phosphor-icons/react'

interface HeroBlockProps {
  company: Company
  onScrollToServices?: () => void
  onScrollToBooking: () => void
  onScrollToPortfolio?: () => void
}

export const HeroBlock: React.FC<HeroBlockProps> = ({
  company,
  onScrollToServices,
  onScrollToBooking,
  onScrollToPortfolio,
}) => {
  const brandColor = company.design_settings.primary_color || 'var(--accent, #F4F4F2)'
  const heroImage =
    company.design_settings.hero_image ||
    'https://images.unsplash.com/photo-1618843479313-40f8afb4b4d8?auto=format&fit=crop&w=1600&q=85'

  const logoStyle = company.logo_style || (company.design_settings as any)?.logo_style || 'plain'
  const facts = (company.facts || (company.design_settings as any)?.facts || []).slice(0, 3)

  const handleScrollToPortfolio = () => {
    if (onScrollToPortfolio) {
      onScrollToPortfolio()
    } else {
      document.getElementById('portfolio-section')?.scrollIntoView({ behavior: 'smooth' })
    }
  }

  return (
    <section className="relative w-full overflow-hidden border-b border-white/[0.08] bg-[#0C0D0E]">
      {/* Background Hero Image with flat solid dark overlay (No blur orbs/glows) */}
      <div className="absolute inset-0 z-0">
        <img
          src={heroImage}
          alt={company.name}
          className="h-full w-full object-cover object-center brightness-[0.35] filter"
          loading="eager"
        />
        {/* Solid gradient transition into base background */}
        <div className="absolute inset-0 bg-gradient-to-b from-[#0C0D0E]/60 via-[#0C0D0E]/85 to-[#0C0D0E]" />
      </div>

      {/* Main Content Container */}
      <div className="relative z-10 mx-auto flex max-w-4xl flex-col px-4 pt-8 pb-12 sm:px-6 sm:pt-14 sm:pb-20">
        
        {/* Top brand mono tag / address info */}
        <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-zinc-400">
          <div className="inline-flex items-center gap-2 font-mono-tag uppercase text-[11px] tracking-wider text-zinc-400">
            <span className="h-2 w-2 rounded-full bg-emerald-400" />
            <span>Онлайн-запись 24/7</span>
          </div>

          {company.address && (
            <div className="inline-flex items-center gap-1.5 text-zinc-400">
              <MapPin size={14} className="text-zinc-400" />
              <span className="line-clamp-1">{company.address}</span>
            </div>
          )}
        </div>

        {/* Brand identity: Large Logo + Studio Name */}
        <div className="mt-8 sm:mt-10 flex flex-col items-start gap-5">
          {company.logo_url ? (
            <div
              className={`flex h-20 w-20 sm:h-24 sm:w-24 flex-shrink-0 items-center justify-center rounded-xl ${
                logoStyle === 'plate'
                  ? 'bg-white p-2.5 shadow-md'
                  : 'border border-white/10 bg-white/[0.04]'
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
              className="flex h-20 w-20 sm:h-24 sm:w-24 items-center justify-center rounded-xl border border-white/10 bg-white/[0.05] font-mono-tag text-2xl font-black text-white shadow-sm"
            >
              {company.name.slice(0, 2).toUpperCase()}
            </div>
          )}

          {/* Studio Name in confident clamp typography */}
          <div className="max-w-3xl">
            <h1
              className="font-black tracking-tight text-white leading-[1.08] [text-wrap:balance]"
              style={{
                fontSize: 'clamp(32px, 7vw, 56px)',
                letterSpacing: '-0.03em',
              }}
            >
              {company.name}
            </h1>

            {company.description && (
              <p className="mt-3 text-base sm:text-lg text-zinc-300 max-w-2xl leading-relaxed">
                {company.description}
              </p>
            )}
          </div>
        </div>

        {/* Optional Studio Facts (Strictly rendered ONLY if configured) */}
        {facts.length > 0 && (
          <div className="mt-8 grid grid-cols-2 sm:grid-cols-3 gap-3 max-w-xl">
            {facts.map((fact: any, idx: number) => (
              <div
                key={idx}
                className="rounded-lg border border-white/[0.08] bg-white/[0.03] p-3 text-left"
              >
                <div className="font-mono-tag text-sm font-bold text-white">
                  {fact.value}
                </div>
                <div className="mt-0.5 text-xs text-zinc-400">
                  {fact.label}
                </div>
              </div>
            ))}
          </div>
        )}

        {/* CTA Actions */}
        <div className="mt-8 flex flex-col sm:flex-row items-stretch sm:items-center gap-3.5 pt-2">
          <button
            type="button"
            onClick={onScrollToBooking}
            className="flex min-h-[50px] items-center justify-center gap-2 rounded-xl px-7 text-sm sm:text-base font-bold shadow-md transition-all hover:brightness-110 active:scale-[0.98] cursor-pointer"
            style={{
              backgroundColor: brandColor,
              color: 'var(--accent-text, #0C0D0E)',
            }}
          >
            <CalendarCheck size={18} weight="bold" />
            <span>Записаться онлайн</span>
          </button>

          <button
            type="button"
            onClick={onScrollToServices || handleScrollToPortfolio}
            className="flex min-h-[50px] items-center justify-center gap-1.5 px-4 text-sm font-semibold text-zinc-300 hover:text-white transition-colors cursor-pointer group"
          >
            <span>Смотреть работы и цены</span>
            <ArrowDownRight
              size={16}
              className="transition-transform group-hover:translate-x-0.5 group-hover:translate-y-0.5"
            />
          </button>
        </div>

      </div>
    </section>
  )
}
