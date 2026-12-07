/**
 * Lot 4 — API, comptes et authentification (F2, EF-AUT-01 à 04) et estimation (F3, EF-TAR-02, 08, 09).
 * Auteur : André (G03). Référence unique : cahier des charges v1.0, § 1.2, § 2.2, § 2.3.
 * Conception : docs/lot4/etape7-routes-restantes-api.md.
 *
 * Modèle du cours (séance 3) : DE = corps de requête (+ horloge) ; g = la route ; RA = statut et
 * contenu exigés par le CdC ; N = égalité ; Tol = 0.
 *
 * Expiration du jeton (EF-AUT-04) : doublure de l'horloge système (vi.useFakeTimers, Date seule)
 * ET en-tête X-Test-Now à la même heure, pour être indépendant de l'horloge consultée. « Pile 2 h »
 * non testé (le CdC ne dit pas si la borne est incluse).
 * Détour (EF-TAR-02) et 422 (EF-TAR-08) : points sur un méridien (longueur exacte). La limite de
 * 30 km n'est testée que hors de la zone ambiguë (distance brute ou estimée ?).
 * Étiquettes ANO- posées APRÈS exécution sur G03.
 */
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { api, DEMO, reinitialiser } from '../helpers/api';

beforeEach(reinitialiser);
afterEach(() => { vi.useRealTimers(); });

const R = 6_371_000;
const DEPART = { lat: 4.0511, lon: 9.7679 };
const auNord = (d: number) => ({ lat: DEPART.lat + (d / R) * (180 / Math.PI), lon: DEPART.lon });
const JOUR = '2026-11-23T09:00:00Z';                // 10:00 Douala
const NUIT = '2026-11-23T23:30:00Z';                // 00:30 Douala (nuit aussi en UTC : isole le paramètre)
const estimer = (corps: unknown, maintenant = JOUR) => api('POST', '/api/estimations', { corps, maintenant });

// ───────────── F2 — inscription d'un passager (EF-AUT-01) ─────────────
describe('EF-AUT-01 — inscription d\'un passager', () => {
  const NOUVEAU = { nom: 'Jean Kamga', telephone: '+237677123456', motDePasse: 'motdepasse' };

  test('valide → 201 { id }, puis connexion → 200 { token, role: passager, même id }', async () => {
    const r = await api('POST', '/api/auth/inscription', { corps: NOUVEAU });
    expect(r.statut).toBe(201);
    expect(typeof r.donnees.id).toBe('string');
    const c = await api('POST', '/api/auth/connexion', { corps: { telephone: NOUVEAU.telephone, motDePasse: NOUVEAU.motDePasse } });
    expect({ statut: c.statut, role: c.donnees.role, id: c.donnees.id, jeton: typeof c.donnees.token })
      .toEqual({ statut: 200, role: 'passager', id: r.donnees.id, jeton: 'string' });
  });

  test('trois champs invalides → 400 { erreur, erreurs } listant exactement nom, telephone, motDePasse', async () => {
    const r = await api('POST', '/api/auth/inscription', { corps: { nom: '1', telephone: '0699', motDePasse: 'court' } });
    expect(r.statut).toBe(400);
    expect(typeof r.donnees.erreur).toBe('string');
    expect(Object.keys(r.donnees.erreurs).sort()).toEqual(['motDePasse', 'nom', 'telephone']);
  });

  test.each([
    { compte: 'chauffeur chf-1', telephone: DEMO.chauffeurs[0].telephone },
    { compte: 'passager pas-1', telephone: DEMO.passagers[0].telephone },
    { compte: 'administrateur', telephone: DEMO.admin.telephone },
  ])('téléphone déjà utilisé par le $compte → 409', async ({ telephone }) => {
    expect((await api('POST', '/api/auth/inscription', { corps: { ...NOUVEAU, telephone } })).statut).toBe(409);
  });

  test('ANO-EF-AUT-01 nom accentué « Aïcha Kamga » → 201 (mêmes règles que EF-CHF-01)', async () => {
    expect((await api('POST', '/api/auth/inscription', { corps: { ...NOUVEAU, nom: 'Aïcha Kamga' } })).statut).toBe(201);
  });
});

// ───────────── F2 — connexion (EF-AUT-02) ─────────────
describe('EF-AUT-02 — connexion', () => {
  test.each([
    { compte: 'passager', telephone: DEMO.passagers[0].telephone, mdp: 'motdepasse-demo', role: 'passager', id: 'pas-1' },
    { compte: 'chauffeur', telephone: DEMO.chauffeurs[0].telephone, mdp: 'motdepasse-demo', role: 'chauffeur', id: 'chf-1' },
    { compte: 'administrateur', telephone: DEMO.admin.telephone, mdp: DEMO.admin.motDePasse, role: 'admin', id: 'admin-1' },
  ])('$compte → 200 { token, role: $role, id: $id }', async ({ telephone, mdp, role, id }) => {
    const r = await api('POST', '/api/auth/connexion', { corps: { telephone, motDePasse: mdp } });
    expect({ statut: r.statut, role: r.donnees.role, id: r.donnees.id, jeton: typeof r.donnees.token })
      .toEqual({ statut: 200, role, id, jeton: 'string' });
  });
  test.each([
    { cas: 'mauvais mot de passe', telephone: DEMO.passagers[0].telephone, mdp: 'mauvais-mdp' },
    { cas: 'téléphone inconnu', telephone: '+237677999999', mdp: 'motdepasse-demo' },
  ])('$cas → 401', async ({ telephone, mdp }) => {
    expect((await api('POST', '/api/auth/connexion', { corps: { telephone, motDePasse: mdp } })).statut).toBe(401);
  });
});

