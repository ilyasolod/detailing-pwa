'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowsOutSimple,
  CaretLeft,
  CaretRight,
  X,
} from '@phosphor-icons/react';
import type { GalleryPhoto } from '@/types/studio';
import { useScrollReveal } from '@/hooks/useScrollReveal';

interface PortfolioBlockProps {
  photos: GalleryPhoto[];
}

export const PortfolioBlock: React.FC<PortfolioBlockProps> = ({ photos }) => {
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
  const [activeSlideIndex, setActiveSlideIndex] = useState<number>(0);
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const { ref: sectionRef, visible } = useScrollReveal<HTMLElement>();

  const handleScroll = useCallback(() => {
    const el = scrollContainerRef.current;
    if (!el) return;
    const scrollLeft = el.scrollLeft;
    const card = el.firstElementChild as HTMLElement | null;
    const cardWidth = card ? card.offsetWidth : 300;
    const gap = 16;
    const index = Math.round(scrollLeft / (cardWidth + gap));
    setActiveSlideIndex(Math.min(Math.max(index, 0), photos.length - 1));
  }, [photos.length]);

  useEffect(() => {
    const el = scrollContainerRef.current;
    if (!el) return;
    el.addEventListener('scroll', handleScroll, { passive: true });
    return () => el.removeEventListener('scroll', handleScroll);
  }, [handleScroll]);

  const scrollStep = (direction: 'left' | 'right') => {
    const el = scrollContainerRef.current;
    if (!el) return;
    const card = el.firstElementChild as HTMLElement | null;
    const cardWidth = card ? card.offsetWidth : 300;
    const gap = 16;
    const step = cardWidth + gap;
    el.scrollBy({
      left: direction === 'right' ? step : -step,
      behavior: 'smooth',
    });
  };

  useEffect(() => {
    if (selectedIndex === null) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setSelectedIndex(null);
      } else if (e.key === 'ArrowLeft') {
        setSelectedIndex((prev) =>
          prev !== null && prev > 0 ? prev - 1 : photos.length - 1,
        );
      } else if (e.key === 'ArrowRight') {
        setSelectedIndex((prev) =>
          prev !== null && prev < photos.length - 1 ? prev + 1 : 0,
        );
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedIndex, photos.length]);

  if (!photos || photos.length === 0) return null;

  return (
    <section
      id="portfolio-section"
      ref={sectionRef}
      className={`reveal-section ${visible ? 'is-visible' : ''} scroll-mt-24 mx-auto max-w-4xl px-4 py-12 sm:px-6`}
    >
      <div className="flex items-end justify-between gap-4 border-b border-white/[0.08] pb-4">
        <div>
          <div className="font-mono-tag text-[11px] font-medium uppercase tracking-wider text-zinc-500">
            // 01 ПОРТФОЛИО
          </div>
          <h2
            className="mt-1 font-bold tracking-tight text-white leading-tight [text-wrap:balance]"
            style={{
              fontSize: 'clamp(22px, 5vw, 32px)',
              letterSpacing: '-0.02em',
            }}
          >
            <span>Наши работы</span>{' '}
            <span className="text-zinc-500 font-normal">
              · Результат детейлинга
            </span>
          </h2>
        </div>

        <div className="flex items-center gap-2">
          <span className="liquid-glass tnum text-xs font-semibold text-zinc-300 px-3 py-1.5 rounded-full select-none">
            {String(activeSlideIndex + 1).padStart(2, '0')} /{' '}
            {String(photos.length).padStart(2, '0')}
          </span>

          {photos.length > 1 && (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => scrollStep('left')}
                aria-label="Предыдущее фото"
                className="liquid-tile flex h-9 w-9 items-center justify-center rounded-full text-zinc-300 hover:text-white cursor-pointer"
              >
                <CaretLeft size={16} weight="bold" />
              </button>
              <button
                type="button"
                onClick={() => scrollStep('right')}
                aria-label="Следующее фото"
                className="liquid-tile flex h-9 w-9 items-center justify-center rounded-full text-zinc-300 hover:text-white cursor-pointer"
              >
                <CaretRight size={16} weight="bold" />
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Horizontal Swipe Carousel */}
      <div
        ref={scrollContainerRef}
        className="mt-6 flex gap-4 overflow-x-auto snap-x snap-mandatory scroll-smooth pb-3 pt-1 no-scrollbar cursor-grab active:cursor-grabbing"
        style={{ scrollPaddingLeft: '4px' }}
      >
        {photos.map((photo, index) => (
          <div
            key={photo.id || index}
            role="button"
            tabIndex={0}
            onClick={() => setSelectedIndex(index)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                setSelectedIndex(index);
              }
            }}
            className="group relative flex-shrink-0 w-[78vw] sm:w-[280px] md:w-[310px] snap-start aspect-[4/5] cursor-pointer overflow-hidden rounded-[22px] border border-white/[0.1] bg-zinc-900 focus:outline-none transition-all duration-300 hover:border-white/25 hover:-translate-y-0.5 hover:shadow-2xl active:scale-[0.985]"
            aria-label={`Открыть фотографию работы ${index + 1} из ${photos.length}`}
          >
            <img
              src={photo.image_url}
              alt={`Пример выполненной работы ${index + 1}`}
              loading="lazy"
              width="600"
              height="750"
              className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-105"
            />

            <div className="absolute inset-x-0 bottom-0 flex items-center justify-between p-3.5 bg-gradient-to-t from-black/80 via-black/35 to-transparent">
              <span className="liquid-glass tnum text-[11px] font-semibold px-2.5 py-0.5 rounded-full text-zinc-200">
                #{String(index + 1).padStart(2, '0')}
              </span>
              <span className="liquid-glass flex h-8 w-8 items-center justify-center rounded-full text-white opacity-85 group-hover:opacity-100 transition-opacity">
                <ArrowsOutSimple size={14} />
              </span>
            </div>
          </div>
        ))}
      </div>

      {photos.length > 1 && (
        <div className="mt-3 flex items-center justify-center gap-1.5 sm:hidden">
          {photos.map((_, i) => (
            <span
              key={i}
              className="h-1.5 rounded-full transition-all duration-200"
              style={{
                width: activeSlideIndex === i ? 20 : 6,
                background:
                  activeSlideIndex === i
                    ? 'var(--s-accent)'
                    : 'rgba(255,255,255,0.2)',
              }}
            />
          ))}
        </div>
      )}

      {/* Fullscreen Lightbox */}
      {selectedIndex !== null && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Полноэкранный просмотр фотографии"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B0D0C]/92 p-4 backdrop-blur-xl animate-fade-up"
          onClick={() => setSelectedIndex(null)}
        >
          <div className="absolute top-4 inset-x-4 flex items-center justify-between z-10 max-w-4xl mx-auto">
            <span className="liquid-glass tnum text-xs text-zinc-200 px-3.5 py-1.5 rounded-full">
              {String(selectedIndex + 1).padStart(2, '0')} /{' '}
              {String(photos.length).padStart(2, '0')}
            </span>

            <button
              type="button"
              onClick={() => setSelectedIndex(null)}
              className="liquid-tile flex h-10 w-10 items-center justify-center rounded-full text-white cursor-pointer"
              aria-label="Закрыть просмотр"
            >
              <X size={20} />
            </button>
          </div>

          <div
            className="relative flex items-center justify-center max-w-4xl max-h-[82vh] w-full"
            onClick={(e) => e.stopPropagation()}
          >
            <img
              src={photos[selectedIndex]?.image_url}
              alt={`Увеличенная работа ${selectedIndex + 1}`}
              className="max-h-[80vh] max-w-full rounded-[20px] object-contain border border-white/15 shadow-2xl"
            />
          </div>

          {photos.length > 1 && (
            <>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setSelectedIndex((prev) =>
                    prev !== null && prev > 0 ? prev - 1 : photos.length - 1,
                  );
                }}
                className="liquid-tile absolute left-4 top-1/2 -translate-y-1/2 flex h-11 w-11 items-center justify-center rounded-full text-white cursor-pointer"
                aria-label="Предыдущее фото"
              >
                <CaretLeft size={22} weight="bold" />
              </button>

              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setSelectedIndex((prev) =>
                    prev !== null && prev < photos.length - 1 ? prev + 1 : 0,
                  );
                }}
                className="liquid-tile absolute right-4 top-1/2 -translate-y-1/2 flex h-11 w-11 items-center justify-center rounded-full text-white cursor-pointer"
                aria-label="Следующее фото"
              >
                <CaretRight size={22} weight="bold" />
              </button>
            </>
          )}
        </div>
      )}
    </section>
  );
};
