/**
 * ============================================================================
 * Единая прослойка данных (Data Provider)
 * ============================================================================
 * Переключает источник данных в зависимости от режима:
 * - sheets: автономная работа с Google Таблицей клиента (без Supabase)
 * - demo  : работа через существующий detailing-engine (локальные демо-данные или Supabase)
 */

import { isSheetsMode } from '../config/client-config'
import type { CompanyPublicData, AvailableSlot, Booking, Company } from '../types/database'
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
export async function getStudioData(slug = 'detail-lab'): Promise<CompanyPublicData | null> {
  if (isSheetsMode()) {
    try {
      const config = await fetchSheetsConfig()
      return adaptSheetsConfigToPublicData(config, slug)
    } catch (err: unknown) {
      console.error('Ошибка загрузки данных из Google Таблицы:', err)
      throw err
    }
  }

  // Режим demo
  return getCompanyBySlugEngine(slug)
}

/**
 * Принудительный сброс кэша настроек
 */
export function invalidateStudioCache(): void {
  if (isSheetsMode()) {
    invalidateSheetsConfigCache()
  }
}

/**
 * Получение доступных слотов времени на выбранную дату
 */
export async function getAvailableSlots(
  companyId: string,
  serviceIds: string[],
  dateStr: string
): Promise<AvailableSlot[]> {
  if (isSheetsMode()) {
    const res = await fetchSheetsSlots(dateStr, serviceIds)
    const slots = res.slots as AvailableSlot[] & { message?: string }
    if (res.message) {
      slots.message = res.message
    }
    return slots
  }

  // Режим demo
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
  if (isSheetsMode()) {
    // Извлекаем YYYY-MM-DD и HH:mm из ISO startsAt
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

  // Режим demo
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

/**
 * Построение ссылки на диалог в WhatsApp с готовым текстом заявки
 */
export function buildWhatsAppLink(company: Company, booking: Booking): string {
  const cleanNumber = normalizeWhatsAppNumber(company.whatsapp_number)

  const dateObj = new Date(booking.starts_at)
  const day = String(dateObj.getDate()).padStart(2, '0')
  const month = String(dateObj.getMonth() + 1).padStart(2, '0')
  const year = dateObj.getFullYear()
  const hours = String(dateObj.getHours()).padStart(2, '0')
  const mins = String(dateObj.getMinutes()).padStart(2, '0')

  const dateStr = `${day}.${month}.${year}`
  const timeStr = `${hours}:${mins}`

  const servicesList = booking.services_snapshot
    .map((s, idx) => `${idx + 1}. ${s.name} — от ${formatCurrency(s.price_from)}`)
    .join('\n')

  const message = `Здравствуйте! Заявка №${booking.public_code}

Студия: ${company.name}
Клиент: ${booking.client_name}
Телефон: +${normalizeWhatsAppNumber(booking.client_phone)}
Автомобиль: ${booking.car_make} ${booking.car_model}

Выбранные услуги:
${servicesList}

Дата и время: ${dateStr}, ${timeStr}
Предварительная стоимость: ${formatCurrency(booking.total_price_from)}

Пожалуйста, подтвердите мою запись!`

  return `https://wa.me/${cleanNumber}?text=${encodeURIComponent(message)}`
}
