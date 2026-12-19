'use client';

import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { CalendarCheck } from '@phosphor-icons/react';
import type { Company } from '@/types/studio';

interface PublicHeaderProps {
  company: Company;
  onScrollToBooking: () => void;
}

type SectionId =
  | 'hero-section'
  | 'portfolio-section'
  | 'services-section'
  | 'booking-section';

const NAV_ITEMS: { id: SectionId; label: string }[] = [
  { id: 'hero-section', label: 'Студия' },
  { id: 'portfolio-section', label: 'Работы' },
  { id: 'services-section', label: 'Прайс' },
  { id: 'booking-section', label: 'Запись' },
];

export const PublicHeader: React.FC<PublicHeaderProps> = ({
  company,
  onScrollToBooking,
}) => {
  const logoStyle =
    company.logo_style || company.design_settings?.logo_style || 'plain';
  const [activeId, setActiveId] = useState<SectionId>('hero-section');

  const btnRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const pillRef = useRef<HTMLDivElement>(null);
  const animState = useRef({
    left: 0,
    right: 0,
    vL: 0,
    vR: 0,
    tL: 0,
    tR: 0,
    delayL: 0,
    delayR: 0,
    init: false,
    raf: 0,
  });

  const runSpring = () => {
    const s = animState.current;
    const pill = pillRef.current;
    if (!pill) return;

    let lastTime = performance.now();
    const step = (now: number) => {
      const dt = Math.min(0.032, (now - lastTime) / 1000);
      lastTime = now;

      if (s.delayL > 0) s.delayL = Math.max(0, s.delayL - dt);
      if (s.delayR > 0) s.delayR = Math.max(0, s.delayR - dt);

      const movingRight = s.tL >= s.left - 1;
      const kL = movingRight ? 280 : 520;
      const dL = movingRight ? 22 : 28;
      const kR = movingRight ? 520 : 280;
      const dR = movingRight ? 28 : 22;

      if (s.delayL <= 0) {
        const aL = (s.tL - s.left) * kL - s.vL * dL;
        s.vL += aL * dt;
        s.left += s.vL * dt;
      }
      if (s.delayR <= 0) {
        const aR = (s.tR - s.right) * kR - s.vR * dR;
        s.vR += aR * dt;
        s.right += s.vR * dt;
      }

      const w = Math.max(24, s.right - s.left);
      const targetW = Math.max(24, s.tR - s.tL);
      const stretchRatio = Math.min(1.6, w / targetW);
      const scaleY =
        stretchRatio > 1.04 ? Math.max(0.86, 1 - (stretchRatio - 1) * 0.24) : 1;

      pill.style.transform = `translate3d(${s.left}px, 0, 0) scaleY(${scaleY.toFixed(3)})`;
      pill.style.width = `${w}px`;
      pill.style.opacity = '1';

      const settled =
        Math.abs(s.tL - s.left) < 0.3 &&
        Math.abs(s.tR - s.right) < 0.3 &&
        Math.abs(s.vL) < 1 &&
        Math.abs(s.vR) < 1 &&
        s.delayL <= 0 &&
        s.delayR <= 0;

      if (!settled) {
        s.raf = requestAnimationFrame(step);
      } else {
        s.left = s.tL;
        s.right = s.tR;
        pill.style.transform = `translate3d(${s.tL}px, 0, 0) scaleY(1)`;
        pill.style.width = `${s.tR - s.tL}px`;
        s.raf = 0;
      }
    };

    cancelAnimationFrame(s.raf);
    s.raf = requestAnimationFrame(step);
  };

  const movePillTo = (id: SectionId, immediate = false) => {
    const el = btnRefs.current[id];
    const pill = pillRef.current;
    if (!el || !pill) return;
    const s = animState.current;
    const targetL = el.offsetLeft;
    const targetR = el.offsetLeft + el.offsetWidth;

    if (immediate || !s.init) {
      s.left = s.tL = targetL;
      s.right = s.tR = targetR;
      s.vL = s.vR = 0;
      s.init = true;
      pill.style.transform = `translate3d(${targetL}px, 0, 0) scaleY(1)`;
      pill.style.width = `${targetR - targetL}px`;
      pill.style.opacity = '1';
      return;
    }

    const movingRight = targetL > s.left;
    s.tL = targetL;
    s.tR = targetR;
    s.delayL = movingRight ? 0.055 : 0;
    s.delayR = movingRight ? 0 : 0.055;
    runSpring();
  };

  const activeIdRef = useRef<SectionId>(activeId);
  activeIdRef.current = activeId;

  useLayoutEffect(() => {
    movePillTo(activeId, !animState.current.init);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeId]);

  useEffect(() => {
    const onResize = () => movePillTo(activeIdRef.current, true);
    window.addEventListener('resize', onResize);
    return () => {
      window.removeEventListener('resize', onResize);
      cancelAnimationFrame(animState.current.raf);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const onScroll = () => {
      const y = window.scrollY + 220;
      const ids: SectionId[] = [
        'booking-section',
        'services-section',
        'portfolio-section',
        'hero-section',
      ];
      for (const id of ids) {
        const el = document.getElementById(id);
        if (el && el.offsetTop <= y) {
          setActiveId(id);
          break;
        }
      }
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const handleNavClick = (id: SectionId) => {
    setActiveId(id);
    if (id === 'hero-section') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } else if (id === 'booking-section') {
      onScrollToBooking();
    } else {
      document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
    }
  };

  return (
    <header className="sticky top-0 z-40 w-full pt-3 pb-2 px-4 sm:px-6 pointer-events-none">
      <div className="mx-auto max-w-4xl grid grid-cols-[1fr_auto] md:grid-cols-[1fr_auto_1fr] items-center gap-3">
        {/* Left: Official Studio Logo Pill */}
        <div className="pointer-events-auto flex items-center gap-2.5 min-w-0 justify-self-start">
          <div className="s-pill-bar flex items-center gap-2.5 pl-1 pr-3.5 py-1 max-w-full">
            {company.logo_url && (
              <div className="h-9 w-9 aspect-square flex-shrink-0 overflow-hidden rounded-full border border-white/15 p-0">
                <img
                  src={company.logo_url}
                  alt={company.name}
                  className={`h-full w-full object-cover block ${
                    logoStyle === 'invert' ? 'filter invert' : ''
                  }`}
                  loading="eager"
                />
              </div>
            )}

            <span className="truncate text-[13.5px] font-bold tracking-[-0.015em] text-[#f2f4f0]">
              {company.name}
            </span>
          </div>
        </div>

        {/* Center: Solvik Elastic Liquid Glass Droplet Nav */}
        <nav
          aria-label="Навигация по разделам"
          className="pointer-events-auto hidden md:inline-flex s-pill-bar relative items-center p-1 gap-0.5 select-none"
        >
          <div
            ref={pillRef}
            aria-hidden="true"
            className="pointer-events-none absolute top-1 bottom-1 left-0 rounded-full opacity-0 will-change-transform"
            style={{
              background: 'rgba(var(--s-accent-rgb), 0.18)',
              border: '1px solid rgba(var(--s-accent-rgb), 0.36)',
              backdropFilter: 'blur(16px) saturate(180%)',
              WebkitBackdropFilter: 'blur(16px) saturate(180%)',
              boxShadow:
                'inset 0 1px 1px rgba(255,255,255,0.36), 0 8px 18px -6px rgba(0,0,0,0.4)',
            }}
          />

          {NAV_ITEMS.map((item) => {
            const isActive = activeId === item.id;
            return (
              <button
                key={item.id}
                ref={(el) => {
                  btnRefs.current[item.id] = el;
                }}
                type="button"
                onClick={() => handleNavClick(item.id)}
                className={`relative z-10 px-4 h-8 rounded-full text-[13px] font-semibold tracking-[-0.01em] whitespace-nowrap cursor-pointer transition-colors duration-200 focus:outline-none ${
                  isActive ? 'text-white' : 'text-[#b7beb7] hover:text-white'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Right: Dynamic Brand Color CTA */}
        <div className="pointer-events-auto justify-self-end">
          <button
            type="button"
            onClick={onScrollToBooking}
            className="s-btn-brand flex h-10 items-center justify-center gap-1.5 px-4 sm:px-5 text-[13px] cursor-pointer"
            aria-label="Перейти к онлайн-записи"
          >
            <CalendarCheck size={16} weight="bold" />
            <span>Записаться</span>
          </button>
        </div>
      </div>
    </header>
  );
};
