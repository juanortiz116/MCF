import type { Booking } from '../types';
import { SERVICE_LABELS } from '../types';
import { getContact } from './config';

const RESEND_API_KEY = import.meta.env.RESEND_API_KEY;
const ADMIN_EMAIL = import.meta.env.ADMIN_EMAIL || 'maricarmenfigueras@gmail.com';
const FROM_EMAIL = import.meta.env.RESEND_FROM_EMAIL || 'reservas@maricarmenfigueras.es';

function formatDate(date: string): string {
  return new Date(date + 'T12:00:00').toLocaleDateString('es-ES', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
}

// Envía un email también al cliente confirmando que la solicitud llegó.
// Sólo se ejecuta si la booking trae un email (campo opcional añadido al wizard).
export async function sendClientConfirmationEmail(
  booking: Booking & { clientEmail?: string }
): Promise<void> {
  if (!RESEND_API_KEY || !booking.clientEmail) return;

  const contact = getContact();
  const serviceLabel = SERVICE_LABELS[booking.service];
  const dateLabel = formatDate(booking.date);

  const html = `
    <div style="font-family: Georgia, serif; max-width: 600px; margin: 0 auto; color: #5C3825;">
      <div style="background: #C1694A; padding: 24px 32px; border-radius: 12px 12px 0 0;">
        <h1 style="color: white; margin: 0; font-size: 24px; font-weight: 300;">¡Solicitud recibida!</h1>
      </div>
      <div style="background: #FAF6EF; padding: 32px; border-radius: 0 0 12px 12px; border: 1px solid #F0E2CA; border-top: none;">
        <p style="font-size: 16px; line-height: 1.6; margin: 0 0 16px;">
          Hola ${booking.clientName.split(' ')[0]},
        </p>
        <p style="font-size: 16px; line-height: 1.6; margin: 0 0 16px;">
          He recibido tu solicitud de reserva. En menos de 24 h te confirmo por WhatsApp o teléfono.
        </p>
        <div style="background: white; padding: 16px 20px; border-radius: 8px; margin: 24px 0; font-size: 14px;">
          <p style="margin: 4px 0;"><strong>Servicio:</strong> ${serviceLabel}</p>
          <p style="margin: 4px 0;"><strong>Fecha:</strong> ${dateLabel}</p>
          <p style="margin: 4px 0;"><strong>Hora:</strong> ${booking.time}</p>
          <p style="margin: 4px 0;"><strong>Dirección:</strong> ${booking.address}</p>
        </div>
        <p style="font-size: 14px; line-height: 1.6; color: #A07055; margin: 0 0 16px;">
          Si tienes prisa o quieres cambiar algo, escríbeme directamente al ${contact.phoneDisplay}.
        </p>
        <p style="font-size: 14px; color: #A07055; margin-top: 32px;">
          Un abrazo,<br/>Mari Carmen Figueras
        </p>
      </div>
    </div>
  `;

  try {
    await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${RESEND_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: FROM_EMAIL,
        to: booking.clientEmail,
        subject: `Solicitud recibida — ${dateLabel} ${booking.time}`,
        html,
      }),
    });
  } catch (err) {
    console.error('[email cliente]', err);
  }
}

export async function sendNewBookingEmail(booking: Booking): Promise<void> {
  if (!RESEND_API_KEY) {
    console.warn('[email] RESEND_API_KEY no configurado — email omitido');
    return;
  }

  const serviceLabel = SERVICE_LABELS[booking.service];
  const dateLabel = formatDate(booking.date);

  const html = `
    <div style="font-family: Georgia, serif; max-width: 600px; margin: 0 auto; color: #5C3825;">
      <div style="background: #C1694A; padding: 24px 32px; border-radius: 12px 12px 0 0;">
        <h1 style="color: white; margin: 0; font-size: 24px; font-weight: 300;">
          Nueva solicitud de reserva
        </h1>
      </div>
      <div style="background: #FAF6EF; padding: 32px; border-radius: 0 0 12px 12px; border: 1px solid #F0E2CA; border-top: none;">
        <table style="width: 100%; border-collapse: collapse;">
          <tr><td style="padding: 8px 0; color: #A07055; font-size: 13px; text-transform: uppercase; letter-spacing: 0.1em;">Cliente</td>
              <td style="padding: 8px 0; font-size: 16px;">${booking.clientName}</td></tr>
          <tr><td style="padding: 8px 0; color: #A07055; font-size: 13px; text-transform: uppercase; letter-spacing: 0.1em;">Teléfono</td>
              <td style="padding: 8px 0; font-size: 16px;"><a href="tel:${booking.clientPhone}" style="color: #C1694A;">${booking.clientPhone}</a></td></tr>
          <tr><td style="padding: 8px 0; color: #A07055; font-size: 13px; text-transform: uppercase; letter-spacing: 0.1em;">Servicio</td>
              <td style="padding: 8px 0; font-size: 16px;">${serviceLabel}</td></tr>
          <tr><td style="padding: 8px 0; color: #A07055; font-size: 13px; text-transform: uppercase; letter-spacing: 0.1em;">Fecha</td>
              <td style="padding: 8px 0; font-size: 16px;">${dateLabel}</td></tr>
          <tr><td style="padding: 8px 0; color: #A07055; font-size: 13px; text-transform: uppercase; letter-spacing: 0.1em;">Hora</td>
              <td style="padding: 8px 0; font-size: 16px;">${booking.time}</td></tr>
          <tr><td style="padding: 8px 0; color: #A07055; font-size: 13px; text-transform: uppercase; letter-spacing: 0.1em;">Dirección</td>
              <td style="padding: 8px 0; font-size: 16px;">${booking.address}</td></tr>
          <tr><td style="padding: 8px 0; color: #A07055; font-size: 13px; text-transform: uppercase; letter-spacing: 0.1em;">Barrio</td>
              <td style="padding: 8px 0; font-size: 16px;">${booking.neighborhood}</td></tr>
        </table>
        <div style="margin-top: 24px; padding-top: 24px; border-top: 1px solid #F0E2CA;">
          <a href="https://maricarmenfigueras.es/admin/reservas"
             style="display: inline-block; background: #C1694A; color: white; padding: 12px 24px; border-radius: 24px; text-decoration: none; font-size: 14px; letter-spacing: 0.05em;">
            Ver en el panel de administración
          </a>
        </div>
      </div>
    </div>
  `;

  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${RESEND_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: 'reservas@maricarmenfigueras.es',
        to: ADMIN_EMAIL,
        subject: `Nueva reserva: ${booking.clientName} — ${dateLabel} ${booking.time}`,
        html,
      }),
    });

    if (!res.ok) {
      console.error('[email] Error Resend:', await res.text());
    }
  } catch (err) {
    console.error('[email] Error enviando email:', err);
  }
}
