/**
 * ============================================================================
 * Единая прослойка данных (Data Provider)
 * ============================================================================
 * Переключает источник данных в зависимости от режима:
 * - sheets: автономная работа с Google Таблицей клиента (без Supabase)
 * - demo  : работа через существующий detailing-engine или локальный client.json
 */

import { isSheetsMode, setRuntimeScriptUrl } from '../config/client-config'
import type { CompanyPublicData, AvailableSlot, Booking, Company, Service, GalleryPhoto, WeeklyScheduleDay } from '../types/database'
import {
  fetchSheetsConfig,
  fetchSheetsSlots,
  createSheetsBooking,
  adaptSheetsConfigToPublicData,
  invalidateSheetsConfigCache,
} from './google-sheets-api'
import {
  getCompanyBySlug as getCompanyBySlugEngine,
  getAvailableSlots as getAvailableSlotsEngine,
  createBooking as createBookingEngine,
} from './detailing-engine'

export interface ClientJsonRecord {
  slug: string
  studioName: string
  tagline?: string
  currency?: string
  whatsapp: string
  ownerEmail?: string
  address?: string
  colors?: {
    primary?: string
    accent?: string
    themePreset?: string
  }
  logoUrl?: string
  logoStyle?: 'plain' | 'invert' | 'plate'
  heroPhoto?: string
  mapUrl?: string
  gisUrl?: string
  facts?: Array<{ label: string; value: string }>
  schedule?: {
    openTime?: string
    closeTime?: string
    slotStepMin?: number
    boxesCount?: number
    maxDaysAhead?: number
  }
  services?: {
    id: string
    name: string
    price: number
    durationMin: number
    description?: string
    active?: boolean
  }[]
  photos?: string[]
  isDemo?: boolean
  scriptUrl?: string
}

export function cleanSlugKey(str: string): string {
  try {
    str = decodeURIComponent(str)
  } catch {}
  return str.toLowerCase().replace(/[^a-z0-9а-яё]/gi, '')
}

// Кэш загруженных client.json для быстрого синхронного доступа к расписанию и слотам
const clientDataMemoryCache = new Map<string, ClientJsonRecord>()

// Статический реестр клиентов из папки clients/ (eagerly resolved by Vite at build and dev time)
function populateClientRegistry(): void {
  try {
    const eagerClients = import.meta.glob<Record<string, any>>('../../clients/*/client.json', {
      eager: true,
    })
    for (const [filePath, mod] of Object.entries(eagerClients)) {
      const json = (mod?.default || mod) as ClientJsonRecord
      if (json && (json.slug || json.studioName)) {
        const folderSlug = filePath.split('/').slice(-2)[0] || ''
        const detectedSlug = json.slug || folderSlug
        if (detectedSlug) {
          const keysToRegister = new Set<string>([
            detectedSlug,
            detectedSlug.toLowerCase(),
            folderSlug,
            folderSlug.toLowerCase(),
            cleanSlugKey(detectedSlug),
            cleanSlugKey(folderSlug),
            detectedSlug.toLowerCase().replace(/[^a-z0-9_-]+/g, '-'),
            folderSlug.toLowerCase().replace(/[^a-z0-9_-]+/g, '-'),
          ])

          if (json.studioName) {
            keysToRegister.add(json.studioName)
            keysToRegister.add(json.studioName.toLowerCase())
            keysToRegister.add(cleanSlugKey(json.studioName))
            keysToRegister.add(json.studioName.toLowerCase().replace(/[^a-z0-9_-]+/g, '-'))
            keysToRegister.add(json.studioName.toLowerCase().replace(/\s+/g, '-'))
          }

          // Special known studio aliases
          const lower = detectedSlug.toLowerCase()
          if (lower.includes('carlion') || lower.includes('car-lion')) {
            keysToRegister.add('carlion')
            keysToRegister.add('car-lion')
            keysToRegister.add('car lion')
            keysToRegister.add('carlion detailing')
            keysToRegister.add('carlion-detailing')
          }
          if (lower.includes('california')) {
            keysToRegister.add('california')
            keysToRegister.add('california-detailing')
            keysToRegister.add('california detailing')
            keysToRegister.add('detailing-centre-california')
          }
          if (lower.includes('department') || lower.includes('car-wash')) {
            keysToRegister.add('car-wash-department')
            keysToRegister.add('car wash department')
            keysToRegister.add('department')
            keysToRegister.add('carwash')
          }
          if (lower.includes('ali-pdr')) {
            keysToRegister.add('ali-pdr-service')
            keysToRegister.add('ali-pdr')
            keysToRegister.add('alipdr')
            keysToRegister.add('ali pdr')
          }
          if (lower.includes('303')) {
            keysToRegister.add('303')
            keysToRegister.add('303-detailing')
            keysToRegister.add('303 detailing')
            keysToRegister.add('303detailing')
          }

          for (const key of keysToRegister) {
            if (key) {
              clientDataMemoryCache.set(key, json)
            }
          }
        }
      }
    }
  } catch {
    // В изолированных средах или тестах
  }
}

