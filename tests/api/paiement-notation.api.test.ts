/**
 * Lot 4 — API, fin de course et paiement (F7, EF-PAI-01 à 06) et notation (F8, EF-NOT-01 et 02).
 * Auteur : André (G03). Référence unique : cahier des charges v1.0, § 2.7, § 2.8, § 2.9 (EF-ADM-02).
 * Conception : docs/lot4/etape6-paiement-notation-api.md.
 *
 * Modèle du cours (séance 3) :
 *   DE  : course amenée en ARRIVEE (tests/helpers/courses.ts), démarrée et terminée à des heures
 *         choisies, avec une trace GPS manufacturée (longueur connue)
 *   g   : routes terminer, payer, noter
 *   RA  : statut, état, distanceM, montant (EF-TAR-03 à 07), et les deltas des statistiques
 *         du back-office (EF-ADM-02 : chiffreAffaires, commissions, revenusNets)
 *   N   : égalité exacte ; Tol = 0 (mètres et FCFA entiers)
 *
 * Traces sur un méridien : la haversine y vaut exactement R·Δφ (solution manufacturée, séance 6).
 * Un test, une cause : les cas qui visent le MONTANT utilisent 2 600,3 m (arrondi et troncature
 * donnent 2 600) ; seuls F2 et F2b visent l'ARRONDI de la distance.
 * Étiquettes ANO- posées APRÈS exécution sur G03.
 * Heures de F4 / F5 choisies pour que l'heure UTC et celle de Douala soient du même côté de la
 * limite jour / nuit : on isole la règle « heure de démarrage » du défaut de fuseau (EF-TAR-06).
 * Pannes de la passerelle en détail et concurrence : lot 5 (Princesse). Ici : contrat de la route.
 */
import { beforeEach, describe, expect, test } from 'vitest';
import { api, reinitialiser } from '../helpers/api';
import { agir, amenerA, DEPART, etatDe, T0, type CourseTest } from '../helpers/courses';

beforeEach(reinitialiser);

// ───────────── Outils ─────────────
const R = 6_371_000;
/** Point à `d` mètres au nord du départ, sur le même méridien. */
const auNord = (d: number) => ({ lat: DEPART.lat + (d / R) * (180 / Math.PI), lon: DEPART.lon });
/** Trace partant du départ, faite de segments de longueurs données (en mètres). */
function trace(segments: number[]) {
  const pts = [auNord(0)]; let cumul = 0;
  for (const s of segments) { cumul += s; pts.push(auNord(cumul)); }
  return pts;
}
const JOUR = T0;                                      // 10:00 Douala
const plus = (iso: string, s: number) => new Date(new Date(iso).getTime() + s * 1000).toISOString();

/** Course démarrée à `debut` puis terminée à `fin` avec la trace et l'attente données. */
async function terminerCourse(o: { segments?: number[]; corps?: unknown; attenteSec?: number; debut?: string; fin?: string }) {
  const c = await amenerA('ARRIVEE');
  const debut = o.debut ?? JOUR;
  const d = await api('POST', `/api/courses/${c.id}/demarrer`, { jeton: c.jetons.chauffeur!, maintenant: debut });
  expect(d.statut).toBe(200);
  const corps = o.corps ?? { trace: trace(o.segments ?? [2600.3]), attenteSec: o.attenteSec ?? 0 };
  const r = await api('POST', `/api/courses/${c.id}/terminer`, { jeton: c.jetons.chauffeur!, corps, maintenant: o.fin ?? plus(debut, 900) });
  return { c, r };
}
async function lire(c: CourseTest) {
  return (await api('GET', `/api/courses/${c.id}`, { jeton: c.jetons.admin })).donnees;
}
async function stats(c: CourseTest) {
  const s = (await api('GET', '/api/admin/stats', { jeton: c.jetons.admin })).donnees;
  const chf1 = s.parChauffeur.find((x: { id: string }) => x.id === 'chf-1') ?? { nbCourses: 0, revenusNets: 0 };
  return { nbCourses: s.nbCourses, chiffreAffaires: s.chiffreAffaires, commissions: s.commissions, chf1NbCourses: chf1.nbCourses, chf1RevenusNets: chf1.revenusNets };
}
const delta = (a: Record<string, number>, b: Record<string, number>) =>
  Object.fromEntries(Object.keys(a).map(k => [k, b[k] - a[k]]));
