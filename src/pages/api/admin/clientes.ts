import type { APIRoute } from 'astro';
import { getClientes, getClienteByPhone, upsertClientNotes } from '../../../lib/blobs';

export const prerender = false;

// GET — devuelve agregado de clientes (?phone=… devuelve historial individual)
export const GET: APIRoute = async ({ url }) => {
  try {
    const phone = url.searchParams.get('phone');
    if (phone) {
      const data = await getClienteByPhone(phone);
      if (!data) return Response.json({ error: 'Cliente no encontrado' }, { status: 404 });
      return Response.json(data);
    }
    const clientes = await getClientes();
    return Response.json({ clientes });
  } catch (err) {
    console.error('[api/admin/clientes GET]', err);
    return Response.json({ error: 'Error interno' }, { status: 500 });
  }
};

// POST — actualiza notas/etiquetas/nombre de un cliente.
// Body: { phone, displayName, tags, privateNotes }
export const POST: APIRoute = async ({ request }) => {
  try {
    const body = await request.json();
    if (!body.phone) return Response.json({ error: 'phone requerido' }, { status: 400 });

    await upsertClientNotes({
      phone: body.phone,
      displayName: body.displayName || '',
      tags: Array.isArray(body.tags) ? body.tags : [],
      privateNotes: body.privateNotes || '',
      firstSeen: body.firstSeen || new Date().toISOString(),
      lastSeen: new Date().toISOString(),
    });

    return Response.json({ success: true });
  } catch (err) {
    console.error('[api/admin/clientes POST]', err);
    return Response.json({ error: 'Error interno' }, { status: 500 });
  }
};
