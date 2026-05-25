import { getStore } from '@netlify/blobs';
import type { Booking, Availability, ClientNotes, ClienteAgregado } from '../types';
import { getConfig } from './config';

const STORE_NAME = 'mcf-data';
const KEY_AVAILABILITY = 'availability';
const KEY_BOOKINGS = 'bookings';
const KEY_CLIENT_NOTES = 'client-notes';

function store() {
  return getStore({ name: STORE_NAME, consistency: 'strong' });
}

// Normaliza un teléfono a su forma canónica (solo dígitos, sin prefijo +34 si lo lleva).
// Esto se usa como clave del mini-CRM para agrupar al mismo cliente aunque escriba el teléfono
// con o sin espacios o prefijo.
export function normalizePhone(raw: string): string {
  const digits = (raw || '').replace(/\D/g, '');
  // Si empieza por 34 y tiene 11 dígitos, quitar el 34
  if (digits.length === 11 && digits.startsWith('34')) return digits.slice(2);
  return digits;
}

// ── Availability ──────────────────────────────────────────

export async function getAvailability(): Promise<Availability> {
  try {
    const data = await store().get(KEY_AVAILABILITY, { type: 'json' });
    return (data as Availability) || {};
  } catch {
    return {};
  }
}

export async function setAvailability(availability: Availability): Promise<void> {
  await store().set(KEY_AVAILABILITY, JSON.stringify(availability));
}

// Devuelve slots disponibles para una fecha (filtrando los ya reservados y día bloqueado)
export async function getAvailableSlotsForDate(date: string): Promise<string[]> {
  const [availability, bookings, cfg] = await Promise.all([
    getAvailability(),
    getBookings(),
    getConfig(),
  ]);

  if ((cfg.blockedDates || []).includes(date)) return [];

  const allSlots: string[] = availability[date] || [];
  const takenSlots = new Set(
    bookings
      .filter((b) => b.date === date && b.status !== 'cancelled')
      .map((b) => b.time)
  );

  return allSlots.filter((slot) => !takenSlots.has(slot));
}

// Devuelve mapa de fecha → slots libres para un mes (YYYY-MM)
// Respeta días bloqueados configurados en site-config (vacaciones, día libre).
export async function getAvailableSlotsByMonth(
  month: string
): Promise<Record<string, string[]>> {
  const [availability, bookings, cfg] = await Promise.all([
    getAvailability(),
    getBookings(),
    getConfig(),
  ]);

  const result: Record<string, string[]> = {};
  const today = new Date().toISOString().slice(0, 10);
  const blocked = new Set(cfg.blockedDates || []);

  for (const [date, slots] of Object.entries(availability)) {
    if (!date.startsWith(month)) continue;
    if (date < today) continue;       // no mostrar fechas pasadas
    if (blocked.has(date)) continue;  // día bloqueado por Mari Carmen

    const takenSlots = new Set(
      bookings
        .filter((b) => b.date === date && b.status !== 'cancelled')
        .map((b) => b.time)
    );

    const freeSlots = (slots as string[]).filter((s) => !takenSlots.has(s));
    if (freeSlots.length > 0) {
      result[date] = freeSlots;
    }
  }

  return result;
}

// ── Bookings ──────────────────────────────────────────────

export async function getBookings(): Promise<Booking[]> {
  try {
    const data = await store().get(KEY_BOOKINGS, { type: 'json' });
    return (data as Booking[]) || [];
  } catch {
    return [];
  }
}

export async function saveBookings(bookings: Booking[]): Promise<void> {
  await store().set(KEY_BOOKINGS, JSON.stringify(bookings));
}

export async function addBooking(booking: Booking): Promise<void> {
  const bookings = await getBookings();
  bookings.push(booking);
  await saveBookings(bookings);
}