const nbDebits = async () => ((await api('GET', '/api/test/passerelle')).donnees.debits as unknown[]).length;
const profil = async () => (await api('GET', '/api/chauffeurs/chf-1')).donnees as { nbCourses: number; disponible: boolean };
const passerelle = (mode: 'ok' | 'echec' | 'delai') => api('POST', '/api/test/passerelle', { corps: { mode, latenceMs: 0 } });

// ───────────── F7 — terminer : distance facturée et montant (EF-PAI-01, 02) ─────────────
interface CasFin { id: string; segments: number[]; attenteSec: number; debut: string; fin: string; distanceM: number; montant: number; verifie: string; ano?: string }
describe('EF-PAI-01 / 02 — terminer : distance facturée et montant', () => {
  const CAS: CasFin[] = [
    // 2 600,3 m : arrondi ET troncature donnent 2 600 → ces cas ne dépendent pas de la façon d'arrondir
    { id: 'F1', segments: [2600.3], attenteSec: 0, debut: JOUR, fin: plus(JOUR, 900), distanceM: 2600, montant: 600, verifie: 'nominal, 2 points' },
    // cas qui isolent l'arrondi de la distance (EF-PAI-01)
    { id: 'F2', segments: [1000.4, 1000.4, 1000.4], attenteSec: 0, debut: JOUR, fin: plus(JOUR, 900), distanceM: 3001, montant: 675, verifie: 'pas d\'arrondi intermédiaire (3 001,2 → 3 001, pas 3 000)', ano: 'ANO-EF-PAI-01' },
    { id: 'F2b', segments: [2600.7], attenteSec: 0, debut: JOUR, fin: plus(JOUR, 900), distanceM: 2601, montant: 600, verifie: 'arrondi au mètre, pas troncature (2 600,7 → 2 601)', ano: 'ANO-EF-PAI-01' },
    // cas qui isolent le montant (EF-PAI-02)
    { id: 'F3', segments: [2600.3], attenteSec: 240, debut: JOUR, fin: plus(JOUR, 900), distanceM: 2600, montant: 625, verifie: 'attente transmise : 1 minute facturée', ano: 'ANO-EF-PAI-02' },
    { id: 'F4', segments: [2600.3], attenteSec: 0, debut: '2026-11-23T04:30:00Z', fin: '2026-11-23T07:00:00Z', distanceM: 2600, montant: 800, verifie: 'démarrage 05:30 Douala (nuit), fin 08:00 (jour)' },
    { id: 'F5', segments: [2600.3], attenteSec: 0, debut: '2026-11-23T20:00:00Z', fin: '2026-11-23T22:30:00Z', distanceM: 2600, montant: 600, verifie: 'démarrage 21:00 Douala (jour), fin 23:30 (nuit)' },
  ];
  const verifier = async (k: CasFin) => {
    const { c, r } = await terminerCourse(k);
    const course = await lire(c);
    expect({ statut: r.statut, etat: course.etat, distanceM: course.distanceM, montant: course.montant })
      .toEqual({ statut: 200, etat: 'TERMINEE', distanceM: k.distanceM, montant: k.montant });
  };
  const titre = '$id $verifie → $distanceM m, $montant FCFA';
  test.each(CAS.filter(c => !c.ano))(titre, verifier);
  for (const e of new Set(CAS.filter(c => c.ano).map(c => c.ano!))) test.each(CAS.filter(c => c.ano === e))(`${e} ${titre}`, verifier);

  test.each([
    { id: 'F6', corps: { trace: [auNord(0)], attenteSec: 0 }, verifie: 'un seul point' },
    { id: 'F7', corps: { attenteSec: 0 }, verifie: 'trace absente' },
  ])('$id trace invalide ($verifie) → refus (400 ou 422), course EN_COURS', async ({ corps }) => {
    const { c, r } = await terminerCourse({ corps });
    expect([400, 422]).toContain(r.statut);     // code non précisé par EF-PAI-01 : on exige un refus
    expect(await etatDe(c)).toBe('EN_COURS');
  });
});

