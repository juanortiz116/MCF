import type { APIRoute } from 'astro';
import { getAvailability, setAvailability } from '../../../lib/blobs';

export const prerender = false;

// GET — devuelve toda la disponibilidad
export const GET: APIRoute = async () => {
  try {
    const availability = await getAvailability();
    return Response.json({ availability });
  } catch (err) {
    console.error('[api/admin/availability GET]', err);
    return Response.json({ error: 'Error interno' }, { status: 500 });
  }
};

// POST — guarda la disponibilidad completa o actualiza un día
// Body: { date: 'YYYY-MM-DD', slots: ['HH:MM', ...] }
// O body: { availability: { ... } } para reemplazar todo
export const POST: APIRoute = async ({ request }) => {
  try {
    const body = await request.json();

    if (body.date !== undefined) {
      // Actualizar un solo día
      const current = await getAvailability();
      if (!body.slots || body.slots.length === 0) {
        delete current[body.date];
      } else {
        current[body.date] = body.slots;
      }
      await setAvailability(current);
      return Response.json({ success: true });
    }

    if (body.availability !== undefined) {
      // Reemplazar toda la disponibilidad
      await setAvailability(body.availability);
      return Response.json({ success: true });
    }

    return Response.json({ error: 'Payload no válido' }, { status: 400 });
  } catch (err) {
    console.error('[api/admin/availability POST]', err);
    return Response.json({ error: 'Error interno' }, { status: 500 });
  }
};