// ───────────── F2 — jeton (EF-AUT-03, 04) ─────────────
describe('EF-AUT-03 / 04 — format et expiration du jeton', () => {
  const lireCourseDemo = (jeton: string, maintenant: string, brut = false) =>
    api('GET', '/api/courses/crs-demo-1', brut ? { entetes: { authorization: jeton }, maintenant } : { jeton, maintenant });
  async function jetonEmisA(iso: string) {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(iso));
    const r = await api('POST', '/api/auth/connexion', { corps: { telephone: DEMO.passagers[0].telephone, motDePasse: 'motdepasse-demo' }, maintenant: iso });
    return r.donnees.token as string;
  }
  const a = (iso: string) => { vi.setSystemTime(new Date(iso)); return iso; };

  test('en-tête sans « Bearer » → 401', async () => {
    const jeton = await jetonEmisA(JOUR);
    expect((await lireCourseDemo(jeton, JOUR, true)).statut).toBe(401);
  });
  test('jeton émis à 10:00, utilisé à 11:59:59 (Douala) → accepté (200)', async () => {
    const jeton = await jetonEmisA(JOUR);
    expect((await lireCourseDemo(jeton, a('2026-11-23T10:59:59Z'))).statut).toBe(200);
  });
  test('ANO-EF-AUT-04 jeton émis à 10:00, utilisé à 12:00:01 (Douala) → expiré (401)', async () => {
    const jeton = await jetonEmisA(JOUR);
    expect((await lireCourseDemo(jeton, a('2026-11-23T11:00:01Z'))).statut).toBe(401);
  });
});

// ───────────── F3 — estimation par l'API (EF-TAR-02, 08, 09) ─────────────
describe('EF-TAR-09 — forme de la réponse, accessible sans connexion', () => {
  test('{ distanceM, montant, detail: { tranches, minutesAttente, nuit } }, sans jeton → 200', async () => {
    const r = await estimer({ depart: DEPART, arrivee: auNord(2000) });
    expect(r.statut).toBe(200);
    expect({
      distanceM: typeof r.donnees.distanceM, montant: typeof r.donnees.montant,
      tranches: typeof r.donnees.detail?.tranches, minutesAttente: typeof r.donnees.detail?.minutesAttente, nuit: typeof r.donnees.detail?.nuit,
    }).toEqual({ distanceM: 'number', montant: 'number', tranches: 'number', minutesAttente: 'number', nuit: 'boolean' });
  });
});

describe('EF-TAR-02 — distance estimée = arrondi au mètre de (distance × 1,25)', () => {
  test.each([
    { d: 2000, estimee: 2500, tranches: 3, montant: 525, verifie: '2 000 × 1,25 = 2 500' },
    { d: 1600.3, estimee: 2000, tranches: 2, montant: 500, verifie: '2 000,375 → 2 000' },
    { d: 1600.6, estimee: 2001, tranches: 3, montant: 525, verifie: '2 000,75 → 2 001 (arrondi, pas troncature)' },
  ])('$d m à vol d\'oiseau → $estimee m, $tranches tranches, $montant FCFA ($verifie)', async ({ d, estimee, tranches, montant }) => {
    const r = await estimer({ depart: DEPART, arrivee: auNord(d) });
    expect({ statut: r.statut, distanceM: r.donnees.distanceM, tranches: r.donnees.detail.tranches, montant: r.donnees.montant })
      .toEqual({ statut: 200, distanceM: estimee, tranches, montant });
  });
});

describe('F3 — paramètres par défaut et heure (§ 2.3)', () => {
  test('attenteSec absent → 0 minute facturée', async () => {
    expect((await estimer({ depart: DEPART, arrivee: auNord(2000) })).donnees.detail.minutesAttente).toBe(0);
  });
  test.each([
    { cas: 'heure fournie (nuit), horloge de jour', corps: { heure: NUIT }, maintenant: JOUR, nuit: true },
    { cas: 'heure absente, horloge de nuit', corps: {}, maintenant: NUIT, nuit: true },
    { cas: 'heure absente, horloge de jour', corps: {}, maintenant: JOUR, nuit: false },
  ])('$cas → nuit=$nuit', async ({ corps, maintenant, nuit }) => {
    const r = await estimer({ depart: DEPART, arrivee: auNord(2000), ...corps }, maintenant);
    expect({ statut: r.statut, nuit: r.donnees.detail.nuit }).toEqual({ statut: 200, nuit });
  });
});

describe('EF-TAR-08 — hors zone (422) et entrées invalides (400)', () => {
  test('30 001 m à vol d\'oiseau (37 501 m estimés) → 422', async () => {
    expect((await estimer({ depart: DEPART, arrivee: auNord(30001) })).statut).toBe(422);
  });
  test('23 900 m à vol d\'oiseau (29 875 m estimés) → 200, 4 650 FCFA', async () => {
    const r = await estimer({ depart: DEPART, arrivee: auNord(23900) });
    expect({ statut: r.statut, distanceM: r.donnees.distanceM, montant: r.donnees.montant }).toEqual({ statut: 200, distanceM: 29875, montant: 4650 });
  });
  test.each([
    { cas: 'latitude 95', corps: { depart: { lat: 95, lon: 9.7 }, arrivee: DEPART } },
    { cas: 'longitude 181', corps: { depart: DEPART, arrivee: { lat: 4, lon: 181 } } },
    { cas: 'départ absent', corps: { arrivee: DEPART } },
    { cas: 'attente négative', corps: { depart: DEPART, arrivee: auNord(2000), attenteSec: -1 } },
    { cas: 'attente non entière', corps: { depart: DEPART, arrivee: auNord(2000), attenteSec: 1.5 } },
  ])('$cas → 400', async ({ corps }) => {
    expect((await estimer(corps)).statut).toBe(400);
  });
});
