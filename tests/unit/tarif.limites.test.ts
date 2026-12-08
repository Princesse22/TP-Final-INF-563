/**
 * Lot 3 — Tests unitaires du tarif F3 (EF-TAR-03 à 07, détail EF-TAR-09, heure ENF-HOR-01).
 * Auteur : André (G03). Référence unique : cahier des charges v1.0, § 1.2 et § 2.3.
 * Conception : docs/lot3/notes-lot3-andre.md, étape 2 (groupes A à E, 33 cas).
 *
 * Modèle du cours (séance 3), commun à tous les cas :
 *   DE  : distance facturée (m), attente (s), heure de prise en charge (Date UTC)
 *   g   : tarif(distanceM, attenteSec, heure)  (src/domain/tarif.ts)
 *   RA  : montant + détail { tranches, minutesAttente, nuit }, calculés à la main depuis le CdC
 *         et recalculés par un oracle indépendant en entiers exacts (voir les notes)
 *   N   : |montant obtenu − RA| (FCFA) ; pour le détail, égalité des trois valeurs
 *   Tol : 0 — le FCFA n'a pas de sous-unité, 1 FCFA d'écart est une erreur
 *   res : PASS si N = 0 et détail identique
 * Pourquoi observer le détail : jusqu'à 2 000 m sans attente, le minimum de 500 FCFA masque
 * une erreur de tranches (groupe A, cas ⚠). Seul le détail la rend visible.
 *
 * Étiquettes ANO- (colonne `ano`) : posées après exécution sur G03. Les cas « ANO-EF-TAR-04+06 »
 * échouent pour deux défauts à la fois : ils comptent pour la détection mais ne servent pas au
 * diagnostic ; les cas qui isolent chaque défaut sont le groupe B (attente) et C2/C5 (nuit).
 *
 * Hors de ce fichier (pas spécifié au niveau unitaire) : > 30 000 m, attente négative,
 * coefficient de détour 1,25 → tests d'API (lot 4).
 */
import { describe, expect, test } from 'vitest';
import { tarif } from '@/domain/tarif';

// Heures de prise en charge. Le processus de test tourne en TZ=UTC ; Douala = UTC+1 sans heure d'été.
const JOUR = new Date('2026-11-23T09:00:00Z');            // 10:00:00 à Douala
const AVANT_NUIT = new Date('2026-11-23T20:59:59Z');      // 21:59:59 à Douala
const DEBUT_NUIT = new Date('2026-11-23T21:00:00Z');      // 22:00:00 à Douala
const MINUIT_DOUALA = new Date('2026-11-22T23:00:00Z');   // 23/11 00:00:00 à Douala (encore le 22 en UTC)
const FIN_NUIT = new Date('2026-11-23T04:59:59Z');        // 05:59:59 à Douala
const MATIN = new Date('2026-11-23T05:00:00Z');           // 06:00:00 à Douala (borne exclue de la nuit)

interface Cas {
  id: string; d: number; a: number; h: Date;
  tranches: number; minutes: number; nuit: boolean; montant: number;
  verifie: string;
  /** Posée APRÈS exécution sur G03 : exigence violée si le cas échoue (jamais déduite du code). */
  ano?: string;
}

/** Oracle : montant (N = |y − RA|, Tol = 0) et détail comparés en une seule assertion. */
function verifier(c: Cas) {
  const y = tarif(c.d, c.a, c.h);
  expect({
    montant: y.montant, tranches: y.detail.tranches, minutesAttente: y.detail.minutesAttente, nuit: y.detail.nuit,
  }).toEqual({
    montant: c.montant, tranches: c.tranches, minutesAttente: c.minutes, nuit: c.nuit,
  });
}

/** Lance les cas conformes sous `titre`, et chaque groupe d'anomalies sous « ANO-… titre ». */
function lancer(cas: Cas[], titre: string) {
  const conformes = cas.filter(c => !c.ano);
  if (conformes.length) test.each(conformes)(titre, verifier);
  for (const etiquette of new Set(cas.filter(c => c.ano).map(c => c.ano as string))) {
    test.each(cas.filter(c => c.ano === etiquette))(`${etiquette} ${titre}`, verifier);
  }
}

