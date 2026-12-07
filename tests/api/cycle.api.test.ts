/**
 * Lot 4 — API, cycle de vie d'une course (F5) et droits d'accès (EF-AUT-03, EF-CYC-01, EF-CYC-02).
 * Auteur : André (G03). Référence unique : cahier des charges v1.0, § 2.5 et § 4.
 * Conception : docs/lot4/etape4-cycle-api.md.
 *
 * Modèle du cours (séance 3), commun à tous les cas :
 *   DE  : une course amenée dans un état par les vraies routes (tests/helpers/courses.ts),
 *         un acteur (jeton), une action avec un corps valide
 *   g   : la route POST /api/courses/:id/:action (ou GET /api/courses/:id)
 *   RA  : le statut HTTP ET l'état de la course relu ensuite (GET admin)
 *   N   : égalité du couple { statut, état } ; Tol = 0
 *
 * Trois choix pour qu'un refus ne puisse venir QUE de ce qu'on teste :
 *   1. une action interdite est appelée par l'acteur qui aurait le droit de la faire → 409 attendu ;
 *   2. le corps est toujours valide (CORPS) → jamais un 400 à la place d'un 409 ;
 *   3. après chaque refus, l'état relu doit être inchangé.
 * Cas ambigus (aucun chauffeur assigné en DEMANDEE) : refus attendu, 403 ou 409, état inchangé.
 */
import { beforeEach, describe, expect, test } from 'vitest';
import { api, reinitialiser } from '../helpers/api';
import { agir, amenerA, ARRIVEE, DEPART, etatDe, T0, type Action, type CourseTest, type Etat } from '../helpers/courses';

beforeEach(reinitialiser);

type Acteur = 'passager' | 'chauffeur';
const jetonLegitime = (c: CourseTest, a: Acteur) =>
  a === 'passager' ? c.jetons.passager : (c.jetons.chauffeur ?? c.jetons.chauffeurCandidat);

// Lignes de la matrice : l'annulation est séparée selon l'acteur (F6, règle R5).
const LIGNES: { action: Action; acteur: Acteur; libelle: string }[] = [
  { action: 'attribuer', acteur: 'passager', libelle: 'attribuer' },
  { action: 'arriver', acteur: 'chauffeur', libelle: 'arriver' },
  { action: 'demarrer', acteur: 'chauffeur', libelle: 'demarrer' },
  { action: 'terminer', acteur: 'chauffeur', libelle: 'terminer' },
  { action: 'payer', acteur: 'passager', libelle: 'payer' },
  { action: 'annuler', acteur: 'passager', libelle: 'annuler (passager)' },
  { action: 'annuler', acteur: 'chauffeur', libelle: 'annuler (chauffeur)' },
  { action: 'noter', acteur: 'passager', libelle: 'noter' },
];

// Transitions PERMISES (CdC § 2.5) : « état|libellé » → état d'arrivée. Tout le reste est refusé.
const PERMISES: Record<string, Etat> = {
  'DEMANDEE|attribuer': 'ACCEPTEE',
  'DEMANDEE|annuler (passager)': 'ANNULEE',
  'ACCEPTEE|arriver': 'ARRIVEE',
  'ACCEPTEE|annuler (passager)': 'ANNULEE',
  'ACCEPTEE|annuler (chauffeur)': 'ANNULEE',
  'ARRIVEE|demarrer': 'EN_COURS',
  'ARRIVEE|annuler (passager)': 'ANNULEE',
  'ARRIVEE|annuler (chauffeur)': 'ANNULEE',
  'EN_COURS|terminer': 'TERMINEE',
  'TERMINEE|payer': 'PAYEE',
  'PAYEE|noter': 'PAYEE',
};
// En DEMANDEE, aucun chauffeur n'est assigné : 403 et 409 se défendent tous deux (non tranché par le CdC).
const AMBIGUES = new Set(['DEMANDEE|arriver', 'DEMANDEE|demarrer', 'DEMANDEE|terminer', 'DEMANDEE|annuler (chauffeur)']);

const ETATS: Etat[] = ['DEMANDEE', 'ACCEPTEE', 'ARRIVEE', 'EN_COURS', 'TERMINEE', 'PAYEE', 'ANNULEE'];
const MATRICE = ETATS.flatMap(etat => LIGNES.map(l => {
  const cle = `${etat}|${l.libelle}`;
  const verdict = PERMISES[cle] ? `permise → ${PERMISES[cle]}` : AMBIGUES.has(cle) ? 'refusée (403 ou 409)' : 'refusée (409)';
  return { etat, ...l, cle, verdict };
}));

