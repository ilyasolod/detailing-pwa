import React, { useState, useRef, useEffect, useCallback } from 'react'
import type { GalleryPhoto } from '../../types/database'
import { X, CaretLeft, CaretRight, ArrowsOutSimple } from '@phosphor-icons/react'

interface PortfolioBlockProps {
  photos: GalleryPhoto[]
  brandColor?: string
}

export const PortfolioBlock: React.FC<PortfolioBlockProps> = ({ photos }) => {
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null)
  const [activeSlideIndex, setActiveSlideIndex] = useState<number>(0)
  const scrollContainerRef = useRef<HTMLDivElement>(null)

  // Track active slide based on scroll position
  const handleScroll = useCallback(() => {
    const el = scrollContainerRef.current
    if (!el) return
    const scrollLeft = el.scrollLeft
    const card = el.firstElementChild as HTMLElement | null
    const cardWidth = card ? card.offsetWidth : 300
    const gap = 16
    const index = Math.round(scrollLeft / (cardWidth + gap))
    setActiveSlideIndex(Math.min(Math.max(index, 0), photos.length - 1))
  }, [photos.length])

  useEffect(() => {
    const el = scrollContainerRef.current
    if (!el) return
    el.addEventListener('scroll', handleScroll, { passive: true })
    return () => el.removeEventListener('scroll', handleScroll)
  }, [handleScroll])

  // Scroll one card left or right
  const scrollStep = (direction: 'left' | 'right') => {
    const el = scrollContainerRef.current
    if (!el) return
    const card = el.firstElementChild as HTMLElement | null
    const cardWidth = card ? card.offsetWidth : 300
    const gap = 16
    const step = cardWidth + gap

    el.scrollBy({
      left: direction === 'right' ? step : -step,
      behavior: 'smooth',
    })
  }

  // Keyboard navigation for fullscreen lightbox modal
  useEffect(() => {
    if (selectedIndex === null) return

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setSelectedIndex(null)
      } else if (e.key === 'ArrowLeft') {
        setSelectedIndex((prev) => (prev !== null && prev > 0 ? prev - 1 : photos.length - 1))
      } else if (e.key === 'ArrowRight') {
        setSelectedIndex((prev) => (prev !== null && prev < photos.length - 1 ? prev + 1 : 0))
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [selectedIndex, photos.length])

  if (!photos || photos.length === 0) return null

  return (
    <section id="portfolio-section" className="mx-auto max-w-4xl px-4 py-12 sm:px-6">
      {/* Section Header with Monospace Micro-label, Heading, and Carousel Navigation */}
      <div className="flex items-end justify-between gap-4 border-b border-white/[0.08] pb-4">
        <div>
          <div className="font-mono-tag text-[11px] font-medium uppercase tracking-wider text-zinc-500">
            // 01 ПОРТФОЛИО
          </div>
          <h2
            className="mt-1 font-bold tracking-tight text-white leading-tight [text-wrap:balance]"
            style={{ fontSize: 'clamp(22px, 5vw, 32px)', letterSpacing: '-0.02em' }}
          >
            <span>Наши работы</span>{' '}
            <span className="text-zinc-500 font-normal">· Результат детейлинга</span>
          </h2>
        </div>

        {/* Counter & Arrow Navigation */}
        <div className="flex items-center gap-2">
          <span className="font-mono-tag text-xs font-semibold text-zinc-400 bg-white/[0.04] border border-white/[0.08] px-2.5 py-1.5 rounded-lg select-none">
            {String(activeSlideIndex + 1).padStart(2, '0')} / {String(photos.length).padStart(2, '0')}
          </span>

          {photos.length > 1 && (
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => scrollStep('left')}
                aria-label="Предыдущее фото"
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/[0.08] bg-white/[0.03] text-zinc-300 hover:text-white hover:bg-white/[0.08] hover:border-white/20 transition-all cursor-pointer"
              >
                <CaretLeft size={16} weight="bold" />
              </button>
              <button
                type="button"
                onClick={() => scrollStep('right')}
                aria-label="Следующее фото"
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/[0.08] bg-white/[0.03] text-zinc-300 hover:text-white hover:bg-white/[0.08] hover:border-white/20 transition-all cursor-pointer"
              >
                <CaretRight size={16} weight="bold" />
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Horizontal Swipe Carousel (Mobile touch-swipe + Desktop scroll / arrows) */}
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
                e.preventDefault()
                setSelectedIndex(index)
              }
            }}
            className="group relative flex-shrink-0 w-[78vw] sm:w-[280px] md:w-[320px] snap-start aspect-[4/5] cursor-pointer overflow-hidden rounded-2xl border border-white/[0.08] bg-zinc-900 focus:outline-none focus:border-white/40 transition-all hover:border-white/20 hover:shadow-xl"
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

            {/* Subtle bottom info bar */}
            <div className="absolute inset-x-0 bottom-0 flex items-center justify-between p-3.5 bg-gradient-to-t from-black/80 via-black/40 to-transparent">
              <span className="font-mono-tag text-[11px] font-semibold text-zinc-300">
                #{String(index + 1).padStart(2, '0')}
              </span>
              <span className="flex h-7 w-7 items-center justify-center rounded-md bg-white/10 text-white backdrop-blur-sm opacity-80 group-hover:opacity-100 transition-opacity">
                <ArrowsOutSimple size={14} />
              </span>
            </div>
          </div>
        ))}
      </div>

      {/* Subtle indicator bar for mobile swipe feedback */}
      {photos.length > 1 && (
        <div className="mt-3 flex items-center justify-center gap-1.5 sm:hidden">
          {photos.map((_, i) => (
            <span
              key={i}
              className={`h-1 rounded-full transition-all duration-200 ${
                activeSlideIndex === i ? 'w-5 bg-white' : 'w-1.5 bg-white/20'
              }`}
            />
          ))}
        </div>
      )}

      {/* Fullscreen Lightbox Modal */}
      {selectedIndex !== null && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Полноэкранный просмотр фотографии"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0C0D0E]/95 p-4"
          onClick={() => setSelectedIndex(null)}
        >
          {/* Top Bar with Counter and Close Button */}
          <div className="absolute top-4 inset-x-4 flex items-center justify-between z-10 max-w-4xl mx-auto">
            <span className="font-mono-tag text-xs text-zinc-300 bg-white/10 px-3 py-1.5 rounded-md border border-white/10">
              {String(selectedIndex + 1).padStart(2, '0')} / {String(photos.length).padStart(2, '0')}
            </span>

            <button
              type="button"
              onClick={() => setSelectedIndex(null)}
              className="flex h-10 w-10 items-center justify-center rounded-lg border border-white/15 bg-white/10 text-white hover:bg-white/20 transition-colors cursor-pointer"
              aria-label="Закрыть просмотр"
            >
              <X size={20} />
            </button>
          </div>

          {/* Active Image */}
          <div
            className="relative flex items-center justify-center max-w-4xl max-h-[82vh] w-full"
            onClick={(e) => e.stopPropagation()}
          >
            <img
              src={photos[selectedIndex]?.image_url}
              alt={`Увеличенная работа ${selectedIndex + 1}`}
              className="max-h-[80vh] max-w-full rounded-xl object-contain border border-white/10 shadow-2xl"
            />
          </div>

          {/* Previous / Next Controls */}
          {photos.length > 1 && (
            <>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation()
                  setSelectedIndex((prev) => (prev !== null && prev > 0 ? prev - 1 : photos.length - 1))
                }}
                className="absolute left-4 top-1/2 -translate-y-1/2 flex h-11 w-11 items-center justify-center rounded-xl border border-white/10 bg-black/60 text-white hover:bg-white/20 transition-colors cursor-pointer"
                aria-label="Предыдущее фото"
              >
                <CaretLeft size={22} weight="bold" />
              </button>

              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation()
                  setSelectedIndex((prev) => (prev !== null && prev < photos.length - 1 ? prev + 1 : 0))
                }}
                className="absolute right-4 top-1/2 -translate-y-1/2 flex h-11 w-11 items-center justify-center rounded-xl border border-white/10 bg-black/60 text-white hover:bg-white/20 transition-colors cursor-pointer"
                aria-label="Следующее фото"
              >
                <CaretRight size={22} weight="bold" />
              </button>
            </>
          )}
        </div>
      )}
    </section>
  )
}
