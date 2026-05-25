import type { APIRoute } from 'astro';
import { verifyPin, createSessionToken } from '../../../lib/auth';

export const prerender = false;

export const POST: APIRoute = async ({ request, cookies }) => {
  try {
    const body = await request.json();
    const { pin } = body;

    if (!pin || !verifyPin(String(pin))) {
      return Response.json({ error: 'PIN incorrecto' }, { status: 401 });
    }

    const token = createSessionToken();

    // Cookie HttpOnly — expira a medianoche del día siguiente
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    tomorrow.setHours(0, 0, 0, 0);

    cookies.set('mcf_admin', token, {
      httpOnly: true,
      secure: true,
      sameSite: 'strict',
      path: '/',
      expires: tomorrow,
    });

    return Response.json({ success: true });
  } catch (err) {
    console.error('[api/admin/login]', err);
    return Response.json({ error: 'Error interno' }, { status: 500 });
  }
};