// Étiquettes ANO- : posées APRÈS exécution sur G03, jamais déduites du code.
const ANO_MATRICE: Record<string, string> = { 'ANNULEE|demarrer': 'ANO-EF-CYC-01' };

// ───────────── 1. Matrice état × action (7 états × 8 lignes = 56 cases) ─────────────
describe('F5 — matrice état × action (EF-CYC-01)', () => {
  const verifierCase = async ({ etat, action, acteur, cle }: (typeof MATRICE)[number]) => {
    const c = await amenerA(etat);
    const r = await agir(c, action, jetonLegitime(c, acteur));
    const apres = await etatDe(c);
    if (PERMISES[cle]) {
      expect({ statut: r.statut, etat: apres }).toEqual({ statut: 200, etat: PERMISES[cle] });
    } else if (AMBIGUES.has(cle)) {
      expect([403, 409]).toContain(r.statut);
      expect(apres).toBe(etat);
    } else {
      expect({ statut: r.statut, etat: apres }).toEqual({ statut: 409, etat });
    }
  };
  test.each(MATRICE.filter(m => !ANO_MATRICE[m.cle]))('$etat × $libelle : $verdict', verifierCase);
  test.each(MATRICE.filter(m => ANO_MATRICE[m.cle]))('ANO-EF-CYC-01 $etat × $libelle : $verdict', verifierCase);
});

// ───────────── 2. État transitoire PAIEMENT_EN_COURS (injection de latence) ─────────────
// La passerelle simulée répond en 100 ms (délai max des tests : 200 ms). Pendant ce temps, la course
// doit être en PAIEMENT_EN_COURS et toute autre action refusée (409). À la fin : PAYEE, un seul débit.
const attendre = (ms: number) => new Promise(r => setTimeout(r, ms));
const nbDebits = async () => ((await api('GET', '/api/test/passerelle')).donnees.debits as unknown[]).length;
/** Interroge l'état toutes les 5 ms (au plus `maxMs`) jusqu'à voir `voulu` ; renvoie le dernier état lu. */
async function attendreEtat(c: CourseTest, voulu: string, maxMs = 80): Promise<string> {
  let e = await etatDe(c);
  for (let t = 0; e !== voulu && t < maxMs; t += 5) { await attendre(5); e = await etatDe(c); }
  return e;
}
describe('F5 — état transitoire PAIEMENT_EN_COURS', () => {
  // Latence 100 ms, délai max des tests 200 ms (PASSERELLE_TIMEOUT_MS) : 100 ms de marge contre un 504 parasite.
  test.each(LIGNES)('PAIEMENT_EN_COURS × $libelle : refusée (409), paiement en cours non perturbé', async ({ action, acteur }) => {
    await api('POST', '/api/test/passerelle', { corps: { mode: 'ok', latenceMs: 100 } });
    const c = await amenerA('TERMINEE');
    const avant = await nbDebits();
    const paiement = agir(c, 'payer', c.jetons.passager);          // lancé, pas attendu
    expect(await attendreEtat(c, 'PAIEMENT_EN_COURS')).toBe('PAIEMENT_EN_COURS');   // précondition (CdC § 2.5)
    const r = await agir(c, action, jetonLegitime(c, acteur));
    const p = await paiement;
    // Les débits de la passerelle ne portent pas l'identifiant de la course : on compte avant / après.
    expect({ statut: r.statut, paiement: p.statut, etatFinal: await etatDe(c), nouveauxDebits: (await nbDebits()) - avant })
      .toEqual({ statut: 409, paiement: 200, etatFinal: 'PAYEE', nouveauxDebits: 1 });
  });
});

// ───────────── 3. Acteurs non autorisés sur chaque transition permise (EF-AUT-03) ─────────────
// 403 : rôle ou propriétaire incorrect ; 401 : jeton absent ou invalide. État inchangé dans tous les cas.
type Intrus = 'autre passager' | 'autre chauffeur' | 'administrateur' | 'passager de la course'
  | 'chauffeur assigné' | 'chauffeur non assigné' | 'sans jeton' | 'jeton invalide';
