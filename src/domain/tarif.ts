import {
  ARRONDI_FCFA, ATTENTE_GRATUITE_S, DEBUT_NUIT_H, DISTANCE_INCLUSE_M, DISTANCE_MAX_M, FIN_NUIT_H,
  MAJORATION_NUIT_POURCENT, MONTANT_MIN, PRISE_EN_CHARGE, PRIX_MINUTE_ATTENTE, PRIX_TRANCHE, TRANCHE_M,
} from './constantes';
import { heureLocale } from './temps';

export class HorsZoneError extends Error {
  constructor() { super('distance hors zone'); }
}

export interface DetailTarif {
  tranches: number;
  minutesAttente: number;
  nuit: boolean;
}

export function tranchesKm(distanceM: number): number {
  if (distanceM <= DISTANCE_INCLUSE_M) return 0;
  return Math.ceil((distanceM - DISTANCE_INCLUSE_M) / TRANCHE_M);
}

export function minutesAttente(attenteSec: number): number {
  if (attenteSec <= ATTENTE_GRATUITE_S / 60) return 0;
  return attenteSec - ATTENTE_GRATUITE_S / 60;
}

export function estNuit(heure: Date): boolean {
  const h = heureLocale(heure);
  return h >= DEBUT_NUIT_H || h < FIN_NUIT_H;
}

export function arrondiSuperieur(montant: number, pas: number = ARRONDI_FCFA): number {
  return Math.ceil(montant / pas) * pas;
}

/** Montant d'une course en FCFA entiers. */
export function tarif(distanceM: number, attenteSec: number, heure: Date): { montant: number; detail: DetailTarif } {
  if (distanceM > DISTANCE_MAX_M) throw new HorsZoneError();
  const tranches = tranchesKm(distanceM);
  const minutes = minutesAttente(attenteSec);
  const nuit = estNuit(heure);
  let sousTotal = PRISE_EN_CHARGE + PRIX_TRANCHE * tranches + PRIX_MINUTE_ATTENTE * minutes;
  if (nuit) sousTotal = (sousTotal * MAJORATION_NUIT_POURCENT) / 100;
  const montant = Math.max(MONTANT_MIN, arrondiSuperieur(sousTotal));
  return { montant, detail: { tranches, minutesAttente: minutes, nuit } };
}
