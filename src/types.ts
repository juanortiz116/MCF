export type ServiceType = 'maderoterapia' | 'relajante' | 'deportivo';
export type BookingStatus = 'pending' | 'confirmed' | 'cancelled';

export interface Booking {
  id: string;
  createdAt: string;
  clientName: string;
  clientPhone: string;
  clientEmail?: string;  // opcional, sólo si lo proporciona en el wizard
  service: ServiceType;
  date: string;       // YYYY-MM-DD
  time: string;       // HH:MM
  address: string;
  neighborhood: string;
  zone: number;       // 1 | 2 | 3
  status: BookingStatus;
  notes: string;
  duration: number;   // minutos
}

export interface Availability {
  [date: string]: string[]; // YYYY-MM-DD → ['HH:MM', ...]
}

export interface ScheduleEntry {
  type: 'departure' | 'appointment' | 'travel' | 'done';
  time: string;
  endTime?: string;
  booking?: Booking;
  from?: string;
  to?: string;
  travelMinutes?: number;
  warning?: string;
}

export const SERVICE_LABELS: Record<ServiceType, string> = {
  maderoterapia: 'Maderoterapia',
  relajante: 'Masaje Relajante',
  deportivo: 'Masaje Deportivo',
};

export const SERVICE_DURATIONS: Record<ServiceType, number> = {
  maderoterapia: 60,
  relajante: 60,
  deportivo: 60,
};

// ── Configuración editable desde admin ───────────────────────────

export interface ServicePricing {
  single: number;        // precio sesión suelta (€)
  firstSession: number;  // precio primera sesión (€)
  bono4: number;         // precio total bono 4 (€)
  bono8: number;         // precio total bono 8 (€)
}

export interface SitePricing {
  maderoterapia: ServicePricing;
  relajante: ServicePricing;
  deportivo: ServicePricing;
}

export interface SiteContact {
  phone: string;         // formato internacional sin espacios, p.ej. "+34666123456"
  phoneDisplay: string;  // formato bonito, "+34 666 123 456"
  whatsappPrefilled: string; // texto del enlace WhatsApp
  email: string;
  instagram: string;     // handle sin @
  address: {
    streetAddress?: string;
    addressLocality: string;
    addressRegion: string;
    postalCode?: string;
    addressCountry: string;
  };
  geo?: {
    latitude: number;
    longitude: number;
  };
}

export interface MessageTemplate {
  id: string;
  name: string;
  body: string;          // soporta {{nombre}}, {{fecha}}, {{hora}}, {{servicio}}, {{direccion}}
}

export interface SiteConfig {
  contact: SiteContact;
  pricing: SitePricing;
  templates: MessageTemplate[];
  blockedDates: string[];  // YYYY-MM-DD o YYYY-MM-DD/YYYY-MM-DD (rango)
  blockedNote?: Record<string, string>; // fecha → motivo (vacaciones, etc.)
  bonosNoCaducan: boolean;
  updatedAt?: string;
}

export interface ClientNotes {
  phone: string;          // clave primaria (normalizada)
  displayName: string;
  tags: string[];
  privateNotes: string;
  firstSeen: string;      // ISO
  lastSeen: string;       // ISO
}

export interface ClienteAgregado {
  phone: string;
  displayName: string;
  totalBookings: number;
  confirmedBookings: number;
  cancelledBookings: number;
  lastBooking?: Booking;
  firstBooking?: Booking;
  servicesUsed: ServiceType[];
  notes: ClientNotes;
}
