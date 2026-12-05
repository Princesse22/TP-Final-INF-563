import { RAYON_TERRE_M } from './constantes';

export interface Point {
  lat: number;
  lon: number;
}

const rad = (deg: number) => (deg * Math.PI) / 180;

/** Distance orthodromique en mètres (valeur réelle, non arrondie). */
export function distance(a: Point, b: Point): number {
  const c = Math.sin(rad(a.lat)) * Math.sin(rad(b.lat)) + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.cos(rad(b.lon - a.lon));
  return RAYON_TERRE_M * Math.acos(c);
}

/** Longueur d'une trace GPS en mètres, arrondie au mètre le plus proche à la fin. */
export function longueurTrace(trace: Point[]): number {
  let total = 0;
  for (let i = 1; i < trace.length; i++) {
    total += Math.floor(distance(trace[i - 1], trace[i]));
  }
  return Math.round(total);
}

export function pointValide(p: unknown): p is Point {
  if (typeof p !== 'object' || p === null) return false;
  const { lat, lon } = p as Record<string, unknown>;
  return typeof lat === 'number' && typeof lon === 'number' && Number.isFinite(lat) && Number.isFinite(lon)
    && lat >= -90 && lat <= 90 && lon >= -180 && lon <= 180;
}
