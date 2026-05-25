import type { APIRoute } from 'astro';
import { getAvailableSlotsByMonth, getAvailableSlotsForDate } from '../../lib/blobs';

export const prerender = false;

export const GET: APIRoute = async ({ url }) => {
  const month = url.searchParams.get('month'); // YYYY-MM
  const date = url.searchParams.get('date');   // YYYY-MM-DD

  try {
    if (date) {
      const slots = await getAvailableSlotsForDate(date);
      return Response.json({ slots });
    }

    if (month) {
      const byMonth = await getAvailableSlotsByMonth(month);
      return Response.json({ availability: byMonth });
    }

    return Response.json({ error: 'Parámetro month o date requerido' }, { status: 400 });
  } catch (err) {
    console.error('[api/slots]', err);
    return Response.json({ error: 'Error interno' }, { status: 500 });
  }
};
