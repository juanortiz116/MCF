import type { APIRoute } from 'astro';

export const prerender = false;

export const POST: APIRoute = async ({ cookies }) => {
  cookies.delete('mcf_admin', { path: '/' });
  return Response.json({ success: true });
};
