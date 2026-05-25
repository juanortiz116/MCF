import { getStore } from '@netlify/blobs';
import type {
  SiteConfig,
  ServicePricing,
  MessageTemplate,
  SiteContact,
} from '../types';

const STORE_NAME = 'mcf-data';
const KEY_CONFIG = 'site-config';

// ─────────────────────────────────────────────────────────────────
// CONTACTO — variables de entorno
//
// Estos datos cambian raramente. Se configuran en Netlify dashboard
// (Site → Environment variables) y se leen en build/SSR.
//
//   PUBLIC_PHONE              = "+34600000000"
//   PUBLIC_PHONE_DISPLAY      = "+34 600 000 000"
//   PUBLIC_WHATSAPP_TEXT      = "Hola Mari Carmen, me gustaría reservar"
//   PUBLIC_EMAIL              = "hola@maricarmenfigueras.es"
//   PUBLIC_INSTAGRAM          = "maricarmenfigueras"
//   PUBLIC_GEO_LAT            = "37.8882"
//   PUBLIC_GEO_LON            = "-4.7794"
//   PUBLIC_ADDRESS_LOCALITY   = "Córdoba"
//   PUBLIC_ADDRESS_REGION     = "Andalucía"
//   PUBLIC_ADDRESS_COUNTRY    = "ES"
//   PUBLIC_POSTAL_CODE        = "14001"
//
// Si la variable no existe, se usa el fallback (placeholder).
// ─────────────────────────────────────────────────────────────────

function env(key: string, fallback: string): string {
  return (import.meta.env[key] as string | undefined) || fallback;
}

export function getContact(): SiteContact {
  const lat = parseFloat(env('PUBLIC_GEO_LAT', '37.8882'));
  const lon = parseFloat(env('PUBLIC_GEO_LON', '-4.7794'));

  return {
    phone: env('PUBLIC_PHONE', '+34600000000'),
    phoneDisplay: env('PUBLIC_PHONE_DISPLAY', '+34 600 000 000'),
    whatsappPrefilled: env(
      'PUBLIC_WHATSAPP_TEXT',
      'Hola Mari Carmen, me gustaría reservar una sesión'
    ),
    email: env('PUBLIC_EMAIL', 'hola@maricarmenfigueras.es'),
    instagram: env('PUBLIC_INSTAGRAM', 'maricarmenfigueras'),
    address: {
      streetAddress: env('PUBLIC_STREET_ADDRESS', ''),
      addressLocality: env('PUBLIC_ADDRESS_LOCALITY', 'Córdoba'),
      addressRegion: env('PUBLIC_ADDRESS_REGION', 'Andalucía'),
      postalCode: env('PUBLIC_POSTAL_CODE', '14001'),
      addressCountry: env('PUBLIC_ADDRESS_COUNTRY', 'ES'),
    },
    geo: { latitude: lat, longitude: lon },
  };
}

// ─────────────────────────────────────────────────────────────────
// CONFIG EDITABLE — Netlify Blobs
// (precios, plantillas, días bloqueados)
// ─────────────────────────────────────────────────────────────────

const DEFAULT_PRICING = {
  maderoterapia: { single: 45, firstSession: 35, bono4: 160, bono8: 300 } satisfies ServicePricing,
  relajante:     { single: 40, firstSession: 35, bono4: 140, bono8: 260 } satisfies ServicePricing,
  deportivo:     { single: 45, firstSession: 35, bono4: 160, bono8: 300 } satisfies ServicePricing,
};

const DEFAULT_TEMPLATES: MessageTemplate[] = [
  {
    id: 'confirmacion',
    name: 'Confirmar cita',
    body: 'Hola {{nombre}}, soy Mari Carmen. Te confirmo tu cita de {{servicio}} el {{fecha}} a las {{hora}} en {{direccion}}. Cualquier cosa, escríbeme. ¡Hasta pronto!',
  },
  {
    id: 'recordatorio',
    name: 'Recordatorio 24h antes',
    body: 'Hola {{nombre}}, te recuerdo tu cita mañana {{fecha}} a las {{hora}} ({{servicio}}). Si necesitas reprogramar, avísame con tiempo. Un abrazo.',
  },
  {
    id: 'seguimiento',
    name: 'Seguimiento post-sesión',
    body: 'Hola {{nombre}}, espero que la sesión te haya sentado bien. Si tienes cualquier sensación los próximos días, escríbeme. Te dejo aquí un par de consejos: hidrátate y descansa la zona. Un abrazo.',
  },
  {
    id: 'agradecimiento',
    name: 'Agradecimiento + repetir',
    body: 'Hola {{nombre}}, gracias por confiar en mí. Si quieres mantener los resultados, una siguiente sesión en 2-3 semanas es lo ideal. Te paso disponibilidad cuando quieras.',
  },
];

export const DEFAULT_CONFIG: SiteConfig = {
  contact: getContact(),
  pricing: DEFAULT_PRICING,
  templates: DEFAULT_TEMPLATES,
  blockedDates: [],
  blockedNote: {},
  bonosNoCaducan: true,
};

function store() {
  return getStore({ name: STORE_NAME, consistency: 'strong' });
}

let _cached: SiteConfig | null = null;
let _cachedAt = 0;
const CACHE_TTL_MS = 30_000;

