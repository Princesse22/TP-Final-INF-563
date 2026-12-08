/**
 * Lot 6 — Données des parcours de bout en bout : instant de référence, points GPS, comptes.
 * Auteur : Jovanny (G03). Référence unique : cahier des charges v1.0, § 1.2 et § 5.
 * Conception : docs/lot6/etape0-conception-parcours.md.
 *
 * Les comptes viennent du CdC § 5, pas du code ; POST /api/test/reset les recharge avant chaque test.
 */

/** Instant de référence : 23/11/2026 à 10 h 00 à Douala (UTC+1), tarif de jour. Même T0 que les tests d'API du lot 4. */
export const T0 = '2026-11-23T09:00:00Z';

/** L'instant `iso` décalé de `secondes`. */
export function plus(iso: string, secondes: number): string {
  return new Date(new Date(iso).getTime() + secondes * 1000).toISOString();
}

export interface Point { lat: number; lon: number }

/** Position de Paul Ngô (CdC § 5) ; c'est aussi le départ proposé par les formulaires de l'interface. */
export const DEPART: Point = { lat: 4.0511, lon: 9.7679 };
/** Arrivée proposée par les formulaires d'estimation et de commande (parcours P1 et P2). */
export const ARRIVEE_FORMULAIRE: Point = { lat: 4.0612, lon: 9.7861 };
/** Arrivée des courses préparées par l'API, sur le méridien du départ (≈ 2 602 m au nord), comme au lot 4. */
export const ARRIVEE: Point = { lat: 4.0745, lon: 9.7679 };

/** Rayon terrestre du CdC § 1.2. */
const RAYON_TERRESTRE_M = 6_371_000;

/**
 * Point situé `d` mètres au nord de DEPART. Sur un méridien, la haversine vaut exactement R·Δφ :
 * la longueur d'une trace est connue d'avance (solution manufacturée, comme au lot 4).
 */
export function auNord(d: number): Point {
  return { lat: DEPART.lat + (d / RAYON_TERRESTRE_M) * (180 / Math.PI), lon: DEPART.lon };
}

export interface Compte { nom: string; telephone: string; motDePasse: string }
export interface CompteChauffeur extends Compte { id: string }

export const MOT_DE_PASSE_DEMO = 'motdepasse-demo';

// Comptes de démonstration (CdC § 5).
export const ADMIN: Compte = { nom: 'Administrateur', telephone: '+237600000000', motDePasse: 'admin-bendskin-2026' };
export const AICHA: Compte = { nom: 'Aïcha Mbarga', telephone: '+237677000001', motDePasse: MOT_DE_PASSE_DEMO };
export const JEAN_PAUL: Compte = { nom: 'Jean-Paul Essomba', telephone: '+237677000002', motDePasse: MOT_DE_PASSE_DEMO };
export const PAUL_NGO: CompteChauffeur = { id: 'chf-1', nom: 'Paul Ngô', telephone: '+237699000001', motDePasse: MOT_DE_PASSE_DEMO };
export const MARTIN_FOTSO: CompteChauffeur = { id: 'chf-2', nom: 'Martin Fotso', telephone: '+237699000002', motDePasse: MOT_DE_PASSE_DEMO };
export const HERVE_NDIAYE: CompteChauffeur = { id: 'chf-3', nom: "Hervé N'Diaye", telephone: '+237699000003', motDePasse: MOT_DE_PASSE_DEMO };
export const BRICE_TCHOUMI: CompteChauffeur = { id: 'chf-4', nom: 'Brice Tchoumi', telephone: '+237699000004', motDePasse: MOT_DE_PASSE_DEMO };
export const CHAUFFEURS_DEMO: readonly CompteChauffeur[] = [PAUL_NGO, MARTIN_FOTSO, HERVE_NDIAYE, BRICE_TCHOUMI];

/** Course payée d'Aïcha (CdC § 5). */
export const COURSE_DEMO = 'crs-demo-1';
