import React, { useState, useEffect } from 'react'
import { useParams } from 'react-router'
import type { CompanyPublicData, Booking } from '../types/database'
import { getStudioData, invalidateStudioCache } from '../lib/data-provider'
import { getCompanyCssVariables } from '../lib/theme'
import { PublicHeader } from '../components/public/PublicHeader'
import { HeroBlock } from '../components/public/HeroBlock'
import { PortfolioBlock } from '../components/public/PortfolioBlock'
import { ServicesBlock, type BodyType } from '../components/public/ServicesBlock'
import { BookingFormBlock } from '../components/public/BookingFormBlock'
import { BookingSuccessModal } from '../components/public/BookingSuccessModal'
import { FooterBlock } from '../components/public/FooterBlock'
import { SpinnerGap, WarningCircle, WifiSlash, ArrowCounterClockwise } from '@phosphor-icons/react'

export const PublicCompanyPage: React.FC = () => {
  const { slug } = useParams<{ slug: string }>()
  const [data, setData] = useState<CompanyPublicData | null>(null)
  const [loading, setLoading] = useState<boolean>(true)
  const [error, setError] = useState<string | null>(null)
  const [isNotFound, setIsNotFound] = useState<boolean>(false)
  const [retryCount, setRetryCount] = useState<number>(0)

  // Body type selection for instant price recalculation (sedan, crossover, suv)
  const [selectedBodyType, setSelectedBodyType] = useState<BodyType>('sedan')

  // Selected services state for multi-selection
  const [selectedServiceIds, setSelectedServiceIds] = useState<string[]>([])

  // Modal state when a booking is created
  const [createdBooking, setCreatedBooking] = useState<Booking | null>(null)

  // Track if booking form is visible on screen to smoothly hide the floating sticky bar
  const [isBookingVisible, setIsBookingVisible] = useState<boolean>(false)

  useEffect(() => {
    let isCurrent = true
    if (!slug) {
      setIsNotFound(true)
      setError('Не указан идентификатор студии')
      setLoading(false)
      return
    }

    setLoading(true)
    setError(null)
    setIsNotFound(false)

    getStudioData(slug)
      .then((res) => {
        if (!isCurrent) return
        if (!res) {
          setIsNotFound(true)
          setError(`Детейлинг-центр «${slug}» не найден или деактивирован.`)
        } else {
          setIsNotFound(false)
          setData(res)
          // Default: select the first service to provide immediate calculation
          if (res.services.length > 0 && res.services[0]) {
            setSelectedServiceIds([res.services[0].id])
          }

          // Clean URL slug: replace %20 or uppercase with clean studio slug without page reload
          if (typeof window !== 'undefined' && res.company.slug) {
            const currentPath = window.location.pathname
            const expectedPath = `/c/${res.company.slug}`
            if (currentPath !== expectedPath && decodeURIComponent(currentPath) !== expectedPath) {
              window.history.replaceState(null, '', expectedPath)
            }
          }
        }
      })
      .catch((err) => {
        if (isCurrent) {
          setIsNotFound(false)
          setError(err instanceof Error ? err.message : 'Ошибка при загрузке студии')
        }
      })
      .finally(() => {
        if (isCurrent) setLoading(false)
      })

    return () => {
      isCurrent = false
    }
  }, [slug, retryCount])

  // Dynamic OpenGraph, Meta Description & Document Title for WhatsApp Link Previews
  useEffect(() => {
    if (!data?.company) return
    const company = data.company
    const title = `${company.name} — Онлайн-расчет стоимости и запись`
    const description =
      'Выберите кузов авто, отметьте нужные услуги и узнайте предварительную стоимость за 1 минуту.'
    const imageUrl =
      company.design_settings.hero_image ||
      data.gallery_photos[0]?.image_url ||
      '/favicon.svg'

    document.title = title

    const setMetaTag = (attrName: string, attrVal: string, content: string) => {
      let meta = document.querySelector(`meta[${attrName}="${attrVal}"]`)
      if (!meta) {
        meta = document.createElement('meta')
        meta.setAttribute(attrName, attrVal)
        document.head.appendChild(meta)
      }
      meta.setAttribute('content', content)
    }

    setMetaTag('name', 'description', description)
    setMetaTag('property', 'og:title', title)
    setMetaTag('property', 'og:description', description)
    setMetaTag('property', 'og:image', imageUrl)
    setMetaTag('property', 'og:type', 'website')
  }, [data])

  // IntersectionObserver on booking section to hide floating sticky calculation bar
  useEffect(() => {
    if (!data) return
    const el = document.getElementById('booking-section')
    if (!el) return

    const observer = new IntersectionObserver(
      ([entry]) => {
        setIsBookingVisible(entry ? entry.isIntersecting : false)
      },
      {
        threshold: 0.1,
      }
    )

    observer.observe(el)
    return () => observer.disconnect()
  }, [data])

  const handleRetry = () => {
    invalidateStudioCache()
    setRetryCount((prev) => prev + 1)
  }

  const handleToggleService = (serviceId: string) => {
    setSelectedServiceIds((prev) => {
      if (prev.includes(serviceId)) {
        return prev.filter((id) => id !== serviceId)
      } else {
        return [...prev, serviceId]
      }
    })
  }

  const handleScrollToServices = () => {
    document.getElementById('services-section')?.scrollIntoView({ behavior: 'smooth' })
  }

  const handleScrollToBooking = () => {
    document.getElementById('booking-section')?.scrollIntoView({ behavior: 'smooth' })
  }

  if (loading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-[#0C0D0E] text-white">
        <SpinnerGap size={36} className="animate-spin text-zinc-400 mb-3" />
        <p className="font-mono-tag text-xs text-zinc-400">Загрузка данных студии...</p>
      </div>
    )
  }

  if (error || !data) {
    const isNetworkOrServerError = !isNotFound && Boolean(error)
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-[#0C0D0E] p-6 text-center text-white">
        <div className="rounded-2xl border border-white/[0.12] bg-[#141619] p-8 max-w-md w-full shadow-2xl">
          {isNetworkOrServerError ? (
            <WifiSlash size={40} className="mx-auto text-amber-400 mb-4" />
          ) : (
            <WarningCircle size={40} className="mx-auto text-zinc-400 mb-4" />
          )}
          <h2 className="text-xl font-bold">
            {isNetworkOrServerError ? 'Ошибка подключения' : 'Студия не найдена'}
          </h2>
          <p className="mt-2 text-xs text-zinc-400 leading-relaxed">
            {error || 'Детейлинг-центр не зарегистрирован в системе или ссылка некорректна.'}
          </p>

          {isNetworkOrServerError && (
            <button
              type="button"
              onClick={handleRetry}
              className="mt-6 inline-flex items-center justify-center gap-2 rounded-xl bg-white hover:bg-zinc-200 text-black font-bold px-5 py-2.5 text-xs transition-colors cursor-pointer w-full shadow-md"
            >
              <ArrowCounterClockwise size={16} weight="bold" />
              <span>Повторить попытку</span>
            </button>
          )}
        </div>
      </div>
    )
  }

  const { company, services, gallery_photos, weekly_schedule } = data
  const cssVariables = getCompanyCssVariables(company.design_settings)
  const brandColor = company.design_settings.primary_color || 'var(--accent, #F4F4F2)'

  return (
    <div
      style={cssVariables}
      className="min-h-screen bg-[var(--bg-base,#0C0D0E)] text-[#F4F4F2] flex flex-col antialiased selection:bg-white selection:text-black"
    >
      {/* 0. Sticky Slim Header */}
      <PublicHeader
        company={company}
        onScrollToBooking={handleScrollToBooking}
        brandColor={brandColor}
      />

      <main className="flex-1">
        {/* 1. Hero Screen (Punchy contrast on the right, clear editorial copy on the left) */}
        <HeroBlock
          company={company}
          onScrollToServices={handleScrollToServices}
          onScrollToBooking={handleScrollToBooking}
        />

        {/* 2. Portfolio Gallery (Horizontal swipe carousel with counter and arrows) */}
        <PortfolioBlock photos={gallery_photos} brandColor={brandColor} />

        {/* 3. Services Catalog with Body Type Segmented Control & Sticky Calculation Bar */}
        <ServicesBlock
          company={company}
          services={services}
          selectedServiceIds={selectedServiceIds}
          selectedBodyType={selectedBodyType}
          onSelectBodyType={setSelectedBodyType}
          onToggleService={handleToggleService}
          onProceedToBooking={handleScrollToBooking}
          isBookingVisible={isBookingVisible}
          brandColor={brandColor}
        />

        {/* 4. Booking Form (Time intervals, smart disabled/active WhatsApp button) */}
        <BookingFormBlock
          company={company}
          services={services}
          selectedServiceIds={selectedServiceIds}
          selectedBodyType={selectedBodyType}
          onBookingCreated={(booking) => setCreatedBooking(booking)}
          brandColor={brandColor}
        />
      </main>

      {/* 5. Footer Contacts, Schedule & Responsive SVG Wordmark without clipping */}
      <FooterBlock company={company} schedule={weekly_schedule} brandColor={brandColor} />

      {/* Floating Demo Badge (Subtle, non-intrusive) */}
      {Boolean((company as any).is_demo) && (
        <aside
          aria-label="Демонстрационный режим"
          className="fixed bottom-4 right-4 z-30 flex items-center gap-2 rounded-full bg-black/90 border border-white/10 px-3.5 py-1.5 font-mono-tag text-[11px] text-zinc-300 backdrop-blur-sm shadow-xl pointer-events-none select-none"
        >
          <span className="h-2 w-2 rounded-full bg-emerald-400" />
          <span>Демо-версия сайта</span>
        </aside>
      )}

      {/* Booking Success Modal & WhatsApp Redirect */}
      {createdBooking && (
        <BookingSuccessModal
          company={company}
          booking={createdBooking}
          onClose={() => setCreatedBooking(null)}
        />
      )}
    </div>
  )
}