export async function getConfig(): Promise<SiteConfig> {
  const now = Date.now();
  if (_cached && now - _cachedAt < CACHE_TTL_MS) return _cached;

  try {
    const data = await store().get(KEY_CONFIG, { type: 'json' });
    const cfg = (data as Partial<SiteConfig>) || {};
    _cached = mergeWithDefaults(cfg);
    _cachedAt = now;
    return _cached;
  } catch {
    return mergeWithDefaults({});
  }
}

export async function setConfig(cfg: Partial<SiteConfig>): Promise<SiteConfig> {
  const current = await getConfig();
  const next: SiteConfig = mergeWithDefaults({
    ...current,
    ...cfg,
    pricing: { ...current.pricing, ...(cfg.pricing || {}) },
    templates: cfg.templates ?? current.templates,
    blockedDates: cfg.blockedDates ?? current.blockedDates,
    blockedNote: cfg.blockedNote ?? current.blockedNote,
    updatedAt: new Date().toISOString(),
  });
  await store().set(KEY_CONFIG, JSON.stringify(next));
  _cached = next;
  _cachedAt = Date.now();
  return next;
}

export function invalidateConfigCache() {
  _cached = null;
  _cachedAt = 0;
}

function mergeWithDefaults(partial: Partial<SiteConfig>): SiteConfig {
  return {
    contact: getContact(), // siempre desde env, no se persiste en blob
    pricing: { ...DEFAULT_PRICING, ...(partial.pricing || {}) },
    templates: partial.templates ?? DEFAULT_TEMPLATES,
    blockedDates: partial.blockedDates ?? [],
    blockedNote: partial.blockedNote ?? {},
    bonosNoCaducan: partial.bonosNoCaducan ?? true,
    updatedAt: partial.updatedAt,
  };
}

// ─────────────────────────────────────────────────────────────────
// Helpers para enlaces, formato, plantillas
// ─────────────────────────────────────────────────────────────────

export function buildWhatsappLink(contact: SiteContact, customText?: string): string {
  const phone = contact.phone.replace(/\D/g, '');
  const text = encodeURIComponent(customText || contact.whatsappPrefilled);
  return `https://wa.me/${phone}?text=${text}`;
}

export function buildWhatsappLinkRaw(rawPhone: string, customText: string): string {
  const phone = rawPhone.replace(/\D/g, '');
  return `https://wa.me/${phone}?text=${encodeURIComponent(customText)}`;
}

export function buildTelLink(contact: SiteContact): string {
  return `tel:${contact.phone.replace(/\s/g, '')}`;
}

export function buildInstagramLink(contact: SiteContact): string {
  return `https://instagram.com/${contact.instagram}`;
}

// Sustituye {{nombre}} {{fecha}} {{hora}} {{servicio}} {{direccion}} en una plantilla.
export function renderTemplate(
  body: string,
  vars: { nombre?: string; fecha?: string; hora?: string; servicio?: string; direccion?: string }
): string {
  return body
    .replaceAll('{{nombre}}', vars.nombre || '')
    .replaceAll('{{fecha}}', vars.fecha || '')
    .replaceAll('{{hora}}', vars.hora || '')
    .replaceAll('{{servicio}}', vars.servicio || '')
    .replaceAll('{{direccion}}', vars.direccion || '');
}

export function firstName(fullName: string): string {
  const first = (fullName || '').trim().split(/\s+/)[0] || '';
  return first.charAt(0).toUpperCase() + first.slice(1).toLowerCase();
}

// Schema JSON-LD LocalBusiness completo, leyendo de env + blob.
// Para usar en Layout / páginas como override del default.
export async function buildLocalBusinessSchema(siteUrl: string) {
  const contact = getContact();
  return {
    '@context': 'https://schema.org',
    '@type': 'HealthAndBeautyBusiness',
    '@id': `${siteUrl}/#business`,
    name: 'Mari Carmen Figueras — Masajes a Domicilio',
    description:
      'Terapeuta corporal a domicilio en Córdoba. Maderoterapia, masaje relajante y masaje deportivo. Desplazamiento incluido.',
    url: siteUrl,
    telephone: contact.phone,
    email: contact.email,
    image: `${siteUrl}/og-image.jpg`,
    address: {
      '@type': 'PostalAddress',
      streetAddress: contact.address.streetAddress || undefined,
      addressLocality: contact.address.addressLocality,
      addressRegion: contact.address.addressRegion,
      postalCode: contact.address.postalCode || undefined,
      addressCountry: contact.address.addressCountry,
    },
    geo: contact.geo
      ? {
          '@type': 'GeoCoordinates',
          latitude: contact.geo.latitude,
          longitude: contact.geo.longitude,
        }
      : undefined,
    areaServed: { '@type': 'City', name: 'Córdoba' },
    serviceArea: { '@type': 'GeoCircle', geoMidpoint: contact.geo ? { '@type': 'GeoCoordinates', latitude: contact.geo.latitude, longitude: contact.geo.longitude } : undefined, geoRadius: 15000 },
    openingHoursSpecification: [
      {
        '@type': 'OpeningHoursSpecification',
        dayOfWeek: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'],
        opens: '09:00',
        closes: '20:00',
      },
      {
        '@type': 'OpeningHoursSpecification',
        dayOfWeek: ['Saturday'],
        opens: '10:00',
        closes: '14:00',
      },
    ],
    priceRange: '€€',
    sameAs: [
      `https://instagram.com/${contact.instagram}`,
    ],
    serviceType: ['Maderoterapia', 'Masaje Relajante', 'Masaje Deportivo'],
  };
}