populateClientRegistry()

/**
 * Преобразование client.json (из папки clients/<slug>/) в формат CompanyPublicData
 */
export function adaptClientJsonToPublicData(
  json: ClientJsonRecord,
  slug: string
): CompanyPublicData {
  const companyId = `client-${slug}`
  const primaryColor = json.colors?.primary || '#F4F4F2'
  const accentColor = json.colors?.accent || '#FFFFFF'
  const themePreset = json.colors?.themePreset || 'dark_studio'

  const company: Company & { max_days_ahead?: number; email?: string; is_demo?: boolean } = {
    id: companyId,
    slug,
    name: json.studioName || slug,
    description: json.tagline || 'Профессиональный детейлинг автомобилей',
    logo_url: json.logoUrl || null,
    address: json.address || 'г. Алматы',
    whatsapp_number: json.whatsapp || '77777777777',
    timezone: 'Asia/Almaty',
    active: true,
    created_at: new Date().toISOString(),
    duration_calculation_mode: 'sum',
    design_settings: {
      theme_preset: themePreset,
      primary_color: primaryColor,
      accent_color: accentColor,
      hero_image: json.heroPhoto,
      logo_style: json.logoStyle || 'plain',
      map_url: json.mapUrl,
      gis_url: json.gisUrl,
      facts: json.facts,
    },
    map_url: json.mapUrl,
    gis_url: json.gisUrl,
    logo_style: json.logoStyle || 'plain',
    facts: json.facts,
    max_days_ahead: json.schedule?.maxDaysAhead || 60,
    email: json.ownerEmail || undefined,
    is_demo: json.isDemo !== false,
  } as any

  const services: Service[] = (json.services || []).map((s, idx) => ({
    id: s.id || `srv-${idx + 1}`,
    company_id: companyId,
    name: s.name,
    description: s.description || null,
    price_from: Number(s.price) || 0,
    duration_minutes: Number(s.durationMin) || 60,
    image_url: null,
    active: s.active !== false,
    sort_order: idx + 1,
  }))

  const openTime = json.schedule?.openTime || '09:00'
  const closeTime = json.schedule?.closeTime || '20:00'

  const weekly_schedule: WeeklyScheduleDay[] = [0, 1, 2, 3, 4, 5, 6].map((weekday) => ({
    id: `sched-${weekday}`,
    company_id: companyId,
    weekday,
    is_working: true,
    opening_time: openTime,
    closing_time: closeTime,
  }))

  const rawPhotos = Array.isArray(json.photos) && json.photos.length > 0 ? json.photos : []
  const gallery_photos: GalleryPhoto[] = rawPhotos.map((url, idx) => ({
    id: `photo-${idx + 1}`,
    company_id: companyId,
    image_url: url,
    sort_order: idx + 1,
  }))

  if (gallery_photos.length === 0) {
    gallery_photos.push(
      {
        id: 'photo-1',
        company_id: companyId,
        image_url: 'https://images.unsplash.com/photo-1601362840469-51e4d8d58785?auto=format&fit=crop&w=1200&q=80',
        sort_order: 1,
      },
      {
        id: 'photo-2',
        company_id: companyId,
        image_url: 'https://images.unsplash.com/photo-1617814076367-b759c7d7e738?auto=format&fit=crop&w=1200&q=80',
        sort_order: 2,
      },
      {
        id: 'photo-3',
        company_id: companyId,
        image_url: 'https://images.unsplash.com/photo-1520340356584-f9917d1eea6f?auto=format&fit=crop&w=1200&q=80',
        sort_order: 3,
      }
    )
  }

  return {
    company,
    services,
    gallery_photos,
    weekly_schedule,
    schedule_breaks: [],
  }
}

