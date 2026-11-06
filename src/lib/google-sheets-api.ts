import { clientConfig } from '../config/client-config'
import type { AvailableSlot, Booking, Service, CompanyPublicData, Company, GalleryPhoto, WeeklyScheduleDay } from '../types/database'

export interface SheetsStudioConfig {
  studioName: string
  whatsapp: string
  ownerEmail?: string
  openTime: string
  closeTime: string
  slotStepMin: number
  boxesCount: number
  maxDaysAhead: number
  services: {
    id: string
    name: string
    price: number
    durationMin: number
    description: string
    active: boolean
  }[]
}

export interface CreateBookingParams {
  name: string
  phone: string
  carMake: string
  carModel: string
  date: string
  time: string
  serviceIds: string[]
  comment?: string
  website?: string
}

const REQUEST_TIMEOUT_MS = 15000 // 15 секунд таймаут

// Кэш настроек студии в памяти сессии (на 3 секунды, чтобы не дублировать одновременные вызовы, но мгновенно видеть правки)
let memoryConfigCache: SheetsStudioConfig | null = null
let memoryConfigCacheTime = 0

/**
 * Вспомогательная функция fetch с таймаутом
 */
async function fetchWithTimeout(url: string, options: RequestInit = {}): Promise<Response> {
  const controller = new AbortController()
  const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS)

  try {
    const res = await fetch(url, {
      ...options,
      signal: controller.signal,
    })
    return res
  } catch (err: unknown) {
    if (err instanceof Error && err.name === 'AbortError') {
      throw new Error('Превышено время ожидания ответа от Google Таблицы (15 сек). Пожалуйста, повторите попытку.')
    }
    throw err
  } finally {
    clearTimeout(timeoutId)
  }
}

/**
 * Получение настроек и каталога услуг из Google Таблицы (action=config)
 * Включает 1 автоматический повтор при сбое сети.
 */
export async function fetchSheetsConfig(forceRefresh = false): Promise<SheetsStudioConfig> {
  if (!clientConfig.scriptUrl) {
    throw new Error('Ссылка на Google Таблицу (VITE_SCRIPT_URL) не указана в настройках')
  }

  const now = Date.now()
  if (memoryConfigCache && !forceRefresh && (now - memoryConfigCacheTime < 3000)) {
    return memoryConfigCache
  }

  const url = `${clientConfig.scriptUrl}?action=config&t=${now}`

  let attempt = 0
  let lastError: unknown

  while (attempt < 2) {
    attempt++
    try {
      const res = await fetchWithTimeout(url, { method: 'GET', redirect: 'follow' })
      if (!res.ok) {
        throw new Error(`Ошибка сервера Google (${res.status})`)
      }
      const data = await res.json()
      if (!data || !data.ok) {
        throw new Error(data?.message || 'Не удалось загрузить данные из Google Таблицы')
      }

      memoryConfigCache = data.data as SheetsStudioConfig
      memoryConfigCacheTime = Date.now()
      return memoryConfigCache
    } catch (err: unknown) {
      lastError = err
      if (attempt < 2) {
        // Короткая пауза перед повтором
        await new Promise((resolve) => setTimeout(resolve, 1000))
      }
    }
  }

  throw lastError instanceof Error
    ? lastError
    : new Error('Не удалось подключиться к Google Таблице. Проверьте интернет-соединение.')
}

/**
 * Очистить локальный кэш настроек (например, при ручном нажатии «Повторить»)
 */
export function invalidateSheetsConfigCache(): void {
  memoryConfigCache = null
  memoryConfigCacheTime = 0
}

/**
 * Получение свободных слотов на выбранную дату (action=slots)
 * Возвращает массив слотов в формате AvailableSlot, готовый для BookingFormBlock
 */