// ───────────── F7 — payer (EF-PAI-03 à 06) ─────────────
describe('EF-PAI-03 — opérateur', () => {
  test.each([
    { operateur: 'WAVE' }, { operateur: 'orange' }, { operateur: undefined },
  ])('opérateur $operateur → 400, course TERMINEE, aucun débit', async ({ operateur }) => {
    const c = await amenerA('TERMINEE');
    const avant = await nbDebits();
    const r = await agir(c, 'payer', c.jetons.passager, operateur === undefined ? {} : { operateur });
    expect({ statut: r.statut, etat: await etatDe(c), nouveauxDebits: (await nbDebits()) - avant })
      .toEqual({ statut: 400, etat: 'TERMINEE', nouveauxDebits: 0 });
  });
  test('MTN accepté → 200, PAYEE', async () => {
    const c = await amenerA('TERMINEE');
    const r = await agir(c, 'payer', c.jetons.passager, { operateur: 'MTN' });
    expect({ statut: r.statut, etat: await etatDe(c) }).toEqual({ statut: 200, etat: 'PAYEE' });
  });
});

describe('EF-PAI-05 — succès : écritures, commission, chauffeur', () => {
  test('ORANGE, 600 FCFA : +600 CA, +90 commission, +510 nets chf-1, 1 débit de 600, chf-1 +1 course et disponible', async () => {
    const c = await amenerA('TERMINEE');
    expect((await lire(c)).montant).toBe(600);                          // précondition
    const [s0, d0, p0] = [await stats(c), await nbDebits(), await profil()];
    const r = await agir(c, 'payer', c.jetons.passager, { operateur: 'ORANGE' });
    const [s1, p1] = [await stats(c), await profil()];
    const debits = (await api('GET', '/api/test/passerelle')).donnees.debits as { montant: number }[];
    expect({
      statut: r.statut, etat: await etatDe(c), stats: delta(s0, s1),
      nouveauxDebits: debits.length - d0, montantDebite: debits.at(-1)?.montant,
      chf1Courses: p1.nbCourses - p0.nbCourses, chf1Disponible: p1.disponible,
    }).toEqual({
      statut: 200, etat: 'PAYEE',
      stats: { nbCourses: 1, chiffreAffaires: 600, commissions: 90, chf1NbCourses: 1, chf1RevenusNets: 510 },
      nouveauxDebits: 1, montantDebite: 600, chf1Courses: 1, chf1Disponible: true,
    });
  });

  // Commission = 15 % arrondi au FCFA le plus proche, moitié exacte au supérieur (CdC § 1.2, exemples § 2.7)
  interface CasCom { id: string; segments: number[]; debut: string; montant: number; commission: number; verifie: string; ano?: string }
  const COMMISSIONS: CasCom[] = [
    { id: 'P4a', segments: [2400.3], debut: JOUR, montant: 525, commission: 79, verifie: '78,75 → 79 (exemple du CdC)', ano: 'ANO-EF-PAI-05' },
    { id: 'P4b', segments: [2600.3], debut: JOUR, montant: 600, commission: 90, verifie: '90 exact (exemple du CdC)' },
    { id: 'P4c', segments: [3800.3], debut: JOUR, montant: 750, commission: 113, verifie: '112,5 → 113 (moitié exacte au supérieur)', ano: 'ANO-EF-PAI-05' },
    { id: 'P4d', segments: [2600.3], debut: '2026-11-23T04:30:00Z', montant: 800, commission: 120, verifie: 'nuit : 120 exact' },
  ];
  const verifierCommission = async ({ segments, debut, montant, commission }: CasCom) => {
    const { c } = await terminerCourse({ segments, debut, fin: plus(debut, 900) });
    expect((await lire(c)).montant).toBe(montant);                      // précondition
    const s0 = await stats(c);
    expect((await agir(c, 'payer', c.jetons.passager)).statut).toBe(200);
    const d = delta(s0, await stats(c));
    expect({ commissions: d.commissions, chf1RevenusNets: d.chf1RevenusNets, chiffreAffaires: d.chiffreAffaires })
      .toEqual({ commissions: commission, chf1RevenusNets: montant - commission, chiffreAffaires: montant });
  };
  const titreCom = '$id montant $montant → commission $commission ($verifie)';
  test.each(COMMISSIONS.filter(c => !c.ano))(titreCom, verifierCommission);
  test.each(COMMISSIONS.filter(c => c.ano))(`ANO-EF-PAI-05 ${titreCom}`, verifierCommission);
});

