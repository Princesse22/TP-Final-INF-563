/**
 * Lot 3 — Éligibilité et choix d'un chauffeur (F4 attribution, EF-ATT-01 et 02) : MC/DC, limites, choix.
 * Auteur : André (G03). Référence unique : cahier des charges v1.0, § 1.2 et § 2.4.
 * Conception : docs/lot3/notes-lot3-andre.md, étape 3.
 *
 * Décision : éligible = D ∧ S ∧ P ∧ (N ∨ R)
 *   D disponible · S non suspendu · P distance au départ ≤ 3 km
 *   N note moyenne ≥ 4,0 · R moins de 10 courses (nouveau chauffeur)
 *
 * Modèle du cours (séance 3), commun à tous les cas :
 *   DE  : un chauffeur (fabriqué par `chauffeur()`) et le point de départ
 *   g   : estEligible(chauffeur, depart)  (src/domain/regles.ts)
 *   RA  : vrai / faux, déduit de EF-ATT-01
 *   N   : 0 si le booléen obtenu = RA, 1 sinon ; Tol = 0 (décision booléenne)
 *
 * Distance (solution manufacturée, séance 6) : chauffeurs sur le MÊME MÉRIDIEN que le départ.
 * La haversine y vaut exactement R·Δφ ; les latitudes ci-dessous sont calculées en 50 chiffres.
 * Erreur mesurée des flottants : ≤ 6·10⁻¹¹ m (haversine), ≤ 4·10⁻⁶ m (loi des cosinus).
 * Marge de 1 m autour de 3 000 m ⇒ verdict indépendant des arrondis. « Pile 3 000 m » n'est
 * volontairement pas testé : son verdict dépendrait de l'arrondi (limite de la campagne).
 */
import { describe, expect, test } from 'vitest';
import { choisirChauffeur, estEligible } from '@/domain/regles';
import type { Chauffeur } from '@/domain/modeles';

const DEPART = { lat: 4.0511, lon: 9.7679 };      // position de Paul Ngô (données de démonstration)
const LON = DEPART.lon;                            // même méridien pour tous les chauffeurs
const A_500_M = { lat: 4.055596608029593, lon: LON };
const A_1000_M = { lat: 4.060093216059188, lon: LON };
const A_1001_M = { lat: 4.060102209275247, lon: LON };
const A_2000_M = { lat: 4.069086432118374, lon: LON };
const A_2999_M = { lat: 4.078070654961502, lon: LON };
const A_3001_M = { lat: 4.078088641393621, lon: LON };
const A_5000_M = { lat: 4.0960660802959366, lon: LON };
/** 1 000 m à l'est, même latitude (Δλ = 2·asin(sin(d/2R)/cos φ)) : seul point où la longitude varie. */
const A_1000_M_EST = { lat: DEPART.lat, lon: 9.77691574243001 };

/** Chauffeur « parfait » (T1) : chaque cas ne modifie que ce qu'il teste. */
function chauffeur(modif: Partial<Chauffeur> = {}): Chauffeur {
  return {
    id: 'chf-test', nom: 'Jean Mbarga', telephone: '+237699123456', permis: 'LT1234567',
    plaque: 'LT 123 AB', dateNaissance: '1990-05-15', anneeMoto: 2022, revenusNets: 0, avertissements: 0,
    position: A_1000_M,        // P vrai, loin du seuil
    disponible: true,          // D vrai
    suspendu: false,           // S vrai
    notes: [5, 4, 5],          // moyenne 4,67 : N vrai, loin du seuil
    nbCourses: 20,             // R faux, loin du seuil
    ...modif,
  };
}

interface Cas {
  id: string; modif: Partial<Chauffeur>; attendu: boolean; verifie: string;
  /** Posée APRÈS exécution sur G03 si le cas échoue (jamais déduite du code). */
  ano?: string;
}
function verifier(c: Cas) {
  expect(estEligible(chauffeur(c.modif), DEPART)).toBe(c.attendu);
}
function lancer(cas: Cas[], titre: string) {
  const conformes = cas.filter(c => !c.ano);
  if (conformes.length) test.each(conformes)(titre, verifier);
  for (const etiquette of new Set(cas.filter(c => c.ano).map(c => c.ano as string))) {
    test.each(cas.filter(c => c.ano === etiquette))(`${etiquette} ${titre}`, verifier);
  }
}

// ───────────── Famille 1 : MC/DC, 6 cas pour 5 conditions (n + 1) ─────────────
// Paires d'indépendance : D (T1,T2) · S (T1,T3) · P (T1,T4) · N (T1,T5) · R (T5,T6)
const NOTE_BASSE = [3, 3, 3];                      // moyenne 3,0 : N faux, loin du seuil
describe('EF-ATT-01 — MC/DC sur D ∧ S ∧ P ∧ (N ∨ R)', () => {
  lancer([
    { id: 'T1', modif: {}, attendu: true, verifie: 'D S P N vrais, R faux' },
    { id: 'T2', modif: { disponible: false }, attendu: false, verifie: 'paire D avec T1' },
    { id: 'T3', modif: { suspendu: true }, attendu: false, verifie: 'paire S avec T1' },
    { id: 'T4', modif: { position: A_5000_M }, attendu: false, verifie: 'paire P avec T1 (5 km)' },
    { id: 'T5', modif: { notes: NOTE_BASSE }, attendu: false, verifie: 'paire N avec T1 (note 3,0)' },
    { id: 'T6', modif: { notes: NOTE_BASSE, nbCourses: 5 }, attendu: true, verifie: 'paire R avec T5 (5 courses)' },
  ], '$id éligible=$attendu ($verifie)');
});