export async function fetchSheetsSlots(
  dateStr: string,
  serviceIds: string[]
): Promise<{ slots: AvailableSlot[]; totalDurationMin: number; totalPrice: number; message?: string }> {
  if (!clientConfig.scriptUrl) {
    throw new Error('Ссылка на Google Таблицу не настроена')
  }

  if (!serviceIds.length || !dateStr) {
    return { slots: [], totalDurationMin: 0, totalPrice: 0 }
  }

  const servicesParam = encodeURIComponent(serviceIds.join(','))
  const url = `${clientConfig.scriptUrl}?action=slots&date=${encodeURIComponent(dateStr)}&services=${servicesParam}&t=${Date.now()}`

  let attempt = 0
  let lastError: unknown

  while (attempt < 2) {
    attempt++
    try {
      const res = await fetchWithTimeout(url, { method: 'GET', redirect: 'follow' })
      if (!res.ok) {
        throw new Error(`Ошибка сервера Google (${res.status})`)
      }
      const data = await res.json()
      if (!data || !data.ok) {
        throw new Error(data?.message || 'Не удалось рассчитать слоты')
      }

      const rawSlots: string[] = Array.isArray(data.slots) ? data.slots : []
      const totalDurationMin = Number(data.totalDurationMin) || 60
      const totalPrice = Number(data.totalPrice) || 0

      // Преобразуем строковые часы ("10:00") в формат AvailableSlot
      const slots: AvailableSlot[] = rawSlots.map((time) => {
        const [h = 0, m = 0] = time.split(':').map(Number)
        const startDate = new Date(`${dateStr}T${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:00`)
        const endDate = new Date(startDate.getTime() + totalDurationMin * 60000)

        return {
          starts_at: startDate.toISOString(),
          ends_at: endDate.toISOString(),
          formatted_time: time,
        }
      })

      return { slots, totalDurationMin, totalPrice, message: data.message || undefined }
    } catch (err: unknown) {
      lastError = err
      if (attempt < 2) {
        await new Promise((resolve) => setTimeout(resolve, 1000))
      }
    }
  }

  throw lastError instanceof Error
    ? lastError
    : new Error('Не удалось получить свободные слоты')
}

/**
 * Создание бронирования в Google Таблице (action=createBooking)
 * ВАЖНО: POST автоматически НЕ повторяется во избежание дублирования заявок!
 */
export async function createSheetsBooking(params: CreateBookingParams): Promise<Booking> {
  if (!clientConfig.scriptUrl) {
    throw new Error('Ссылка на Google Таблицу не настроена')
  }

  const payload = {
    action: 'createBooking',
    name: params.name,
    phone: params.phone,
    carMake: params.carMake,
    carModel: params.carModel,
    date: params.date,
    time: params.time,
    serviceIds: params.serviceIds,
    comment: params.comment || '',
    website: params.website || '', // Honeypot-поле
  }

  try {
    const res = await fetchWithTimeout(clientConfig.scriptUrl, {
      method: 'POST',
      redirect: 'follow',
      headers: {
        'Content-Type': 'text/plain;charset=utf-8',
      },
      body: JSON.stringify(payload),
    })

    if (!res.ok) {
      throw new Error(`Ошибка сервера Google (${res.status})`)
    }

    const data = await res.json()

    if (!data.ok) {
      const code = data.error || 'UNKNOWN'
      if (code === 'SLOT_TAKEN') {
        throw new Error(data.message || 'SLOT_TAKEN: Это время только что заняли, выберите другое')
      }
      if (code === 'TOO_MANY_REQUESTS') {
        throw new Error('Слишком много заявок с этого номера. Пожалуйста, подождите или напишите в WhatsApp.')
      }
      if (code === 'SERVER_BUSY') {
        throw new Error('Сервер сейчас обрабатывает другую запись. Пожалуйста, попробуйте снова через 2-3 секунды.')
      }
      if (code === 'OUT_OF_HOURS') {
        throw new Error('Выбранное время выходит за рамки рабочего графика студии.')
      }
      throw new Error(data.message || 'Не удалось сохранить запись. Пожалуйста, повторите попытку.')
    }

    const bookingData = data.data
    const startDate = new Date(`${bookingData.date}T${bookingData.time}:00`)
    const endDate = bookingData.endTime
      ? new Date(`${bookingData.date}T${bookingData.endTime}:00`)
      : new Date(startDate.getTime() + (bookingData.totalDurationMin || 60) * 60000)

    // Формируем снимок услуг
    const servicesSnapshot = Array.isArray(bookingData.services)
      ? bookingData.services.map((name: string, idx: number) => ({
          id: `srv-${idx + 1}`,
          name,
          price_from: bookingData.totalPrice || 0,
          duration_minutes: bookingData.totalDurationMin || 60,
        }))
      : []

    const booking: Booking = {
      id: bookingData.bookingId,
      company_id: 'sheets-studio',
      public_code: bookingData.bookingId,
      client_name: bookingData.clientName || params.name,
      client_phone: bookingData.clientPhone || params.phone,
      car_make: params.carMake,
      car_model: params.carModel,
      services_snapshot: servicesSnapshot,
      total_price_from: Number(bookingData.totalPrice) || 0,
      total_duration_minutes: Number(bookingData.totalDurationMin) || 60,
      starts_at: startDate.toISOString(),
      ends_at: endDate.toISOString(),
      status: 'pending',
      expires_at: new Date(Date.now() + 30 * 60000).toISOString(),
      created_at: new Date().toISOString(),
    }

    return booking
  } catch (err: unknown) {
    if (err instanceof Error) {
      throw err
    }
    throw new Error('Не удалось оформить запись. Проверьте интернет и попробуйте снова.')
  }
}

