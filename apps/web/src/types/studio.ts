export interface PricingMultipliers {
  body?: {
    sedan?: number;
    compact_suv?: number;
    large_suv?: number;
    xxl_minivan?: number;
  };
  segment?: {
    standard?: number;
    premium?: number;
  };
}

export interface DesignSettings {
  primary_color: string;
  accent_color: string;
  hero_image?: string | null;
  logo_style?: 'plain' | 'plate' | 'invert';
}

export interface CompanyFact {
  label?: string;
  value?: string;
}

export interface Company {
  id: string;
  slug: string;
  name: string;
  description: string;
  address: string;
  whatsapp_number: string;
  gis_url?: string | null;
  map_url?: string | null;
  logo_url?: string | null;
  logo_style?: 'plain' | 'plate' | 'invert';
  boxes_count: number;
  slot_step_minutes: number;
  max_days_ahead: number;
  facts: Array<CompanyFact | string>;
  pricing_multipliers?: PricingMultipliers;
  design_settings: DesignSettings;
  active: boolean;
}

export interface Service {
  id: string;
  company_id: string;
  name: string;
  description: string;
  price_from: number;
  duration_minutes: number;
  is_fixed: boolean;
  sort_order: number;
  active: boolean;
}

export interface GalleryPhoto {
  id: string;
  company_id: string;
  image_url: string;
  caption?: string;
  sort_order: number;
}

export interface WeeklyScheduleDay {
  id?: string;
  company_id?: string;
  weekday: number;
  is_working: boolean;
  opening_time: string;
  closing_time: string;
}

export interface AvailableSlot {
  starts_at: string;
  ends_at: string;
  formatted_time: string;
  free_boxes: number;
}

export interface BookingServiceSnapshot {
  id?: string;
  name: string;
  price_from: number;
  duration_minutes: number;
}

export interface Booking {
  id: string;
  company_id: string;
  public_code: string;
  client_name: string;
  client_phone: string;
  car_make: string;
  car_model: string;
  body_class: 'sedan' | 'compact_suv' | 'large_suv' | 'xxl_minivan';
  segment_class: 'standard' | 'premium';
  services_snapshot: BookingServiceSnapshot[];
  total_price_from: number;
  total_duration_minutes: number;
  starts_at: string;
  ends_at: string;
  status: 'pending' | 'confirmed' | 'completed' | 'cancelled';
  source: 'online' | 'manual';
  comment: string;
  created_at: string;
}

export interface BlockedInterval {
  id: string;
  company_id: string;
  starts_at: string;
  ends_at: string;
  reason: string;
  created_at: string;
}

export interface PublicStudioPayload {
  canonicalSlug: string;
  company: Company;
  services: Service[];
  gallery_photos: GalleryPhoto[];
  weekly_schedule: WeeklyScheduleDay[];
}

export interface AdminDashboardPayload {
  company: Company;
  bookings: Booking[];
  services: Service[];
  gallery_photos: GalleryPhoto[];
  weekly_schedule: WeeklyScheduleDay[];
  blocked_intervals: BlockedInterval[];
}
