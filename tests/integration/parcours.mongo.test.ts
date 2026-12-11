/**
 * Lot 4 — Intégration : un parcours complet contre le SERVEUR LANCÉ AVEC MONGODB (énoncé, lot 4).
 * Auteur : André (G03). Conception : docs/lot4/etape11-integration-mongo.md.
 *
 * Lancement : `docker compose up --build -d` (application en mode test + MongoDB 7, kit G03), puis
 *   $env:BENDSKIN_URL = "http://localhost:3000"; npx vitest run tests/integration
 * Sans BENDSKIN_URL, le test est ignoré (CI, note automatique en mémoire).
 * Pas BASE_URL : Vitest (Vite) définit déjà BASE_URL = "/", ce qui écraserait la valeur et
 * empêcherait le test d'être ignoré.
 *
 * But : vérifier que les pièces s'assemblent (HTTP réel, Next.js, MongoDB, passerelle simulée), pas
 * chercher des défauts : les valeurs évitent ceux déjà connus (attente 0, jour, 2 600,3 m, 600 FCFA).
 * Le test n'utilise que l'API (routes de l'application et routes de test /api/test/*).
 * Modèle : RA = statut de chaque étape + état final ; N = égalité ; Tol = 0.
 */
import { beforeAll, describe, expect, test } from 'vitest';

const BASE = process.env.BENDSKIN_URL;
const JOUR = '2026-11-23T09:00:00Z';                           // 10:00 à Douala
const R = 6_371_000;
const DEPART = { lat: 4.0511, lon: 9.7679 };                   // position de chf-1 (données de démonstration)
const auNord = (d: number) => ({ lat: DEPART.lat + (d / R) * (180 / Math.PI), lon: DEPART.lon });

async function http(methode: string, chemin: string, o: { corps?: unknown; jeton?: string; maintenant?: string } = {}) {
  const entetes: Record<string, string> = { 'content-type': 'application/json' };
  if (o.jeton) entetes.authorization = `Bearer ${o.jeton}`;
  if (o.maintenant) entetes['x-test-now'] = o.maintenant;
  const r = await fetch(`${BASE}${chemin}`, { method: methode, headers: entetes, body: o.corps === undefined ? undefined : JSON.stringify(o.corps) });
  const texte = await r.text();
  let donnees: any = null;
  try { donnees = texte ? JSON.parse(texte) : null; } catch { donnees = texte; }
  return { statut: r.status, donnees };
}
const connexion = async (telephone: string, motDePasse: string) =>
  (await http('POST', '/api/auth/connexion', { corps: { telephone, motDePasse } })).donnees.token as string;

describe.skipIf(!BASE)('Parcours complet contre le serveur lancé avec MongoDB', () => {
  beforeAll(async () => {
    expect((await http('POST', '/api/test/reset')).statut, 'réinitialisation').toBe(200);
    expect((await http('POST', '/api/test/passerelle', { corps: { mode: 'ok', latenceMs: 0 } })).statut, 'passerelle').toBe(200);
  });

  test('estimer, commander, attribuer, arriver, démarrer, terminer, payer, noter, puis back-office', async () => {
    const admin = await connexion('+237600000000', 'admin-bendskin-2026');
    const passager = await connexion('+237677000001', 'motdepasse-demo');
    const stats0 = (await http('GET', '/api/admin/stats', { jeton: admin })).donnees;
    const debits0 = (await http('GET', '/api/test/passerelle')).donnees.debits.length;

    // 1. Estimation (2 000 m à vol d'oiseau → 2 500 m estimés → 525 FCFA)
    const est = await http('POST', '/api/estimations', { corps: { depart: DEPART, arrivee: auNord(2000) }, maintenant: JOUR });
    expect({ statut: est.statut, distanceM: est.donnees?.distanceM, montant: est.donnees?.montant }, 'estimation')
      .toEqual({ statut: 200, distanceM: 2500, montant: 525 });

    // 2. Création, puis attribution au chauffeur le plus proche (chf-1, à la position du départ)
    const cree = await http('POST', '/api/courses', { corps: { depart: DEPART, arrivee: auNord(2600) }, jeton: passager, maintenant: JOUR });
    expect({ statut: cree.statut, etat: cree.donnees?.etat }, 'création').toEqual({ statut: 201, etat: 'DEMANDEE' });
    const id = cree.donnees.id as string;
    console.log(`[intégration] course créée : ${id}`);
    const agir = (action: string, jeton: string, corps: unknown = {}, maintenant = JOUR) =>
      http('POST', `/api/courses/${id}/${action}`, { corps, jeton, maintenant });

    expect((await agir('attribuer', passager)).statut, 'attribuer').toBe(200);
    const apresAttribution = (await http('GET', `/api/courses/${id}`, { jeton: passager })).donnees;
    expect({ etat: apresAttribution.etat, chauffeurId: apresAttribution.chauffeurId }, 'après attribution')
      .toEqual({ etat: 'ACCEPTEE', chauffeurId: 'chf-1' });
    const chauffeur = await connexion('+237699000001', 'motdepasse-demo');

    // 3. Cycle de vie jusqu'au paiement
    expect((await agir('arriver', chauffeur)).statut, 'arriver').toBe(200);
    expect((await agir('demarrer', chauffeur)).statut, 'démarrer').toBe(200);
    const fin = await agir('terminer', chauffeur, { trace: [DEPART, auNord(2600.3)], attenteSec: 0 }, '2026-11-23T09:15:00Z');
    expect(fin.statut, 'terminer').toBe(200);
    expect((await agir('payer', passager, { operateur: 'ORANGE' })).statut, 'payer').toBe(200);
    expect((await agir('noter', passager, { note: 5, commentaire: 'Parcours d\'intégration' })).statut, 'noter').toBe(200);

    // 4. Les pièces se sont assemblées : course relue, statistiques, passerelle
    const finale = (await http('GET', `/api/courses/${id}`, { jeton: passager })).donnees;
    const stats1 = (await http('GET', '/api/admin/stats', { jeton: admin })).donnees;
    const debits1 = (await http('GET', '/api/test/passerelle')).donnees.debits.length;
    const liste = (await http('GET', '/api/admin/courses?statut=PAYEE', { jeton: admin })).donnees as { id: string }[];
    expect({
      etat: finale.etat, distanceM: finale.distanceM, montant: finale.montant,
      nbCourses: stats1.nbCourses - stats0.nbCourses, chiffreAffaires: stats1.chiffreAffaires - stats0.chiffreAffaires,
      commissions: stats1.commissions - stats0.commissions, nouveauxDebits: debits1 - debits0,
      listeeParLeBackOffice: liste.some(c => c.id === id),
    }, 'état final').toEqual({
      etat: 'PAYEE', distanceM: 2600, montant: 600,
      nbCourses: 1, chiffreAffaires: 600, commissions: 90, nouveauxDebits: 1, listeeParLeBackOffice: true,
    });
  }, 60_000);
});
