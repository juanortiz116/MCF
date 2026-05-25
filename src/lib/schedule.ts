import type { Booking, ScheduleEntry, SitePricing } from '../types';
import { SERVICE_DURATIONS } from '../types';
import { getZone, getTravelTime } from './zones';
import { getConfig } from './config';

function timeToMin(time: string): number {
  const [h, m] = time.split(':').map(Number);
  return h * 60 + m;
}

function minToTime(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function generateDaySchedule(bookings: Booking[]): ScheduleEntry[] {
  if (bookings.length === 0) return [];

  // Ordenar por hora
  const sorted = [...bookings].sort(
    (a, b) => timeToMin(a.time) - timeToMin(b.time)
  );

  const entries: ScheduleEntry[] = [];
  let prevZone: number | 'base' = 'base';
  let prevEndMin = 0;

  for (let i = 0; i < sorted.length; i++) {
    const bk = sorted[i];
    const zone = bk.zone || getZone(bk.neighborhood);
    const duration = SERVICE_DURATIONS[bk.service] || 60;
    const startMin = timeToMin(bk.time);
    const endMin = startMin + duration;
    const travelMin = getTravelTime(prevZone, zone);
    const departureMin = startMin - travelMin;

    // Viaje hacia esta cita
    const travelEntry: ScheduleEntry = {
      type: i === 0 ? 'departure' : 'travel',
      time: minToTime(Math.max(departureMin, prevEndMin)),
      travelMinutes: travelMin,
      from: i === 0 ? 'Tu casa' : sorted[i - 1].neighborhood,
      to: bk.neighborhood,
    };

    // Aviso si el tiempo es justo
    if (i > 0) {
      const gap = startMin - prevEndMin;
      if (gap < travelMin) {
        const shortage = travelMin - gap;
        travelEntry.warning = `Tiempo ajustado: necesitas ${travelMin} min de viaje pero solo hay ${gap} min libres. Intenta terminar ${shortage} min antes la cita anterior.`;
      }
    }

    entries.push(travelEntry);

    // Cita
    entries.push({
      type: 'appointment',
      time: bk.time,
      endTime: minToTime(endMin),
      booking: bk,
    });

    prevZone = zone;
    prevEndMin = endMin;
  }

  // Fin de jornada
  entries.push({
    type: 'done',
    time: minToTime(prevEndMin),
  });

  return entries;
}

export async function calculateDaySummary(bookings: Booking[]) {
  const cfg = await getConfig();
  return calculateDaySummarySync(bookings, cfg.pricing);
}

// Versión síncrona si ya tienes el pricing cargado.
export function calculateDaySummarySync(bookings: Booking[], pricing: SitePricing) {
  const confirmed = bookings.filter((b) => b.status === 'confirmed');
  const pending = bookings.filter((b) => b.status === 'pending');

  const estimatedRevenue = confirmed.reduce(
    (sum, b) => sum + (pricing[b.service]?.single || 40),
    0
  );

  const schedule = generateDaySchedule(
    bookings.filter((b) => b.status !== 'cancelled')
  );

  const firstEntry = schedule.find((e) => e.type === 'departure');
  const lastEntry = [...schedule].reverse().find((e) => e.type === 'done');

  return {
    total: bookings.length,
    confirmed: confirmed.length,
    pending: pending.length,
    estimatedRevenue,
    startTime: firstEntry?.time,
    endTime: lastEntry?.time,
    hasWarnings: schedule.some((e) => e.warning),
  };
}
