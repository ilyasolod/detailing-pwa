'use client';

import React from 'react';
import {
  ArrowDownRight,
  CalendarCheck,
  MapPin,
  Sparkle,
} from '@phosphor-icons/react';
import type { Company } from '@/types/studio';

interface HeroBlockProps {
  company: Company;
  onScrollToServices?: () => void;
  onScrollToBooking: () => void;
  onScrollToPortfolio?: () => void;
}

export const HeroBlock: React.FC<HeroBlockProps> = ({
  company,
  onScrollToServices,
  onScrollToBooking,
  onScrollToPortfolio,
}) => {
  const heroImage =
    company.design_settings?.hero_image ||
    '/clients/boston-detailing/photos/hero.webp';
  const facts = (company.facts || []).slice(0, 3);

  const handleScrollToPortfolio = () => {
    if (onScrollToPortfolio) {
      onScrollToPortfolio();
    } else {
      document
        .getElementById('portfolio-section')
        ?.scrollIntoView({ behavior: 'smooth' });
    }
  };

  return (
    <section
      id="hero-section"
      className="relative w-full overflow-hidden -mt-[64px] pt-[64px] pb-6 sm:pb-10"
    >
      {/* Full-bleed darkened Hero car photo with smooth alpha-gradient fade + brand tint */}
      <div
        className="absolute inset-0 z-0 pointer-events-none select-none"
        style={{
          WebkitMaskImage:
            'linear-gradient(to bottom, #000 0%, #000 60%, rgba(0,0,0,0.65) 78%, rgba(0,0,0,0.2) 91%, transparent 100%)',
          maskImage:
            'linear-gradient(to bottom, #000 0%, #000 60%, rgba(0,0,0,0.65) 78%, rgba(0,0,0,0.2) 91%, transparent 100%)',
        }}
      >
        <img
          src={heroImage}
          alt={company.name}
          className="h-full w-full object-cover object-center brightness-[0.38] md:brightness-[0.48] contrast-[1.14] scale-[1.02] transition-transform duration-1000"
          loading="eager"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#0B0D0C] via-[#0B0D0C]/62 to-[#0B0D0C]/50" />
        <div className="absolute inset-0 bg-gradient-to-r from-[#0B0D0C] via-[#0B0D0C]/84 to-transparent" />
        {/* Dynamic Brand Gradient Glow derived from company logo color */}
        <div
          className="absolute inset-0"
          style={{
            background:
              'radial-gradient(640px 380px at 18% 22%, rgba(var(--s-accent-rgb), 0.16) 0%, transparent 65%), radial-gradient(520px 340px at 84% 12%, rgba(var(--s-accent-rgb), 0.11) 0%, transparent 62%)',
          }}
        />
      </div>

      {/* Seamless Editorial Container */}
      <div className="relative z-10 mx-auto flex max-w-4xl flex-col px-4 pt-10 pb-16 sm:px-6 sm:pt-16 sm:pb-24">
        {/* Top Micro-Bar (Dark Liquid Glass Pills) */}
        <div className="hero-stagger-1 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="liquid-glass inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-zinc-200">
            <span className="relative flex h-2 w-2">
              <span
                className="absolute inline-flex h-full w-full animate-ping rounded-full opacity-75"
                style={{ background: 'var(--s-accent)' }}
              />
              <span
                className="relative inline-flex h-2 w-2 rounded-full"
                style={{ background: 'var(--s-accent)' }}
              />
            </span>
            <span>Онлайн-запись 24/7</span>
          </div>

          {company.address && (
            <div className="liquid-glass inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs text-zinc-300">
              <MapPin
                size={13}
                style={{ color: 'var(--s-accent-text)' }}
              />
              <span className="line-clamp-1">{company.address}</span>
            </div>
          )}
        </div>

        {/* Hero Heading & Tagline */}
        <div className="hero-stagger-2 mt-10 sm:mt-14 flex flex-col items-start">
          <h1
            className="font-extrabold tracking-tight text-white leading-[1.02] [text-wrap:balance]"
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

        {/* Highlights (Dark Liquid Glass Pills) */}
        {facts.length > 0 && (
          <div className="hero-stagger-3 mt-8 flex flex-wrap gap-2 sm:gap-2.5">
            {facts.map((fact, idx) => {
              const text =
                typeof fact === 'string'
                  ? fact
                  : fact.value
                    ? `${fact.value} ${fact.label ? `· ${fact.label}` : ''}`.trim()
                    : fact.label || '';
              return (
                <div
                  key={idx}
                  className="liquid-glass inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium text-zinc-200"
                >
                  <Sparkle
                    size={12}
                    weight="fill"
                    style={{ color: 'var(--s-accent-text)' }}
                  />
                  <span>{text}</span>
                </div>
              );
            })}
          </div>
        )}

        {/* Call to Actions */}
        <div className="hero-stagger-4 mt-10 flex flex-col sm:flex-row items-stretch sm:items-center gap-3.5 pt-2">
          <button
            type="button"
            onClick={onScrollToBooking}
            className="s-btn-brand flex min-h-[52px] items-center justify-center gap-2 px-8 text-sm sm:text-base cursor-pointer"
          >
            <CalendarCheck size={18} weight="bold" />
            <span>Записаться онлайн</span>
          </button>

          <button
            type="button"
            onClick={onScrollToServices || handleScrollToPortfolio}
            className="liquid-tile flex min-h-[52px] items-center justify-center gap-2 rounded-full px-6 text-sm font-semibold text-zinc-200 hover:text-white cursor-pointer group"
          >
            <span>Смотреть работы и цены</span>
            <ArrowDownRight
              size={16}
              className="transition-transform duration-200 group-hover:translate-x-0.5 group-hover:translate-y-0.5 text-zinc-400 group-hover:text-white"
            />
          </button>
        </div>
      </div>
    </section>
  );
};
