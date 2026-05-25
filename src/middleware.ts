import { defineMiddleware } from 'astro:middleware';
import { verifySessionToken } from './lib/auth';

// Rutas que requieren autenticación.
// /admin/* todo salvo /admin (login) + endpoints sensibles de /api/admin/*
const PROTECTED_ADMIN_PAGES = [
  '/admin/dashboard',
  '/admin/disponibilidad',
  '/admin/reservas',
  '/admin/logistica',
  '/admin/tarifas',
  '/admin/clientas',
  '/admin/configuracion',
];

// Las APIs de admin también deben estar protegidas a nivel de servidor.
// (Antes solo se protegían las páginas; un atacante podía llamar /api/admin/* directo.)
const PROTECTED_API_PREFIX = '/api/admin/';
const PROTECTED_API_OPEN = ['/api/admin/login', '/api/admin/logout'];

export const onRequest = defineMiddleware(async (context, next) => {
  const { pathname } = context.url;

  const isProtectedPage = PROTECTED_ADMIN_PAGES.some((p) => pathname.startsWith(p));
  const isProtectedApi =
    pathname.startsWith(PROTECTED_API_PREFIX) &&
    !PROTECTED_API_OPEN.includes(pathname);

  if (isProtectedPage || isProtectedApi) {
    const token = context.cookies.get('mcf_admin')?.value;
    if (!token || !verifySessionToken(token)) {
      if (isProtectedApi) {
        return new Response(JSON.stringify({ error: 'No autorizado' }), {
          status: 401,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      return context.redirect('/admin?expired=1');
    }
  }

  return next();
});