describe('EF-PAI-06 — refus et délai de l\'opérateur (contrat de la route ; détail : lot 5)', () => {
  test.each([
    { mode: 'echec' as const, statut: 502, dernier: 'ECHEC' },
    { mode: 'delai' as const, statut: 504, dernier: 'DELAI' },
  ])('passerelle $mode → $statut, course TERMINEE, dernierPaiement $dernier, aucune écriture', async ({ mode, statut, dernier }) => {
    const c = await amenerA('TERMINEE');
    await passerelle(mode);
    const s0 = await stats(c);
    const r = await agir(c, 'payer', c.jetons.passager);
    const course = await lire(c);
    expect({ statut: r.statut, etat: course.etat, dernierPaiement: course.dernierPaiement, stats: delta(s0, await stats(c)) })
      .toEqual({ statut, etat: 'TERMINEE', dernierPaiement: dernier, stats: { nbCourses: 0, chiffreAffaires: 0, commissions: 0, chf1NbCourses: 0, chf1RevenusNets: 0 } });
  });
});

// ───────────── F8 — notation (EF-NOT-01, 02) ─────────────
describe('EF-NOT-01 — valeurs de la note et du commentaire', () => {
  test.each([
    { corps: { note: 1 }, statut: 200, verifie: 'borne basse' },
    { corps: { note: 5 }, statut: 200, verifie: 'borne haute' },
    { corps: { note: 4, commentaire: 'a'.repeat(280) }, statut: 200, verifie: 'commentaire de 280 caractères' },
    { corps: { note: 0 }, statut: 400, verifie: 'sous la borne' },
    { corps: { note: 6 }, statut: 400, verifie: 'au-dessus de la borne' },
    { corps: { note: 4.5 }, statut: 400, verifie: 'non entière' },
    { corps: { note: '5' }, statut: 400, verifie: 'texte' },
    { corps: {}, statut: 400, verifie: 'absente' },
    { corps: { note: 4, commentaire: 'a'.repeat(281) }, statut: 400, verifie: 'commentaire de 281 caractères' },
  ])('note $corps.note ($verifie) → $statut', async ({ corps, statut }) => {
    const c = await amenerA('PAYEE');
    const r = await agir(c, 'noter', c.jetons.passager, corps);
    expect({ statut: r.statut, etat: await etatDe(c) }).toEqual({ statut, etat: 'PAYEE' });
    // Une notation refusée (400) ne doit pas consommer le droit de noter
    if (statut === 400) expect((await agir(c, 'noter', c.jetons.passager, { note: 5 })).statut).toBe(200);
  });

  test('une seule notation par course : la seconde → 409', async () => {
    const c = await amenerA('PAYEE');
    expect((await agir(c, 'noter', c.jetons.passager, { note: 5 })).statut).toBe(200);
    expect((await agir(c, 'noter', c.jetons.passager, { note: 4 })).statut).toBe(409);
  });
});

describe('EF-NOT-02 — la note du chauffeur est la moyenne de TOUTES ses notes (observée par l\'éligibilité)', () => {
  // chf-1 : 12 notes, total 55. +2 notes de 1 → 57/14 ≈ 4,07 (éligible) ; +3 → 58/15 ≈ 3,87 (non éligible).
  async function coursePayeeEtNotee(note: number) {
    const c = await amenerA('PAYEE');
    expect(c.chauffeurId).toBe('chf-1');
    expect((await agir(c, 'noter', c.jetons.passager, { note })).statut).toBe(200);
  }
  async function attribution() {
    const c = await amenerA('DEMANDEE');
    const r = await agir(c, 'attribuer', c.jetons.passager);
    return { statut: r.statut, chauffeurId: (await lire(c)).chauffeurId };
  }
  test('après 2 notes de 1 : moyenne 4,07, chf-1 encore attribué', async () => {
    for (let i = 0; i < 2; i++) await coursePayeeEtNotee(1);
    expect(await attribution()).toEqual({ statut: 200, chauffeurId: 'chf-1' });
  });
  test('après 3 notes de 1 : moyenne 3,87, chf-1 non éligible → 409', async () => {
    for (let i = 0; i < 3; i++) await coursePayeeEtNotee(1);
    expect(await attribution()).toEqual({ statut: 409, chauffeurId: null });
  });
});