// ───────────── Famille 2 : valeurs limites des seuils ─────────────
// Pour chaque seuil, les autres conditions sont neutralisées pour qu'il décide seul.
describe('EF-ATT-01 — valeurs limites (10 courses, note 4,0, 3 km)', () => {
  lancer([
    // « moins de 10 courses » : note basse, donc R décide seul
    { id: 'L-R1', modif: { notes: NOTE_BASSE, nbCourses: 9 }, attendu: true, verifie: '9 courses : encore nouveau' },
    { id: 'L-R2', modif: { notes: NOTE_BASSE, nbCourses: 10 }, attendu: false, verifie: '10 courses : plus nouveau' },
    // « note ≥ 4,0 » : 20 courses, donc N décide seul ; notes entières 1 à 5 (EF-NOT-01)
    { id: 'L-N1', modif: { notes: [5, 3] }, attendu: true, verifie: 'moyenne 4,0 pile (8 / 2, exact)' },
    { id: 'L-N2', modif: { notes: [4, 4, 4, 4, 4, 4, 4, 4, 4, 3] }, attendu: false, verifie: 'moyenne 3,9' },
    // « à 3 km au plus » : marge de 1 m, très supérieure à l'erreur des flottants
    { id: 'L-P1', modif: { position: A_2999_M }, attendu: true, verifie: '2 999 m' },
    { id: 'L-P2', modif: { position: A_3001_M }, attendu: false, verifie: '3 001 m' },
    // Ajouté après Stryker : toutes les autres positions sont sur le méridien (Δλ = 0)
    { id: 'L-P3', modif: { position: A_1000_M_EST }, attendu: true, verifie: '1 000 m à l\'est (longitude différente)' },
  ], '$id éligible=$attendu ($verifie)');
});

// ───────────── Famille 3 : cas particulier du CdC ─────────────
describe('EF-ATT-01 — nouveau chauffeur sans aucune note', () => {
  lancer([
    { id: 'S1', modif: { notes: [], nbCourses: 0 }, attendu: true, verifie: 'comme Hervé N\'Diaye : aucune note, 0 course' },
  ], '$id éligible=$attendu ($verifie)');
});

// ───────────── EF-ATT-02 : choix du chauffeur ─────────────
// g : choisirChauffeur(liste, depart). RA : identifiant du chauffeur choisi, ou « aucun ».
// Oracle : égalité de l'identifiant (Tol = 0). Pour « aucun », le CdC ne fixe le comportement
// qu'à l'API (409) : on accepte null ou undefined (`?? null`) pour ne pas créer de faux positif.
// Égalité de distance : chauffeurs au MÊME point ⇒ distances strictement identiques.
describe('EF-ATT-02 — le plus proche des éligibles, puis le plus petit identifiant', () => {
  const choix = (liste: Chauffeur[]) => choisirChauffeur(liste, DEPART)?.id ?? null;

  test.each([
    { id: 'C1', liste: () => [chauffeur({ id: 'chf-a' })], attendu: 'chf-a', verifie: 'un seul éligible' },
    { id: 'C2', liste: () => [
        chauffeur({ id: 'chf-a', position: A_2000_M }),
        chauffeur({ id: 'chf-b', position: A_1000_M }),
        chauffeur({ id: 'chf-c', position: A_500_M }),
      ], attendu: 'chf-c', verifie: 'le plus proche est le dernier de la liste' },
    { id: 'C3', liste: () => [
        chauffeur({ id: 'chf-a', position: A_500_M, suspendu: true }),
        chauffeur({ id: 'chf-b', position: A_1000_M }),
      ], attendu: 'chf-b', verifie: 'le plus proche est suspendu, donc écarté' },
    { id: 'C4', liste: () => [
        chauffeur({ id: 'chf-b', position: A_1000_M }),
        chauffeur({ id: 'chf-a', position: A_1000_M }),
      ], attendu: 'chf-a', verifie: 'même point : plus petit identifiant' },
    { id: 'C4b', liste: () => [
        chauffeur({ id: 'chf-a', position: A_1000_M }),
        chauffeur({ id: 'chf-b', position: A_1000_M }),
      ], attendu: 'chf-a', verifie: 'même point, ordre inverse (ajouté après Stryker)' },
    { id: 'C5', liste: () => [
        chauffeur({ id: 'chf-9', position: A_1000_M }),
        chauffeur({ id: 'chf-10', position: A_1000_M }),
      ], attendu: 'chf-10', verifie: 'ordre lexicographique : "chf-10" < "chf-9"' },
    { id: 'C6', liste: () => [
        chauffeur({ id: 'chf-a', position: A_1001_M }),
        chauffeur({ id: 'chf-b', position: A_1000_M }),
      ], attendu: 'chf-b', verifie: '1 m d\'écart : la distance prime sur l\'identifiant' },
    { id: 'C7', liste: () => [
        chauffeur({ id: 'chf-a', suspendu: true }),
        chauffeur({ id: 'chf-b', disponible: false }),
      ], attendu: null, verifie: 'aucun éligible' },
    { id: 'C8', liste: () => [], attendu: null, verifie: 'liste vide' },
  ])('$id choisi : $attendu ($verifie)', ({ liste, attendu }) => {
    expect(choix(liste())).toBe(attendu);
  });
});
