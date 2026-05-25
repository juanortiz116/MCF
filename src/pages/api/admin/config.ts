import type { APIRoute } from 'astro';
import { getConfig, setConfig } from '../../../lib/config';

export const prerender = false;

// GET — devuelve la configuración editable (precios, plantillas, bloqueos, etc.)
export const GET: APIRoute = async () => {
  try {
    const cfg = await getConfig();
    return Response.json({ config: cfg });
  } catch (err) {
    console.error('[api/admin/config GET]', err);
    return Response.json({ error: 'Error interno' }, { status: 500 });
  }
};

// POST — guarda un parche parcial de configuración.
// Body: { pricing?, templates?, blockedDates?, blockedNote?, bonosNoCaducan? }
export const POST: APIRoute = async ({ request }) => {
  try {
    const body = await request.json();
    const next = await setConfig(body);
    return Response.json({ success: true, config: next });
  } catch (err) {
    console.error('[api/admin/config POST]', err);
    return Response.json({ error: 'Error interno' }, { status: 500 });
  }
};