export async function updateBookingStatus(
  id: string,
  status?: Booking['status'],
  notes?: string
): Promise<boolean> {
  const bookings = await getBookings();
  const idx = bookings.findIndex((b) => b.id === id);
  if (idx === -1) return false;

  if (status !== undefined) bookings[idx].status = status;
  if (notes !== undefined) bookings[idx].notes = notes;
  await saveBookings(bookings);
  return true;
}

export async function getBookingsForDate(date: string): Promise<Booking[]> {
  const bookings = await getBookings();
  return bookings
    .filter((b) => b.date === date && b.status !== 'cancelled')
    .sort((a, b) => a.time.localeCompare(b.time));
}

// ── Mini-CRM ──────────────────────────────────────────────────────
//
// Las "fichas de clienta" se construyen agregando las reservas existentes por teléfono
// normalizado, y se enriquecen con notas privadas y etiquetas que se guardan aparte
// para que sobrevivan a cambios en las reservas.

export async function getAllClientNotes(): Promise<Record<string, ClientNotes>> {
  try {
    const data = await store().get(KEY_CLIENT_NOTES, { type: 'json' });
    return (data as Record<string, ClientNotes>) || {};
  } catch {
    return {};
  }
}

export async function getClientNotes(phone: string): Promise<ClientNotes | null> {
  const all = await getAllClientNotes();
  return all[normalizePhone(phone)] || null;
}

export async function upsertClientNotes(notes: ClientNotes): Promise<void> {
  const all = await getAllClientNotes();
  const key = normalizePhone(notes.phone);
  all[key] = {
    ...notes,
    phone: key,
    lastSeen: new Date().toISOString(),
    firstSeen: all[key]?.firstSeen || notes.firstSeen || new Date().toISOString(),
  };
  await store().set(KEY_CLIENT_NOTES, JSON.stringify(all));
}

// Agrupa todas las reservas por teléfono y devuelve fichas completas con historial y notas.
export async function getClientes(): Promise<ClienteAgregado[]> {
  const [bookings, allNotes] = await Promise.all([getBookings(), getAllClientNotes()]);

  const byPhone = new Map<string, Booking[]>();
  for (const b of bookings) {
    const key = normalizePhone(b.clientPhone);
    if (!key) continue;
    const arr = byPhone.get(key) || [];
    arr.push(b);
    byPhone.set(key, arr);
  }

  const clientes: ClienteAgregado[] = [];
  for (const [phone, bks] of byPhone.entries()) {
    bks.sort((a, b) => b.date.localeCompare(a.date) || b.time.localeCompare(a.time));
    const last = bks[0];
    const first = bks[bks.length - 1];
    const confirmed = bks.filter((b) => b.status === 'confirmed').length;
    const cancelled = bks.filter((b) => b.status === 'cancelled').length;

    const servicesSet = new Set(bks.map((b) => b.service));
    const notes: ClientNotes = allNotes[phone] || {
      phone,
      displayName: last.clientName,
      tags: [],
      privateNotes: '',
      firstSeen: first.createdAt,
      lastSeen: last.createdAt,
    };

    clientes.push({
      phone,
      displayName: notes.displayName || last.clientName,
      totalBookings: bks.length,
      confirmedBookings: confirmed,
      cancelledBookings: cancelled,
      lastBooking: last,
      firstBooking: first,
      servicesUsed: [...servicesSet],
      notes,
    });
  }

  // Más recientes primero
  clientes.sort((a, b) => (b.lastBooking?.date || '').localeCompare(a.lastBooking?.date || ''));
  return clientes;
}

// Devuelve el histórico completo de un cliente concreto.
export async function getClienteByPhone(phone: string) {
  const key = normalizePhone(phone);
  const bookings = await getBookings();
  const history = bookings
    .filter((b) => normalizePhone(b.clientPhone) === key)
    .sort((a, b) => b.date.localeCompare(a.date) || b.time.localeCompare(a.time));

  if (history.length === 0) return null;
  const notes = await getClientNotes(key);
  return { phone: key, history, notes };
}
