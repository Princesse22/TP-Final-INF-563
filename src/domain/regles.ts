import {
  AVERTISSEMENTS_SUSPENSION, COMMISSION_POURCENT, DELAI_ANNULATION_GRATUITE_S, FRAIS_ANNULATION_ARRIVEE,
  FRAIS_ANNULATION_TARDIVE, NOTE_MIN, RAYON_ATTRIBUTION_KM, SEUIL_NOUVEAU,
} from './constantes';
import { distance, type Point } from './geo';
import type { Chauffeur, EtatCourse } from './modeles';

// ------------------------------------------------------------------ F4 attribution
export function noteMoyenne(c: Pick<Chauffeur, 'notes'>): number | null {
  if (c.notes.length === 0) return null;
  return c.notes.reduce((a, b) => a + b, 0) / c.notes.length;
}

export function estEligible(c: Chauffeur, depart: Point): boolean {
  const distanceM = distance(c.position, depart);
  const note = noteMoyenne(c);
  const bienNote = note !== null && note >= NOTE_MIN;
  const nouveau = c.nbCourses < SEUIL_NOUVEAU;
  const proche = distanceM <= RAYON_ATTRIBUTION_KM * 1000;
  return c.disponible && !c.suspendu && proche && (bienNote || nouveau);
}

/** Choisit le chauffeur éligible le plus proche (égalité : plus petit identifiant). */
export function choisirChauffeur(chauffeurs: Chauffeur[], depart: Point): Chauffeur | null {
  const candidats = chauffeurs
    .filter(c => estEligible(c, depart))
    .map(c => ({ c, d: distance(c.position, depart) }))
    .sort((a, b) => a.d - b.d || (a.c.id < b.c.id ? -1 : a.c.id > b.c.id ? 1 : 0));
  return candidats.length ? candidats[0].c : null;
}

// ------------------------------------------------------------------ F5 cycle de vie
export type Action = 'attribuer' | 'arriver' | 'demarrer' | 'terminer' | 'payer' | 'annuler' | 'noter';

const TRANSITIONS: Record<Exclude<Action, 'noter'>, { de: EtatCourse[]; vers: EtatCourse }> = {
  attribuer: { de: ['DEMANDEE'], vers: 'ACCEPTEE' },
  arriver: { de: ['ACCEPTEE'], vers: 'ARRIVEE' },
  demarrer: { de: ['ARRIVEE', 'ANNULEE'], vers: 'EN_COURS' },
  terminer: { de: ['EN_COURS'], vers: 'TERMINEE' },
  payer: { de: ['TERMINEE'], vers: 'PAIEMENT_EN_COURS' },
  annuler: { de: ['DEMANDEE', 'ACCEPTEE', 'ARRIVEE'], vers: 'ANNULEE' },
};

export function transitionAutorisee(action: Exclude<Action, 'noter'>, etat: EtatCourse): boolean {
  return TRANSITIONS[action].de.includes(etat);
}

export function etatCible(action: Exclude<Action, 'noter'>): EtatCourse {
  return TRANSITIONS[action].vers;
}

// ------------------------------------------------------------------ F6 annulation
export interface DecisionAnnulation {
  fraisPassager: number;
  avertissementChauffeur: boolean;
}

export function decisionAnnulation(par: 'passager' | 'chauffeur', etat: EtatCourse, secondesDepuisAcceptation: number | null): DecisionAnnulation {
  if (par === 'chauffeur') return { fraisPassager: 0, avertissementChauffeur: true };
  if (etat === 'DEMANDEE') return { fraisPassager: 0, avertissementChauffeur: false };
  const s = secondesDepuisAcceptation ?? 0;
  return { fraisPassager: s < DELAI_ANNULATION_GRATUITE_S ? 0 : FRAIS_ANNULATION_TARDIVE, avertissementChauffeur: false };
}

export function doitEtreSuspendu(avertissements: number): boolean {
  return avertissements >= AVERTISSEMENTS_SUSPENSION;
}

// ------------------------------------------------------------------ F7 commission
/** Commission plateforme : 15 % arrondis au FCFA le plus proche, demi → supérieur. */
export function commission(montant: number): number {
  return Math.trunc((montant * COMMISSION_POURCENT) / 100);
}