const jetonIntrus = (c: CourseTest, i: Intrus): string | undefined => ({
  'autre passager': c.jetons.autrePassager,
  'autre chauffeur': c.jetons.autreChauffeur,
  'administrateur': c.jetons.admin,
  'passager de la course': c.jetons.passager,
  'chauffeur assigné': c.jetons.chauffeur ?? undefined,
  'chauffeur non assigné': c.jetons.chauffeurCandidat,
  'sans jeton': undefined,
  'jeton invalide': 'jeton-invalide',
}[i]);
const COMMUNS: Intrus[] = ['autre passager', 'autre chauffeur', 'administrateur', 'sans jeton', 'jeton invalide'];
const TRANSITIONS: { etat: Etat; action: Action; intrus: Intrus[] }[] = [
  { etat: 'DEMANDEE', action: 'attribuer', intrus: [...COMMUNS, 'chauffeur non assigné'] },
  { etat: 'DEMANDEE', action: 'annuler', intrus: [...COMMUNS, 'chauffeur non assigné'] },
  { etat: 'ACCEPTEE', action: 'arriver', intrus: [...COMMUNS, 'passager de la course'] },
  { etat: 'ACCEPTEE', action: 'annuler', intrus: COMMUNS },
  { etat: 'ARRIVEE', action: 'demarrer', intrus: [...COMMUNS, 'passager de la course'] },
  { etat: 'ARRIVEE', action: 'annuler', intrus: COMMUNS },
  { etat: 'EN_COURS', action: 'terminer', intrus: [...COMMUNS, 'passager de la course'] },
  { etat: 'TERMINEE', action: 'payer', intrus: [...COMMUNS, 'chauffeur assigné'] },
  { etat: 'PAYEE', action: 'noter', intrus: [...COMMUNS, 'chauffeur assigné'] },
];
const ACTEURS = TRANSITIONS.flatMap(t => t.intrus.map(i => ({
  ...t, qui: i, statut: i === 'sans jeton' || i === 'jeton invalide' ? 401 : 403,
})));
describe('EF-AUT-03 — acteurs non autorisés sur les transitions permises', () => {
  test.each(ACTEURS)('$etat × $action par $qui → $statut, état inchangé', async ({ etat, action, qui, statut }) => {
    const c = await amenerA(etat);
    const r = await agir(c, action, jetonIntrus(c, qui));
    expect({ statut: r.statut, etat: await etatDe(c) }).toEqual({ statut, etat });
  });
});

// ───────────── 4. Lecture d'une course : GET /api/courses/:id (EF-CYC-02) ─────────────
describe('EF-CYC-02 — qui peut lire une course', () => {
  const LECTEURS = [
    { qui: 'passager de la course', statut: 200 },
    { qui: 'chauffeur assigné', statut: 200 },
    { qui: 'administrateur', statut: 200 },
    { qui: 'autre passager', statut: 403, ano: 'ANO-EF-CYC-02' },
    { qui: 'autre chauffeur', statut: 403, ano: 'ANO-EF-CYC-02' },
    { qui: 'sans jeton', statut: 401 },
    { qui: 'jeton invalide', statut: 401 },
  ] as { qui: Intrus; statut: number; ano?: string }[];
  const lire = async ({ qui, statut }: (typeof LECTEURS)[number]) => {
    const c = await amenerA('ACCEPTEE');
    const r = await api('GET', `/api/courses/${c.id}`, { jeton: jetonIntrus(c, qui) });
    expect(r.statut).toBe(statut);
    if (statut === 200) expect({ id: r.donnees.id, etat: r.donnees.etat }).toEqual({ id: c.id, etat: 'ACCEPTEE' });
  };
  test.each(LECTEURS.filter(l => !l.ano))('course ACCEPTEE lue par $qui → $statut', lire);
  test.each(LECTEURS.filter(l => l.ano))('ANO-EF-CYC-02 course ACCEPTEE lue par $qui → $statut', lire);
  test('course inexistante, lue par l\'administrateur → 404', async () => {
    const c = await amenerA('DEMANDEE');
    expect((await api('GET', '/api/courses/course-inexistante', { jeton: c.jetons.admin })).statut).toBe(404);
  });
});

// ───────────── 5. Création d'une course : POST /api/courses (passager seulement) ─────────────
describe('F5 — créer une course', () => {
  test.each([
    { qui: 'passager', statut: 201 },
    { qui: 'chauffeur', statut: 403 },
    { qui: 'administrateur', statut: 403 },
    { qui: 'sans jeton', statut: 401 },
  ])('création par $qui → $statut', async ({ qui, statut }) => {
    const c = await amenerA('DEMANDEE');
    const jeton = { passager: c.jetons.autrePassager, chauffeur: c.jetons.chauffeurCandidat, administrateur: c.jetons.admin, 'sans jeton': undefined }[qui];
    const r = await api('POST', '/api/courses', { corps: { depart: DEPART, arrivee: ARRIVEE }, jeton, maintenant: T0 });
    expect(r.statut).toBe(statut);
    if (statut === 201) expect(r.donnees.etat).toBe('DEMANDEE');
  });
});
