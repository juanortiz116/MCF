import { createHmac, timingSafeEqual } from 'node:crypto';

function getSecret(): string {
  return import.meta.env.SESSION_SECRET || 'mcf-dev-secret-CHANGE-IN-PRODUCTION';
}

function getPin(): string {
  return import.meta.env.ADMIN_PIN || '123456';
}

export function verifyPin(pin: string): boolean {
  const expected = getPin();
  // timingSafeEqual previene timing attacks
  try {
    return timingSafeEqual(Buffer.from(pin), Buffer.from(expected));
  } catch {
    return false;
  }
}

export function createSessionToken(): string {
  // Token válido por el día actual — expira al medianoche
  const today = new Date().toISOString().slice(0, 10);
  return createHmac('sha256', getSecret())
    .update(getPin() + today)
    .digest('hex');
}

export function verifySessionToken(token: string): boolean {
  if (!token || token.length !== 64) return false;
  try {
    const expected = createSessionToken();
    return timingSafeEqual(Buffer.from(token, 'hex'), Buffer.from(expected, 'hex'));
  } catch {
    return false;
  }
}