/**
 * Нормализация номера телефона для ссылки WhatsApp
 * Если 11 цифр и начинается с 8 — заменяем первую цифру на 7 (Казахстан/РФ)
 */
export function normalizeWhatsAppNumber(phone: string): string {
  const digits = String(phone).replace(/\D/g, '')
  if (digits.length === 11 && digits.startsWith('8')) {
    return '7' + digits.slice(1)
  }
  return digits
}

/**
 * Форматирование стоимости с разделителями тысяч (например: 25 000 ₸)
 */
export function formatCurrency(amount: number): string {
  const formatted = Math.round(amount).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ')
  return `${formatted} ₸`
}

/**
 * Получение всех публичных данных студии (название, контакты, услуги, график)
 */
export async function getStudioData(slug = '303-detailing'): Promise<CompanyPublicData | null> {
  const decoded = decodeURIComponent(slug).trim()
  const clean = cleanSlugKey(decoded)
  const normalizedSlug = decoded.toLowerCase().replace(/[^a-z0-9_-]+/g, '-')

  // 1. ПРИОРИТЕТ #1: Проверяем Фабрику Клиентов (client.json)
  let clientJson =
    clientDataMemoryCache.get(slug) ||
    clientDataMemoryCache.get(decoded) ||
    clientDataMemoryCache.get(decoded.toLowerCase()) ||
    clientDataMemoryCache.get(normalizedSlug) ||
    clientDataMemoryCache.get(clean)

  // Поиск по частичному совпадению в кэше
  if (!clientJson && clean) {
    for (const client of clientDataMemoryCache.values()) {
      const cClean = cleanSlugKey(client.slug)
      const nClean = cleanSlugKey(client.studioName)
      if (
        cClean === clean ||
        nClean === clean ||
        (clean.length >= 4 && (cClean.includes(clean) || clean.includes(cClean) || nClean.includes(clean) || clean.includes(nClean)))
      ) {
        clientJson = client
        break
      }
    }
  }

  // Если в памяти еще нет — пробуем загрузить динамически через fetch
  if (!clientJson) {
    try {
      const urlsToTry = [
        `/clients/${encodeURIComponent(slug)}/client.json`,
        `/clients/${encodeURIComponent(decoded)}/client.json`,
        `/clients/${encodeURIComponent(normalizedSlug)}/client.json`,
        `/clients/${encodeURIComponent(clean)}/client.json`,
      ]
      // В одиночной сборке в корне лежит /client.json
      if (slug === import.meta.env.VITE_DEFAULT_COMPANY_SLUG || slug === 'sheets-studio') {
        urlsToTry.push('/client.json')
      }
      for (const url of urlsToTry) {
        try {
          const res = await fetch(url)
          if (res.ok) {
            const fetched = (await res.json()) as ClientJsonRecord
            if (fetched && (fetched.studioName || fetched.slug)) {
              clientJson = fetched
              clientDataMemoryCache.set(slug, fetched)
              clientDataMemoryCache.set(fetched.slug, fetched)
              clientDataMemoryCache.set(cleanSlugKey(fetched.slug), fetched)
              if (fetched.studioName) clientDataMemoryCache.set(cleanSlugKey(fetched.studioName), fetched)
              break
            }
          }
        } catch {
          // пробуем следующий URL
        }
      }
    } catch {
      // client.json не найден
    }
  }

  // Если найден клиент из Фабрики Клиентов:
  if (clientJson) {
    clientDataMemoryCache.set(slug, clientJson)
    clientDataMemoryCache.set(clientJson.slug, clientJson)

    // Если у этого конкретного клиента подключена боевая таблица:
    if (clientJson.scriptUrl && clientJson.isDemo === false) {
      setRuntimeScriptUrl(clientJson.scriptUrl, 'sheets')
      try {
        const config = await fetchSheetsConfig()
        const publicData = adaptSheetsConfigToPublicData(config, clientJson.slug)
        if (clientJson.photos && clientJson.photos.length > 0) {
          publicData.gallery_photos = clientJson.photos.map((url, i) => ({
            id: `photo-${i + 1}`,
            company_id: publicData.company.id,
            image_url: url,
            sort_order: i + 1,
          }))
        }
        if (clientJson.logoUrl) {
          publicData.company.logo_url = clientJson.logoUrl
        }
        if (clientJson.heroPhoto) {
          publicData.company.design_settings.hero_image = clientJson.heroPhoto
        }
        return publicData
      } catch (err) {
        console.warn('Не удалось загрузить таблицу клиента, откат к client.json:', err)
      }
    }

    // Демо-режим клиента из Фабрики: возвращаем его личные данные, шапку и услуги
    return adaptClientJsonToPublicData(clientJson, clientJson.slug)
  }

  // 2. ПРИОРИТЕТ #2: Глобальный боевой режим Google Таблицы (VITE_DATA_SOURCE=sheets) — ТОЛЬКО для мастер-шаблона Detail Lab
  if (isSheetsMode() && (clean === 'detaillab' || clean === 'sheetsstudio' || !clean)) {
    try {
      const config = await fetchSheetsConfig()
      return adaptSheetsConfigToPublicData(config, slug)
    } catch (err: unknown) {
      console.error('Ошибка загрузки данных из Google Таблицы:', err)
      throw err
    }
  }

  // 3. ПРИОРИТЕТ #3: Встроенные демо-компании ТОЛЬКО при явном запросе detail-lab / auto-studio
  if (clean === 'detaillab' || clean === 'autostudio' || clean === 'primedetailing') {
    return getCompanyBySlugEngine(slug)
  }

  // Честный 404 — студия не найдена (НИКОГДА не подменять чужие студии на Detail Lab!)
  return null
}

