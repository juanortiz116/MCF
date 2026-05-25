// Mapa de barrios de Córdoba a zonas de viaje
// Zona 1 = Centro (5-10 min desde base)
// Zona 2 = Media distancia (15-20 min)
// Zona 3 = Periferia (25-35 min)

export const NEIGHBORHOOD_ZONES: Record<string, number> = {
  // Zona 1 — Centro
  'centro histórico': 1,
  'centro historico': 1,
  'centro': 1,
  'zoco': 1,
  'ciudad jardín': 1,
  'ciudad jardin': 1,
  'cercadilla': 1,
  'sector sur': 1,
  'campo de la verdad': 1,
  'parque figueroa': 1,
  'las moreras': 1,
  'moreras': 1,

  // Zona 2 — Media distancia
  'fuensanta': 2,
  'brillante': 2,
  'fátima': 2,
  'fatima': 2,
  'valdeolleros': 2,
  'los almendros': 2,
  'huerta de la reina': 2,
  'el naranjo': 2,
  'vistalegre': 2,
  'ciudad mañana': 2,
  'ciudad manana': 2,
  'parque azahara': 2,
  'fuentenueva': 2,
  'electromecánicas': 2,
  'electromecanicas': 2,

  // Zona 3 — Periferia
  'el tablero': 3,
  'alrededores': 3,
  'pedanías': 3,
  'pedanias': 3,
  'córdoba': 2, // genérico → zona media
};

// Tiempos de viaje entre zonas (minutos)
const TRAVEL_TIMES: Record<string, number> = {
  'base-1': 10,
  'base-2': 20,
  'base-3': 30,
  '1-1': 10,
  '1-2': 20,
  '2-1': 20,
  '1-3': 30,
  '3-1': 30,
  '2-2': 15,
  '2-3': 25,
  '3-2': 25,
  '3-3': 20,
};

export function getZone(neighborhood: string): number {
  const key = neighborhood.toLowerCase().trim();
  return NEIGHBORHOOD_ZONES[key] ?? 2; // zona 2 como fallback
}

export function getTravelTime(from: number | 'base', to: number): number {
  return TRAVEL_TIMES[`${from}-${to}`] ?? 20;
}
