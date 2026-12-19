import type { Booking, Company } from '@/types/studio';

export function formatDurationHuman(minutes: number): string {
  const mins = Math.max(15, Math.round(minutes || 60));
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  if (h === 0) return `${m} мин`;
  if (m === 0) {
    if (h === 1) return '1 час';
    if (h >= 2 && h <= 4) return `${h} часа`;
    return `${h} часов`;
  }
  return `${h} ч ${m} мин`;
}

export function buildWhatsAppLink(
  company: Company,
  booking: Booking,
  extra?: {
    bodyTypeName?: string;
    intervalName?: string;
    customTotal?: number;
    carClassification?: string;
  },
): string {
  const cleanPhone = (company.whatsapp_number || '').replace(/\D/g, '');
  const d = new Date(booking.starts_at);
  const dateStr = d.toLocaleDateString('ru-RU', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
  const timeStr = d.toLocaleTimeString('ru-RU', {
    hour: '2-digit',
    minute: '2-digit',
  });

  const servicesLines = (booking.services_snapshot || [])
    .map(
      (s, i) =>
        `  ${i + 1}. ${s.name} — от ${Number(s.price_from).toLocaleString('ru-RU')} ₸`,
    )
    .join('\n');

  const total = extra?.customTotal ?? booking.total_price_from;
  const carLine =
    extra?.carClassification ||
    `${booking.car_make} ${booking.car_model}`.trim() ||
    'Автомобиль';

  const lines = [
    `Здравствуйте! Онлайн-запись в *${company.name}*`,
    `Заявка: *№ ${booking.public_code}*`,
    ``,
    `Авто: *${carLine}*`,
    extra?.bodyTypeName ? `Класс: ${extra.bodyTypeName}` : null,
    ``,
    `*Выбранные услуги:*`,
    servicesLines,
    ``,
    `*Итого предварительно:* от ${Number(total).toLocaleString('ru-RU')} ₸`,
    `*Дата:* ${dateStr}`,
    `*Время:* ${extra?.intervalName || timeStr}`,
    `*Клиент:* ${booking.client_name} (${booking.client_phone})`,
  ]
    .filter((l) => l !== null)
    .join('\n');

  return `https://wa.me/${cleanPhone}?text=${encodeURIComponent(lines)}`;
}

function readCsrfCookie(): string | null {
  if (typeof document === 'undefined') return null;
  const match = document.cookie.match(
    /(?:^|;\s*)detailing_csrf_token=([^;]+)/,
  );
  return match?.[1] ? decodeURIComponent(match[1]) : null;
}

export async function apiFetch<T>(
  path: string,
  init?: RequestInit,
): Promise<T> {
  const csrfToken = readCsrfCookie();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'X-Requested-With': 'DetailingPWA',
    ...((init?.headers as Record<string, string>) || {}),
  };

  if (csrfToken) {
    headers['X-CSRF-Token'] = csrfToken;
  }

  const res = await fetch(path, {
    ...init,
    credentials: 'include',
    headers,
  });

  const text = await res.text();
  let json: any = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = null;
  }

  if (!res.ok) {
    const msg = Array.isArray(json?.message)
      ? json.message.join('. ')
      : json?.message || `Ошибка запроса (${res.status})`;
    throw new Error(msg);
  }

  return json as T;
}