/**
 * Преобразование конфигурации Google Таблицы в формат CompanyPublicData,
 * который ожидает существующий React-интерфейс
 */
export function adaptSheetsConfigToPublicData(
  cfg: SheetsStudioConfig,
  slug = 'detail-lab'
): CompanyPublicData {
  const company: Company & { max_days_ahead?: number; email?: string } = {
    id: 'sheets-studio',
    slug,
    name: cfg.studioName || 'Detail Lab',
    description: 'Профессиональный детейлинг автомобилей в Алматы',
    logo_url: null,
    address: 'ул. Абая, 150/23, Алматы',
    whatsapp_number: cfg.whatsapp || '77754757243',
    timezone: 'Asia/Almaty',
    active: true,
    created_at: new Date().toISOString(),
    duration_calculation_mode: 'sum',
    design_settings: {
      theme_preset: 'dark_studio',
      primary_color: '#F4F4F2',
      accent_color: '#FFFFFF',
    },
    max_days_ahead: cfg.maxDaysAhead || 60,
    email: cfg.ownerEmail || undefined,
  } as any

  const services: Service[] = (cfg.services || []).map((s, idx) => ({
    id: s.id,
    company_id: 'sheets-studio',
    name: s.name,
    description: s.description || null,
    price_from: s.price,
    duration_minutes: s.durationMin,
    image_url: null,
    active: s.active,
    sort_order: idx + 1,
  }))

  // Формируем 7 дней недели по рабочим часам из настроек
  const weekly_schedule: WeeklyScheduleDay[] = [0, 1, 2, 3, 4, 5, 6].map((weekday) => ({
    id: `sched-${weekday}`,
    company_id: 'sheets-studio',
    weekday,
    is_working: true,
    opening_time: cfg.openTime || '09:00',
    closing_time: cfg.closeTime || '20:00',
  }))

  const gallery_photos: GalleryPhoto[] = [
    {
      id: 'photo-1',
      company_id: 'sheets-studio',
      image_url: 'https://images.unsplash.com/photo-1601362840469-51e4d8d58785?auto=format&fit=crop&w=1200&q=80',
      sort_order: 1,
    },
    {
      id: 'photo-2',
      company_id: 'sheets-studio',
      image_url: 'https://images.unsplash.com/photo-1617814076367-b759c7d7e738?auto=format&fit=crop&w=1200&q=80',
      sort_order: 2,
    },
    {
      id: 'photo-3',
      company_id: 'sheets-studio',
      image_url: 'https://images.unsplash.com/photo-1520340356584-f9917d1eea6f?auto=format&fit=crop&w=1200&q=80',
      sort_order: 3,
    },
  ]

  return {
    company,
    services,
    gallery_photos,
    weekly_schedule,
    schedule_breaks: [],
  }
}
