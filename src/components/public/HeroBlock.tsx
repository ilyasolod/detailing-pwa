import React from 'react'
import type { Company } from '../../types/database'
import { CalendarCheck, ArrowDownRight, MapPin, Sparkle } from '@phosphor-icons/react'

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
      {/* Background Hero Image with atmospheric vignette & deep dark gradient */}
      <div className="absolute inset-0 z-0 pointer-events-none select-none">
        <img
          src={heroImage}
          alt={company.name}
          className="h-full w-full object-cover object-center brightness-[0.42] md:brightness-[0.55] contrast-[1.12] filter"
          loading="eager"
        />
        {/* Cinematic multi-stop gradient: strong contrast on the left for text, vivid car visibility on the right */}
        <div className="absolute inset-0 bg-gradient-to-t from-[#0C0D0E] via-[#0C0D0E]/60 to-[#0C0D0E]/40" />
        <div className="absolute inset-0 bg-gradient-to-r from-[#0C0D0E] via-[#0C0D0E]/80 to-transparent" />
        <div className="absolute inset-0 bg-radial-[circle_at_top_right] from-transparent via-[#0C0D0E]/30 to-[#0C0D0E]/80" />
      </div>

      {/* Main Content Container */}
      <div className="relative z-10 mx-auto flex max-w-4xl flex-col px-4 pt-10 pb-16 sm:px-6 sm:pt-16 sm:pb-24">
        
        {/* Top Micro-Bar: Clean status & Location */}
        <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-zinc-400">
          <div className="inline-flex items-center gap-2 rounded-full border border-white/[0.08] bg-white/[0.03] px-3 py-1 font-mono-tag uppercase text-[11px] tracking-wider text-zinc-300 backdrop-blur-md">
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
            </span>
            <span>Онлайн-запись 24/7</span>
          </div>

          {company.address && (
            <div className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.06] bg-white/[0.02] px-3 py-1 text-xs text-zinc-400 backdrop-blur-sm">
              <MapPin size={13} className="text-zinc-400" />
              <span className="line-clamp-1">{company.address}</span>
            </div>
          )}
        </div>

        {/* Hero Editorial Heading & Tagline — Clean, Bold, Minimal (NO bulky box logo) */}
        <div className="mt-10 sm:mt-14 flex flex-col items-start">
          <h1
            className="font-black tracking-tight text-white leading-[1.02] [text-wrap:balance]"
            style={{
              fontSize: 'clamp(36px, 8vw, 68px)',
              letterSpacing: '-0.035em',
            }}
          >
            {company.name}
          </h1>

          {company.description && (
            <p className="mt-4 sm:mt-5 text-base sm:text-xl text-zinc-300 max-w-2xl font-normal leading-relaxed [text-wrap:pretty]">
              {company.description}
            </p>
          )}
        </div>

        {/* Studio Highlights / Trust Badges (Editorial style) */}
        {facts.length > 0 && (
          <div className="mt-8 flex flex-wrap gap-2 sm:gap-2.5">
            {facts.map((fact: any, idx: number) => {
              const text = typeof fact === 'string' ? fact : fact.value ? `${fact.value} ${fact.label || ''}`.trim() : fact.label
              return (
                <div
                  key={idx}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.08] bg-white/[0.03] px-3 py-1.5 font-mono-tag text-xs text-zinc-300 backdrop-blur-sm"
                >
                  <Sparkle size={12} weight="fill" className="text-zinc-500" />
                  <span>{text}</span>
                </div>
              )
            })}
          </div>
        )}

        {/* Call to Actions */}
        <div className="mt-10 flex flex-col sm:flex-row items-stretch sm:items-center gap-3.5 pt-2">
          <button
            type="button"
            onClick={onScrollToBooking}
            className="flex min-h-[52px] items-center justify-center gap-2 rounded-xl px-8 text-sm sm:text-base font-bold shadow-lg transition-all hover:brightness-110 active:scale-[0.98] cursor-pointer"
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
            className="flex min-h-[52px] items-center justify-center gap-2 rounded-xl border border-white/[0.12] bg-white/[0.04] px-6 text-sm font-semibold text-zinc-300 hover:text-white hover:bg-white/[0.08] hover:border-white/20 transition-all cursor-pointer group backdrop-blur-sm"
          >
            <span>Смотреть работы и цены</span>
            <ArrowDownRight
              size={16}
              className="transition-transform group-hover:translate-x-0.5 group-hover:translate-y-0.5 text-zinc-400 group-hover:text-white"
            />
          </button>
        </div>

      </div>
    </section>
  )
}
