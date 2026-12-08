/**
 * Lot 6 — Parcours P1 : estimation d'une course par un visiteur (F3).
 * Auteur : Jovanny (G03). Référence unique : cahier des charges v1.0, § 1, § 1.2 et § 2.3 (F3).
 * Conception : docs/lot6/etape0-conception-parcours.md, § 3.
 *
 * Modèle du cours (séance 3, diapo 59) :
 *   DE  : départ et arrivée saisis dans le formulaire, attente 0 s, horloge X-Test-Now
 *   g   : la page d'accueil et POST /api/estimations
 *   RA  : distance et montant affichés, ou message d'erreur et statut HTTP
 *   N   : égalité exacte, Tol = 0 (diapo 49)
 * Remplace l'exemple fourni, qui vérifiait seulement que le montant affiché est un nombre.
 */
import { expect, test } from './outils/fixtures';
import { ARRIVEE_FORMULAIRE, DEPART, plus, T0 } from './outils/donnees';
import { PageEstimation } from './pages/estimation';

test.describe('P1 — Estimation (visiteur ; F3)', () => {
  // EF-TAR-01 à 05, 07, 09. Haversine 2 310,05 m ; × 1,25 = 2 887,57, arrondi à 2 888 m ;
  // ⌈(2 888 − 1 000) / 500⌉ = 4 tranches ; 300 + 4 × 75 = 600 FCFA.
  test('P1a de jour, de (4,0511 ; 9,7679) à (4,0612 ; 9,7861) → 2 888 m, 600 FCFA', async ({ page }) => {
    const estimation = new PageEstimation(page);
    await estimation.ouvrir();
    expect(await estimation.estimer({ depart: DEPART, arrivee: ARRIVEE_FORMULAIRE, attenteSec: 0 })).toBe(200);
    await expect(estimation.distance).toHaveText('2888');
    await expect(estimation.montant).toHaveText('600');
    await expect(estimation.erreur).toHaveCount(0);
  });

  test.describe('de nuit', () => {
    // T0 + 14 h = 23 h 00 UTC, soit minuit à Douala (UTC+1, § 1).
    test.use({ extraHTTPHeaders: { 'x-test-now': plus(T0, 14 * 3600) } });

    // EF-TAR-06, 07. 600 × 130 / 100 = 780, arrondi au multiple de 25 supérieur : 800 (exemple du CdC).
    test('P1b même trajet, à minuit à Douala → 2 888 m, 800 FCFA', async ({ page }) => {
      const estimation = new PageEstimation(page);
      await estimation.ouvrir();
      expect(await estimation.estimer({ depart: DEPART, arrivee: ARRIVEE_FORMULAIRE, attenteSec: 0 })).toBe(200);
      await expect(estimation.distance).toHaveText('2888');
      await expect(estimation.montant).toHaveText('800');
    });
  });

  // EF-TAR-08. 38 796 m bruts, 48 495 m estimés : les deux dépassent 30 000 m.
  test('P1c arrivée (4,4 ; 9,7679), à 38,8 km → 422 « distance hors zone », aucun résultat', async ({ page }) => {
    const estimation = new PageEstimation(page);
    await estimation.ouvrir();
    expect(await estimation.estimer({ depart: DEPART, arrivee: { lat: 4.4, lon: 9.7679 }, attenteSec: 0 })).toBe(422);
    await expect(estimation.erreur).toHaveText('distance hors zone');
    await expect(estimation.resultat).toHaveCount(0);
  });
});
