/**
 * Lot 4 — Vérification du contrat Pact côté fournisseur, contre le serveur lancé avec MongoDB.
 * Auteur : André (G03). Conception : docs/lot4/etape12-pact.md.
 *
 * Rejoue chaque interaction de pacts/BendSkinMobile-BendSkinAPI.json contre le vrai serveur et vérifie
 * la forme des réponses. Ignoré sans BENDSKIN_URL (serveur Docker) ou sans fichier de contrat
 * (lancer d'abord mobile.consommateur.pact.test.ts).
 * Les jetons du contrat sont des exemples : un filtre les remplace par de vrais jetons (passager pas-1,
 * propriétaire de crs-demo-1 ; administrateur pour la course inexistante).
 */
import fs from 'node:fs';
import path from 'node:path';
import { describe, test } from 'vitest';

// Pact est ajouté par le lot 4 et absent du package.json fourni avec le sujet. Sans lui, un import
// statique empêcherait le fichier de se charger : échec sur une version conforme, donc faux positif.
// Le fichier est alors ignoré ; toute autre erreur de chargement de Pact reste visible.
const pactLib = await import('@pact-foundation/pact').catch((e: Error & { code?: string }) => {
  if (e.code === 'ERR_MODULE_NOT_FOUND' || /Cannot find (package|module)/.test(e.message)) return null;
  throw e;
});

const BASE = process.env.BENDSKIN_URL;
const CONTRAT = path.resolve(process.cwd(), 'pacts', 'BendSkinMobile-BendSkinAPI.json');

async function connexion(telephone: string, motDePasse: string) {
  const r = await fetch(`${BASE}/api/auth/connexion`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ telephone, motDePasse }),
  });
  return ((await r.json()) as { token: string }).token;
}
const reinitialiser = async () => { await fetch(`${BASE}/api/test/reset`, { method: 'POST' }); };

describe.skipIf(!pactLib || !BASE || !fs.existsSync(CONTRAT))('Contrat BendSkinMobile → BendSkinAPI, vérifié sur le serveur', () => {
  test('toutes les interactions du contrat sont respectées par l\'API', async () => {
    await reinitialiser();
    const passager = await connexion('+237677000001', 'motdepasse-demo');
    const admin = await connexion('+237600000000', 'admin-bendskin-2026');
    // verifyProvider() échoue (promesse rejetée, donc test en échec) si une interaction n'est pas respectée.
    await new pactLib!.Verifier({
      provider: 'BendSkinAPI',
      providerBaseUrl: BASE!,
      pactUrls: [CONTRAT],
      logLevel: 'warn',
      stateHandlers: {
        'la course crs-demo-1 existe et appartient au passager connecté': reinitialiser,
        'aucune course course-inexistante': reinitialiser,
      },
      requestFilter: (req, _res, next) => {
        if (req.headers.authorization) {
          req.headers.authorization = `Bearer ${req.path.includes('course-inexistante') ? admin : passager}`;
        }
        next();
      },
    }).verifyProvider();
  }, 120_000);
});
