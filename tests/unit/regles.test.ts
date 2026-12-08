/**
 * Lot 3 — Tests unitaires des règles métier (src/domain/regles.ts) :
 * transitions F5, annulation F6 (R1 à R5), suspension, commission F7, moyenne des notes F8.
 * Auteur : André (G03). Référence unique : cahier des charges v1.0, § 1.2, § 2.5 à 2.8.
 * Conception : docs/lot3/etape9-regles-unitaires.md.
 *
 * Modèle du cours (séance 3) : DE = arguments de la fonction ; g = la fonction ; RA = valeur tirée
 * du CdC ; N = égalité (Tol = 0), sauf noteMoyenne : |y − RA| / |RA| ≤ 1e-12 (flottants, séance 2).
 * Étiquettes ANO- posées APRÈS exécution sur G03.
 */
import { describe, expect, test } from 'vitest';
import { commission, decisionAnnulation, doitEtreSuspendu, etatCible, noteMoyenne, transitionAutorisee } from '@/domain/regles';
import type { EtatCourse } from '@/domain/modeles';

type ActionF5 = Parameters<typeof transitionAutorisee>[0];
const ETATS: EtatCourse[] = ['DEMANDEE', 'ACCEPTEE', 'ARRIVEE', 'EN_COURS', 'TERMINEE', 'PAIEMENT_EN_COURS', 'PAYEE', 'ANNULEE'];

/** Lance les cas conformes sous `titre`, et chaque groupe d'anomalies sous « ANO-… titre ». */
function lancer<C extends { ano?: string }>(cas: C[], titre: string, verifier: (c: C) => void) {
  const conformes = cas.filter(c => !c.ano);
  if (conformes.length) test.each(conformes)(titre, verifier);
  for (const e of new Set(cas.filter(c => c.ano).map(c => c.ano as string))) {
    test.each(cas.filter(c => c.ano === e))(`${e} ${titre}`, verifier);
  }
}

// ───────────── F5 — transitions (CdC § 2.5) ─────────────
const PERMIS: Record<ActionF5, EtatCourse[]> = {
  attribuer: ['DEMANDEE'],
  arriver: ['ACCEPTEE'],
  demarrer: ['ARRIVEE'],
  terminer: ['EN_COURS'],
  payer: ['TERMINEE'],
  annuler: ['DEMANDEE', 'ACCEPTEE', 'ARRIVEE'],
};
// Posée après exécution sur G03 (même défaut qu'à l'API : tests/api/cycle.api.test.ts).
const ANO_TRANSITIONS: Record<string, string> = { 'demarrer|ANNULEE': 'ANO-EF-CYC-01' };

describe('F5 — transitionAutorisee : 6 actions × 8 états', () => {
  const CAS = (Object.keys(PERMIS) as ActionF5[]).flatMap(action => ETATS.map(etat => ({
    action, etat, permise: PERMIS[action].includes(etat), ano: ANO_TRANSITIONS[`${action}|${etat}`],
  })));
  lancer(CAS, '$action en $etat → permise=$permise', ({ action, etat, permise }) => {
    expect(transitionAutorisee(action, etat)).toBe(permise);
  });
});

describe('F5 — etatCible', () => {
  test.each([
    { action: 'attribuer', cible: 'ACCEPTEE' }, { action: 'arriver', cible: 'ARRIVEE' },
    { action: 'demarrer', cible: 'EN_COURS' }, { action: 'terminer', cible: 'TERMINEE' },
    { action: 'annuler', cible: 'ANNULEE' },
  ] as { action: ActionF5; cible: EtatCourse }[])('$action → $cible', ({ action, cible }) => {
    expect(etatCible(action)).toBe(cible);
  });
});