/**
 * Принудительный сброс кэша настроек
 */
export function invalidateStudioCache(): void {
  if (isSheetsMode()) {
    invalidateSheetsConfigCache()
  }
  clientDataMemoryCache.clear()
  populateClientRegistry()
}

/**
 * Получение доступных слотов времени на выбранную дату
 */
export async function getAvailableSlots(
  companyId: string,
  serviceIds: string[],
  dateStr: string
): Promise<AvailableSlot[]> {
  // 1. ПРИОРИТЕТ #1: Клиент из Фабрики Клиентов (client.json)
  const cachedClient = Array.from(clientDataMemoryCache.values()).find(
    (c) => `client-${c.slug}` === companyId || c.slug === companyId || companyId === 'sheets-studio'
  )

  // Если у клиента боевая таблица:
  if (cachedClient && cachedClient.scriptUrl && cachedClient.isDemo === false) {
    setRuntimeScriptUrl(cachedClient.scriptUrl, 'sheets')
    const res = await fetchSheetsSlots(dateStr, serviceIds)
    const slots = res.slots as AvailableSlot[] & { message?: string }
    if (res.message) {
      slots.message = res.message
    }
    return slots
  }

  // Если это клиент в демо-режиме:
  if (cachedClient) {
    const openTime = cachedClient.schedule?.openTime || '09:00'
    const closeTime = cachedClient.schedule?.closeTime || '20:00'
    const stepMin = cachedClient.schedule?.slotStepMin || 30

    const totalDuration = (cachedClient.services || [])
      .filter((s) => serviceIds.includes(s.id))
      .reduce((sum, s) => sum + (s.durationMin || 60), 0) || 60

    const [openH = 9, openM = 0] = openTime.split(':').map(Number)
    const [closeH = 20, closeM = 0] = closeTime.split(':').map(Number)
    const openMin = openH * 60 + openM
    const closeMin = closeH * 60 + closeM

    const slots: AvailableSlot[] = []
    let curr = openMin
    while (curr + totalDuration <= closeMin) {
      const h = Math.floor(curr / 60)
      const m = curr % 60
      const timeStr = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`
      const startDate = new Date(`${dateStr}T${timeStr}:00`)
      const endDate = new Date(startDate.getTime() + totalDuration * 60000)

      slots.push({
        starts_at: startDate.toISOString(),
        ends_at: endDate.toISOString(),
        formatted_time: timeStr,
      })
      curr += stepMin
    }
    return slots
  }

  // 2. ПРИОРИТЕТ #2: Глобальный режим Google Таблицы
  if (isSheetsMode()) {
    const res = await fetchSheetsSlots(dateStr, serviceIds)
    const slots = res.slots as AvailableSlot[] & { message?: string }
    if (res.message) {
      slots.message = res.message
    }
    return slots
  }

  // 3. Режим demo мастер-шаблона
  return getAvailableSlotsEngine(companyId, serviceIds, dateStr)
}

/**
 * Параметры создания бронирования
 */
export interface SubmitBookingParams {
  companyId: string
  serviceIds: string[]
  clientName: string
  clientPhone: string
  carMake: string
  carModel: string
  startsAt: string // ISO string
  comment?: string
  website?: string // Honeypot-поле
  idempotencyKey?: string
}

/**
 * Отправка бронирования
 */
export async function submitBooking(params: SubmitBookingParams): Promise<Booking> {
  const cachedClient = Array.from(clientDataMemoryCache.values()).find(
    (c) => `client-${c.slug}` === params.companyId || c.slug === params.companyId
  )

  // 1. ПРИОРИТЕТ #1: Клиент из Фабрики Клиентов
  if (cachedClient && cachedClient.scriptUrl && cachedClient.isDemo === false) {
    setRuntimeScriptUrl(cachedClient.scriptUrl, 'sheets')
    const dateObj = new Date(params.startsAt)
    const year = dateObj.getFullYear()
    const month = String(dateObj.getMonth() + 1).padStart(2, '0')
    const day = String(dateObj.getDate()).padStart(2, '0')
    const hours = String(dateObj.getHours()).padStart(2, '0')
    const minutes = String(dateObj.getMinutes()).padStart(2, '0')

    const dateStr = `${year}-${month}-${day}`
    const timeStr = `${hours}:${minutes}`

    return createSheetsBooking({
      name: params.clientName,
      phone: params.clientPhone,
      carMake: params.carMake,
      carModel: params.carModel,
      date: dateStr,
      time: timeStr,
      serviceIds: params.serviceIds,
      comment: params.comment,
      website: params.website,
    })
  }

  // Если это клиент из Фабрики Клиентов (client.json в демо-режиме)
  if (cachedClient) {
    const bookingNum = 'DT-DEMO-' + Math.floor(1000 + Math.random() * 9000)
    const matchedServices = (cachedClient.services || []).filter((s) => params.serviceIds.includes(s.id))
    const totalPrice = matchedServices.reduce((sum, s) => sum + s.price, 0)
    const totalDuration = matchedServices.reduce((sum, s) => sum + s.durationMin, 0) || 60

    const startDate = new Date(params.startsAt)
    const endDate = new Date(startDate.getTime() + totalDuration * 60000)

    return {
      id: bookingNum,
      company_id: params.companyId,
      public_code: bookingNum,
      client_name: params.clientName,
      client_phone: params.clientPhone,
      car_make: params.carMake,
      car_model: params.carModel,
      services_snapshot: matchedServices.map((s) => ({
        id: s.id,
        name: s.name,
        price_from: s.price,
        duration_minutes: s.durationMin,
      })),
      total_price_from: totalPrice,
      total_duration_minutes: totalDuration,
      starts_at: startDate.toISOString(),
      ends_at: endDate.toISOString(),
      status: 'pending',
      expires_at: new Date(Date.now() + 30 * 60000).toISOString(),
      created_at: new Date().toISOString(),
    }
  }

  // 2. ПРИОРИТЕТ #2: Глобальный режим Google Таблицы
  if (isSheetsMode()) {
    const dateObj = new Date(params.startsAt)
    const year = dateObj.getFullYear()
    const month = String(dateObj.getMonth() + 1).padStart(2, '0')
    const day = String(dateObj.getDate()).padStart(2, '0')
    const hours = String(dateObj.getHours()).padStart(2, '0')
    const minutes = String(dateObj.getMinutes()).padStart(2, '0')

    const dateStr = `${year}-${month}-${day}`
    const timeStr = `${hours}:${minutes}`

    return createSheetsBooking({
      name: params.clientName,
      phone: params.clientPhone,
      carMake: params.carMake,
      carModel: params.carModel,
      date: dateStr,
      time: timeStr,
      serviceIds: params.serviceIds,
      comment: params.comment,
      website: params.website,
    })
  }

  // 3. Режим demo мастер-шаблона
  return createBookingEngine({
    companyId: params.companyId,
    serviceIds: params.serviceIds,
    clientName: params.clientName,
    clientPhone: params.clientPhone,
    carMake: params.carMake,
    carModel: params.carModel,
    startsAt: params.startsAt,
    idempotencyKey: params.idempotencyKey,
  })
}

export interface WhatsAppLinkOptions {
  bodyTypeName?: string
  intervalName?: string
  customTotal?: number
}

/**
 * Построение ссылки на диалог в WhatsApp со структурированным чеком записи
 */
export function buildWhatsAppLink(
  company: Company,
  booking: Booking,
  options?: WhatsAppLinkOptions
): string {
  const phoneDigits = normalizeWhatsAppNumber(company.whatsapp_number)

  const dateObj = new Date(booking.starts_at)
  const monthNamesRu = [
    'января', 'февраля', 'марта', 'апреля', 'мая', 'июня',
    'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря',
  ]
  const dateFormatted = `${dateObj.getDate()} ${monthNamesRu[dateObj.getMonth()]} ${dateObj.getFullYear()}`

  const carInfo = `${booking.car_make} ${booking.car_model}`.trim() || 'Автомобиль'
  const bodyType = options?.bodyTypeName || 'Седан / Купе'
  const interval = options?.intervalName || 'День (12:00 – 16:00)'

  const servicesList = (booking.services_snapshot || [])
    .map((s, idx) => `${idx + 1}. ${s.name} — ${formatCurrency(s.price_from)}`)
    .join('\n')

  const totalSum = options?.customTotal || booking.total_price_from

  const messageLines = [
    `Здравствуйте! Хочу записаться в ${company.name}:`,
    ``,
    `🚗 Автомобиль: ${carInfo}`,
    `📐 Кузов: ${bodyType}`,
    ``,
    `📋 Выбранные услуги:`,
    servicesList || 'Консультация и осмотр',
    ``,
    `💰 Предварительно от: ${formatCurrency(totalSum)}`,
    `📅 Желаемая дата: ${dateFormatted}`,
    `⏰ Интервал: ${interval}`,
    ``,
    `👤 Клиент: ${booking.client_name}`,
    `📞 Телефон: ${booking.client_phone}`,
  ]

  const text = encodeURIComponent(messageLines.join('\n'))
  return `https://wa.me/${phoneDigits}?text=${text}`
}
