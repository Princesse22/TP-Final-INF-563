/**
 * Lot 6 — Parcours P5 : back-office de l'administrateur (F9).
 * Auteur : Jovanny (G03). Référence unique : cahier des charges v1.0, § 2.2 (EF-AUT-03), § 2.7, § 2.9 (F9) et § 5.
 * Conception : docs/lot6/etape0-conception-parcours.md, § 3 et § 4.
 *
 * Modèle du cours (séance 3, diapo 59) :
 *   DE  : course PAYEE de Jean-Paul avec Paul Ngô, préparée par l'API ; filtre et recherche saisis
 *   g   : la page /admin, GET /api/admin/courses et GET /api/admin/stats
 *   RA  : statistiques affichées, mesurées par différence avec celles d'avant la course ; lignes du tableau
 *   N   : égalité exacte, Tol = 0 sur l'argent (diapo 49)
 * Les montant et commission de crs-demo-1 ne figurent pas au CdC : les statistiques se comparent
 * avant / après, comme au lot 4. P5a ne vérifie pas la distance de sa course (2 601,96 m, que l'arrondi
 * et la troncature séparent) : c'est l'objet de P2d. Un test, une cause.
 * Étiquettes ANO- posées APRÈS exécution sur G03, jamais déduites du code.
 */
import { expect, test } from './outils/fixtures';
import { amenerA, statistiques } from './outils/api';
import { ADMIN, AICHA, auNord, COURSE_DEMO, DEPART, JEAN_PAUL, PAUL_NGO } from './outils/donnees';
import { PageBackOffice } from './pages/back-office';
import { connecter } from './pages/connexion';

test.describe('P5 — Back-office (administrateur ; F9)', () => {
  // EF-PAI-02, 05 : trace de 2 602 m, 4 tranches, 600 FCFA, commission 90.
  // EF-ADM-02 : statistiques sur les courses PAYEE. EF-ADM-01 : filtre par état ; recherche insensible
  // à la casse dans le nom du passager ou du chauffeur ; q traité comme du texte.
  test('P5a course payée de Jean-Paul ; l\'administrateur → statistiques +1 / +600 / +90, filtres et recherche exacts',
    async ({ page, request }) => {
      const avant = await statistiques(request);
      const c = await amenerA(request, 'PAYEE', { passager: JEAN_PAUL });
      expect(c.chauffeurId, 'précondition : Paul Ngô assigné (EF-ATT-02)').toBe(PAUL_NGO.id);

      await connecter(page, ADMIN);
      const bo = new PageBackOffice(page);
      expect(await bo.ouvrir()).toBe(200);
      await expect(bo.ligne(c.id).getByRole('cell'))
        .toHaveText([c.id.slice(0, 8), 'PAYEE', JEAN_PAUL.nom, PAUL_NGO.nom, '600']);
      await expect(bo.nbCourses).toHaveText(String(avant.nbCourses + 1));
      await expect(bo.chiffreAffaires).toHaveText(String(avant.chiffreAffaires + 600));
      await expect(bo.commissions).toHaveText(String(avant.commissions + 90));

      expect(await bo.filtrerParEtat('PAYEE')).toBe(200);
      await expect(bo.lignes, 'PAYEE : crs-demo-1 et la course de Jean-Paul').toHaveCount(2);
      await expect(bo.ligne(COURSE_DEMO)).toBeVisible();
      await expect(bo.ligne(c.id)).toBeVisible();
      expect(await bo.filtrerParEtat('ANNULEE')).toBe(200);
      await expect(bo.lignes, 'ANNULEE : aucune course').toHaveCount(0);

      expect(await bo.filtrerParEtat('')).toBe(200);
      expect(await bo.rechercher('ESSOMBA')).toBe(200);
      await expect(bo.lignes, '« ESSOMBA » : la seule course de Jean-Paul, casse ignorée').toHaveCount(1);
      await expect(bo.ligne(c.id)).toBeVisible();
      expect(await bo.rechercher('ngô')).toBe(200);
      await expect(bo.lignes.filter({ hasText: PAUL_NGO.nom }), '« ngô » : les deux courses de Paul Ngô').toHaveCount(2);
      await expect(bo.lignes).toHaveCount(2);
      expect(await bo.rechercher('.*')).toBe(200);
      await expect(bo.lignes, '« .* » traité comme du texte : aucun nom ne le contient').toHaveCount(0);
    });

  // EF-AUT-03 : rôle incorrect → 403.
  test('P5b Aïcha ouvre le back-office → 403, ni statistiques ni courses', async ({ page }) => {
    await connecter(page, AICHA);
    const bo = new PageBackOffice(page);
    expect(await bo.ouvrir()).toBe(403);
    await expect(bo.erreur).toBeVisible();
    await expect(bo.stats).toHaveCount(0);
    await expect(bo.lignes).toHaveCount(0);
  });

  // EF-PAI-05, EF-ADM-02 : trace de 2 400,3 m (2 400 m, que l'on arrondisse ou tronque), 3 tranches,
  // 525 FCFA ; commission 15 % = 78,75, arrondie à 79 (exemple du CdC).
  // G03 (08/12/2026) : commissions 168 au lieu de 169 (90 + 78), montant bien de 525 FCFA.
  test('ANO-EF-PAI-05 P5c course payée de 525 FCFA → commissions +79 (78,75 arrondi à 79)', async ({ page, request }) => {
    const avant = await statistiques(request);
    const c = await amenerA(request, 'PAYEE', { passager: JEAN_PAUL, depart: DEPART, arrivee: auNord(2400.3) });
    expect(c.chauffeurId, 'précondition : Paul Ngô assigné (EF-ATT-02)').toBe(PAUL_NGO.id);

    await connecter(page, ADMIN);
    const bo = new PageBackOffice(page);
    expect(await bo.ouvrir()).toBe(200);
    await expect(bo.ligne(c.id).getByRole('cell').last(), 'précondition : montant de 525 FCFA').toHaveText('525');
    await expect(bo.commissions).toHaveText(String(avant.commissions + 79));
  });
});
