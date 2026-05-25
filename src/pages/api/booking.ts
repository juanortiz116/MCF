import type { APIRoute } from 'astro';
import { addBooking, getAvailableSlotsForDate } from '../../lib/blobs';
import { sendNewBookingEmail, sendClientConfirmationEmail } from '../../lib/email';
import { getZone } from '../../lib/zones';
import { SERVICE_DURATIONS } from '../../types';
import type { Booking, ServiceType } from '../../types';

export const prerender = false;

// Validación básica de teléfono español: 9 dígitos empezando por 6/7 (móvil) o 9 (fijo).
function isValidPhone(raw: string): boolean {
  const digits = (raw || '').replace(/\D/g, '');
  // Acepta con o sin prefijo +34
  const local = digits.length === 11 && digits.startsWith('34') ? digits.slice(2) : digits;
  return /^[679]\d{8}$/.test(local);
}

function isValidEmail(raw: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(raw || '');
}

export const POST: APIRoute = async ({ request }) => {
  try {
    const body = await request.json();

    const { clientName, clientPhone, service, date, time, address, neighborhood } = body;
    if (!clientName || !clientPhone || !service || !date || !time || !address || !neighborhood) {
      return Response.json({ error: 'Todos los campos son requeridos' }, { status: 400 });
    }

    const validServices: ServiceType[] = ['maderoterapia', 'relajante', 'deportivo'];
    if (!validServices.includes(service)) {
      return Response.json({ error: 'Servicio no válido' }, { status: 400 });
    }

    if (!isValidPhone(clientPhone)) {
      return Response.json(
        { error: 'El teléfono no es válido. Usa un móvil español (9 dígitos empezando por 6 o 7).' },
        { status: 400 }
      );
    }

    const clientEmail = (body.clientEmail || '').trim();
    if (clientEmail && !isValidEmail(clientEmail)) {
      return Response.json({ error: 'Email no válido' }, { status: 400 });
    }

    // Honeypot simple anti-bot: si llega el campo "website" relleno, descartar silenciosamente.
    if (body.website) {
      return Response.json({ success: true, bookingId: 'noop' }, { status: 201 });
    }

    // Verificar que el slot sigue disponible (esto también respeta días bloqueados).
    const availableSlots = await getAvailableSlotsForDate(date);
    if (!availableSlots.includes(time)) {
      return Response.json(
        { error: 'Este horario ya no está disponible. Por favor elige otro.' },
        { status: 409 }
      );
    }

    const zone = getZone(neighborhood);
    const booking: Booking = {
      id: crypto.randomUUID(),
      createdAt: new Date().toISOString(),
      clientName: clientName.trim(),
      clientPhone: clientPhone.trim(),
      clientEmail: clientEmail || undefined,
      service,
      date,
      time,
      address: address.trim(),
      neighborhood: neighborhood.trim(),
      zone,
      status: 'pending',
      notes: body.notes?.trim() || '',
      duration: SERVICE_DURATIONS[service as ServiceType] || 60,
    };

    await addBooking(booking);

    // Notificación a Mari Carmen + confirmación al cliente (non-blocking)
    sendNewBookingEmail(booking).catch(console.error);
    sendClientConfirmationEmail(booking).catch(console.error);

    return Response.json({ success: true, bookingId: booking.id }, { status: 201 });
  } catch (err) {
    console.error('[api/booking]', err);
    return Response.json({ error: 'Error al procesar la reserva' }, { status: 500 });
  }
};