// ───────────── A. Distance (attente 0, jour) : chaque marche de l'escalier est une frontière ─────────────
describe('EF-TAR-03 — tranches de distance', () => {
  lancer([
    { id: 'A1', d: 0, a: 0, h: JOUR, tranches: 0, minutes: 0, nuit: false, montant: 500, verifie: 'classe zéro' },
    { id: 'A2', d: 1000, a: 0, h: JOUR, tranches: 0, minutes: 0, nuit: false, montant: 500, verifie: 'dernier mètre inclus' },
    { id: 'A3', d: 1001, a: 0, h: JOUR, tranches: 1, minutes: 0, nuit: false, montant: 500, verifie: '1er mètre facturé (masqué)' },
    { id: 'A4', d: 1500, a: 0, h: JOUR, tranches: 1, minutes: 0, nuit: false, montant: 500, verifie: 'fin de la 1re tranche (masqué)' },
    { id: 'A5', d: 1501, a: 0, h: JOUR, tranches: 2, minutes: 0, nuit: false, montant: 500, verifie: 'tranche entamée (masqué)' },
    { id: 'A6', d: 2000, a: 0, h: JOUR, tranches: 2, minutes: 0, nuit: false, montant: 500, verifie: 'dernière distance masquée' },
    { id: 'A7', d: 2001, a: 0, h: JOUR, tranches: 3, minutes: 0, nuit: false, montant: 525, verifie: '1re distance révélée par le montant' },
    { id: 'A8', d: 2500, a: 0, h: JOUR, tranches: 3, minutes: 0, nuit: false, montant: 525, verifie: 'fin de tranche' },
    { id: 'A9', d: 2501, a: 0, h: JOUR, tranches: 4, minutes: 0, nuit: false, montant: 600, verifie: 'tranche entamée, visible' },
    { id: 'A10', d: 2600, a: 0, h: JOUR, tranches: 4, minutes: 0, nuit: false, montant: 600, verifie: 'exemple du CdC' },
    { id: 'A11', d: 29500, a: 0, h: JOUR, tranches: 57, minutes: 0, nuit: false, montant: 4575, verifie: 'avant-dernière marche' },
    { id: 'A12', d: 29501, a: 0, h: JOUR, tranches: 58, minutes: 0, nuit: false, montant: 4650, verifie: 'dernière tranche entamée' },
    { id: 'A13', d: 30000, a: 0, h: JOUR, tranches: 58, minutes: 0, nuit: false, montant: 4650, verifie: 'distance maximale' },
  ], '$id $d m → $tranches tranches, $montant FCFA ($verifie)');
});

// ───────────── B. Attente (2 600 m, jour : base 600 au-dessus du minimum, chaque minute est visible) ─────────────
describe('EF-TAR-04 — minutes d\'attente', () => {
  lancer([
    { id: 'B1', d: 2600, a: 180, h: JOUR, tranches: 4, minutes: 0, nuit: false, montant: 600, verifie: 'dernière seconde de franchise', ano: 'ANO-EF-TAR-04' },
    { id: 'B2', d: 2600, a: 181, h: JOUR, tranches: 4, minutes: 1, nuit: false, montant: 625, verifie: '1re seconde facturée', ano: 'ANO-EF-TAR-04' },
    { id: 'B3', d: 2600, a: 240, h: JOUR, tranches: 4, minutes: 1, nuit: false, montant: 625, verifie: 'fin de la 1re minute', ano: 'ANO-EF-TAR-04' },
    { id: 'B4', d: 2600, a: 241, h: JOUR, tranches: 4, minutes: 2, nuit: false, montant: 650, verifie: 'minute entamée', ano: 'ANO-EF-TAR-04' },
    { id: 'B5', d: 2900, a: 240, h: JOUR, tranches: 4, minutes: 1, nuit: false, montant: 625, verifie: 'exemple du CdC', ano: 'ANO-EF-TAR-04' },
  ], '$id $a s → $minutes min, $montant FCFA ($verifie)');
});