// ───────────── F6 — décision d'annulation (CdC § 2.6, table R1 à R5) ─────────────
interface CasAnnul { id: string; par: 'passager' | 'chauffeur'; etat: EtatCourse; s: number | null; frais: number; avertissement: boolean; ano?: string }
describe('F6 — decisionAnnulation (R1 à R5)', () => {
  lancer<CasAnnul>([
    { id: 'R1', par: 'passager', etat: 'DEMANDEE', s: null, frais: 0, avertissement: false },
    { id: 'R2a', par: 'passager', etat: 'ACCEPTEE', s: 0, frais: 0, avertissement: false },
    { id: 'R2b', par: 'passager', etat: 'ACCEPTEE', s: 119, frais: 0, avertissement: false },
    { id: 'R3a', par: 'passager', etat: 'ACCEPTEE', s: 120, frais: 200, avertissement: false },
    { id: 'R3b', par: 'passager', etat: 'ACCEPTEE', s: 121, frais: 200, avertissement: false },
    { id: 'R4a', par: 'passager', etat: 'ARRIVEE', s: 0, frais: 300, avertissement: false, ano: 'ANO-F6-R4' },
    { id: 'R4b', par: 'passager', etat: 'ARRIVEE', s: 600, frais: 300, avertissement: false, ano: 'ANO-F6-R4' },
    { id: 'R5a', par: 'chauffeur', etat: 'ACCEPTEE', s: 10, frais: 0, avertissement: true },
    { id: 'R5b', par: 'chauffeur', etat: 'ACCEPTEE', s: 300, frais: 0, avertissement: true },
    { id: 'R5c', par: 'chauffeur', etat: 'ARRIVEE', s: 600, frais: 0, avertissement: true },
  ], '$id $par en $etat à $s s → frais $frais, avertissement $avertissement', ({ par, etat, s, frais, avertissement }) => {
    const d = decisionAnnulation(par, etat, s);
    expect({ frais: d.fraisPassager, avertissement: d.avertissementChauffeur }).toEqual({ frais, avertissement });
  });
});

describe('F6 R5 — suspension à 3 avertissements', () => {
  test.each([
    { n: 0, suspendu: false }, { n: 2, suspendu: false }, { n: 3, suspendu: true },
  ])('$n avertissement(s) → suspendu=$suspendu', ({ n, suspendu }) => {
    expect(doitEtreSuspendu(n)).toBe(suspendu);
  });
});

// ───────────── F7 — commission : 15 %, arrondi au FCFA le plus proche, moitié au supérieur ─────────────
describe('EF-PAI-05 — commission', () => {
  lancer([
    { montant: 500, attendu: 75, verifie: 'exact' },
    { montant: 525, attendu: 79, verifie: '78,75 (exemple du CdC)', ano: 'ANO-EF-PAI-05' },
    { montant: 550, attendu: 83, verifie: '82,5 : moitié au supérieur (exemple du CdC)', ano: 'ANO-EF-PAI-05' },
    { montant: 600, attendu: 90, verifie: 'exact (exemple du CdC)' },
    { montant: 625, attendu: 94, verifie: '93,75', ano: 'ANO-EF-PAI-05' },
    { montant: 675, attendu: 101, verifie: '101,25 : arrondi vers le bas' },
    { montant: 750, attendu: 113, verifie: '112,5 : moitié au supérieur', ano: 'ANO-EF-PAI-05' },
    { montant: 800, attendu: 120, verifie: 'exact' },
  ], '$montant → $attendu ($verifie)', ({ montant, attendu }) => {
    expect(commission(montant)).toBe(attendu);
  });
});

// ───────────── F8 — moyenne des notes (EF-NOT-02) ─────────────
describe('EF-NOT-02 — noteMoyenne', () => {
  test('aucune note → aucune moyenne (null ou undefined)', () => {
    expect(noteMoyenne({ notes: [] }) ?? null).toBeNull();
  });
  test.each([
    { notes: [5, 3], attendu: 4 },
    { notes: [4, 4, 4, 3], attendu: 3.75 },
    { notes: [5, 4, 5], attendu: 14 / 3 },
    { notes: [5, 4, 5, 4, 5, 4, 5, 5, 4, 5, 4, 5], attendu: 55 / 12 },
  ])('$notes → $attendu (tolérance relative 1e-12)', ({ notes, attendu }) => {
    const y = noteMoyenne({ notes }) as number;
    expect(Math.abs(y - attendu) / attendu).toBeLessThanOrEqual(1e-12);
  });
});
