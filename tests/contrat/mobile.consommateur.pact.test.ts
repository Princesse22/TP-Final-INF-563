/**
 * Lot 4 — Contrat Pact écrit du côté de la future application mobile (consommateur), sur
 * POST /api/estimations et GET /api/courses/:id (énoncé, lot 4).
 * Auteur : André (G03). Conception : docs/lot4/etape12-pact.md.
 *
 * Pact lance un faux fournisseur qui répond exactement ce que le mobile attend ; le client mobile
 * (clientMobile.ts) est exécuté contre lui ; le contrat est écrit dans pacts/BendSkinMobile-BendSkinAPI.json.
 * Correspondances par type (MatchersV3) : le contrat fixe la FORME des réponses (CdC § 4, EF-TAR-09,
 * EF-CYC-02, format des erreurs), pas des valeurs précises.
 */
import path from 'node:path';
import { describe, expect, test } from 'vitest';
import { estimer, suivreCourse } from './clientMobile';

// Pact est ajouté par le lot 4 et absent du package.json fourni avec le sujet. Sans lui, un import
// statique empêcherait le fichier de se charger : échec sur une version conforme, donc faux positif.
// Le fichier est alors ignoré ; toute autre erreur de chargement de Pact reste visible.
const pactLib = await import('@pact-foundation/pact').catch((e: Error & { code?: string }) => {
  if (e.code === 'ERR_MODULE_NOT_FOUND' || /Cannot find (package|module)/.test(e.message)) return null;
  throw e;
});

describe.skipIf(!pactLib)('Contrat BendSkinMobile → BendSkinAPI', () => {
  if (!pactLib) return;
  const { boolean, integer, like, regex } = pactLib.MatchersV3;
  const ETATS = 'DEMANDEE|ACCEPTEE|ARRIVEE|EN_COURS|TERMINEE|PAIEMENT_EN_COURS|PAYEE|ANNULEE';
  const JSON_CT = { 'Content-Type': regex('application/json.*', 'application/json') };
  const JETON = regex('Bearer .+', 'Bearer jeton-exemple');

  const pact = new pactLib.PactV3({
    consumer: 'BendSkinMobile',
    provider: 'BendSkinAPI',
    dir: path.resolve(process.cwd(), 'pacts'),
    logLevel: 'warn',
  });

  const DEPART = { lat: 4.0511, lon: 9.7679 };
  const ARRIVEE = { lat: 4.069, lon: 9.7679 };

  test('POST /api/estimations : 200 { distanceM, montant, detail }', async () => {
    pact
      .uponReceiving('une demande d\'estimation entre deux points de Douala')
      .withRequest({ method: 'POST', path: '/api/estimations', headers: { 'Content-Type': 'application/json' }, body: { depart: DEPART, arrivee: ARRIVEE } })
      .willRespondWith({
        status: 200, headers: JSON_CT,
        body: { distanceM: integer(2500), montant: integer(525), detail: { tranches: integer(3), minutesAttente: integer(0), nuit: boolean(false) } },
      });
    await pact.executeTest(async (serveur) => {
      const r = await estimer(serveur.url, DEPART, ARRIVEE);
      expect(r.ok).toBe(true);
      if (r.ok) expect(typeof r.valeur.montant === 'number' && typeof r.valeur.detail.nuit === 'boolean').toBe(true);
    });
  });

  test('GET /api/courses/:id par son passager : 200 { id, etat, chauffeurId, montant }', async () => {
    pact
      .given('la course crs-demo-1 existe et appartient au passager connecté')
      .uponReceiving('la lecture de sa course par le passager')
      .withRequest({ method: 'GET', path: '/api/courses/crs-demo-1', headers: { Authorization: JETON } })
      .willRespondWith({
        status: 200, headers: JSON_CT,
        body: { id: 'crs-demo-1', etat: regex(ETATS, 'PAYEE'), chauffeurId: like('chf-1'), montant: integer(600) },
      });
    await pact.executeTest(async (serveur) => {
      const r = await suivreCourse(serveur.url, 'crs-demo-1', 'jeton-exemple');
      expect(r.ok && r.valeur.id === 'crs-demo-1' && ETATS.split('|').includes(r.valeur.etat)).toBe(true);
    });
  });

  test('GET /api/courses/:id sans jeton : 401 { erreur }', async () => {
    pact
      .given('la course crs-demo-1 existe et appartient au passager connecté')
      .uponReceiving('la lecture d\'une course sans jeton')
      .withRequest({ method: 'GET', path: '/api/courses/crs-demo-1' })
      .willRespondWith({ status: 401, headers: JSON_CT, body: { erreur: like('non authentifié') } });
    await pact.executeTest(async (serveur) => {
      const r = await suivreCourse(serveur.url, 'crs-demo-1');
      expect(r.ok ? 0 : r.statut).toBe(401);
    });
  });

  test('GET /api/courses/:id inconnue (administrateur) : 404 { erreur }', async () => {
    pact
      .given('aucune course course-inexistante')
      .uponReceiving('la lecture d\'une course inexistante par l\'administrateur')
      .withRequest({ method: 'GET', path: '/api/courses/course-inexistante', headers: { Authorization: JETON } })
      .willRespondWith({ status: 404, headers: JSON_CT, body: { erreur: like('course introuvable') } });
    await pact.executeTest(async (serveur) => {
      const r = await suivreCourse(serveur.url, 'course-inexistante', 'jeton-admin');
      expect(r.ok ? 0 : r.statut).toBe(404);
    });
  });
});
