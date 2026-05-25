import type { APIRoute } from 'astro';
import { getBookings, updateBookingStatus } from '../../../lib/blobs';

export const prerender = false;

// GET — lista todas las reservas (opcional: ?date=YYYY-MM-DD o ?status=pending)
export const GET: APIRoute = async ({ url }) => {
  try {
    const date = url.searchParams.get('date');
    const status = url.searchParams.get('status');

    let bookings = await getBookings();

    if (date) {
      bookings = bookings.filter((b) => b.date === date);
    }
    if (status) {
      bookings = bookings.filter((b) => b.status === status);
    }

    // Ordenar: pendientes primero, luego por fecha
    bookings.sort((a, b) => {
      if (a.status === 'pending' && b.status !== 'pending') return -1;
      if (b.status === 'pending' && a.status !== 'pending') return 1;
      return a.date.localeCompare(b.date) || a.time.localeCompare(b.time);
    });

    return Response.json({ bookings });
  } catch (err) {
    console.error('[api/admin/bookings GET]', err);
    return Response.json({ error: 'Error interno' }, { status: 500 });
  }
};

// PATCH — actualiza estado y/o notas de una reserva
// Body: { id: string, status?: 'confirmed' | 'cancelled' | 'pending', notes?: string }
// Si solo se envía `notes`, el estado se queda igual.
export const PATCH: APIRoute = async ({ request }) => {
  try {
    const body = await request.json();
    const { id, status, notes } = body;

    if (!id) {
      return Response.json({ error: 'id es requerido' }, { status: 400 });
    }

    if (status !== undefined) {
      const valid = ['confirmed', 'cancelled', 'pending'];
      if (!valid.includes(status)) {
        return Response.json({ error: 'Status no válido' }, { status: 400 });
      }
    }

    const ok = await updateBookingStatus(id, status, notes);
    if (!ok) {
      return Response.json({ error: 'Reserva no encontrada' }, { status: 404 });
    }

    return Response.json({ success: true });
  } catch (err) {
    console.error('[api/admin/bookings PATCH]', err);
    return Response.json({ error: 'Error interno' }, { status: 500 });
  }
};