// ───────────── C. Nuit [22:00 ; 06:00[ à Douala (2 600 m, 0 s : 600 de jour, 780 → 800 de nuit) ─────────────
describe('EF-TAR-06 / ENF-HOR-01 — majoration de nuit à l\'heure de Douala', () => {
  lancer([
    { id: 'C1', d: 2600, a: 0, h: AVANT_NUIT, tranches: 4, minutes: 0, nuit: false, montant: 600, verifie: '21:59:59 Douala' },
    { id: 'C2', d: 2600, a: 0, h: DEBUT_NUIT, tranches: 4, minutes: 0, nuit: true, montant: 800, verifie: '22:00:00 Douala, exemple du CdC', ano: 'ANO-EF-TAR-06' },
    { id: 'C3', d: 2600, a: 0, h: MINUIT_DOUALA, tranches: 4, minutes: 0, nuit: true, montant: 800, verifie: '00:00:00 Douala' },
    { id: 'C4', d: 2600, a: 0, h: FIN_NUIT, tranches: 4, minutes: 0, nuit: true, montant: 800, verifie: '05:59:59 Douala' },
    { id: 'C5', d: 2600, a: 0, h: MATIN, tranches: 4, minutes: 0, nuit: false, montant: 600, verifie: '06:00:00 Douala, borne exclue', ano: 'ANO-EF-TAR-06' },
    // Ajoutés après Stryker : heures où UTC et Douala sont du même côté (nuit / jour), donc sans le défaut de fuseau
    { id: 'C6', d: 2600, a: 0, h: new Date('2026-11-23T22:30:00Z'), tranches: 4, minutes: 0, nuit: true, montant: 800, verifie: '23:30 Douala (22 h 30 UTC)' },
    { id: 'C7', d: 2600, a: 0, h: new Date('2026-11-23T06:30:00Z'), tranches: 4, minutes: 0, nuit: false, montant: 600, verifie: '07:30 Douala (6 h 30 UTC)' },
  ], '$id nuit=$nuit, $montant FCFA ($verifie)');
});

// ───────────── D. Interactions : minimum, majoration de nuit, arrondi au multiple de 25 supérieur ─────────────
describe('EF-TAR-05 / 06 / 07 — sous-total, nuit, arrondi et minimum', () => {
  lancer([
    { id: 'D1', d: 2000, a: 181, h: JOUR, tranches: 2, minutes: 1, nuit: false, montant: 500, verifie: '475, le minimum joue', ano: 'ANO-EF-TAR-04' },
    { id: 'D2', d: 2000, a: 241, h: JOUR, tranches: 2, minutes: 2, nuit: false, montant: 500, verifie: '500 pile', ano: 'ANO-EF-TAR-04' },
    { id: 'D3', d: 800, a: 0, h: JOUR, tranches: 0, minutes: 0, nuit: false, montant: 500, verifie: 'exemple du CdC' },
    { id: 'D4', d: 0, a: 0, h: DEBUT_NUIT, tranches: 0, minutes: 0, nuit: true, montant: 500, verifie: '300 × 1,3 = 390, minimum', ano: 'ANO-EF-TAR-06' },
    { id: 'D5', d: 1001, a: 0, h: DEBUT_NUIT, tranches: 1, minutes: 0, nuit: true, montant: 500, verifie: '487,5 arrondi à 500', ano: 'ANO-EF-TAR-06' },
    { id: 'D6', d: 1001, a: 181, h: DEBUT_NUIT, tranches: 1, minutes: 1, nuit: true, montant: 525, verifie: '520 arrondi à 525', ano: 'ANO-EF-TAR-04+06' },
    { id: 'D7', d: 2000, a: 181, h: DEBUT_NUIT, tranches: 2, minutes: 1, nuit: true, montant: 625, verifie: '617,5 arrondi à 625', ano: 'ANO-EF-TAR-04+06' },
    { id: 'D8', d: 2000, a: 241, h: DEBUT_NUIT, tranches: 2, minutes: 2, nuit: true, montant: 650, verifie: '650 multiple exact, pas 675', ano: 'ANO-EF-TAR-04+06' },
  ], '$id $d m, $a s → $montant FCFA ($verifie)');
});

// ───────────── E. Extrêmes combinés ─────────────
describe('EF-TAR-03 à 07 — extrêmes combinés', () => {
  lancer([
    { id: 'E1', d: 30000, a: 600, h: JOUR, tranches: 58, minutes: 7, nuit: false, montant: 4825, verifie: 'max de jour', ano: 'ANO-EF-TAR-04' },
    { id: 'E2', d: 30000, a: 600, h: DEBUT_NUIT, tranches: 58, minutes: 7, nuit: true, montant: 6275, verifie: '6 272,5 arrondi à 6 275', ano: 'ANO-EF-TAR-04+06' },
  ], '$id $d m, $a s → $montant FCFA ($verifie)');
});
