/**
 * Lot 6 — Parcours P4 : notation d'une course, puis affichage des avis sur la page publique du chauffeur (F8).
 * Auteur : Jovanny (G03). Référence unique : cahier des charges v1.0, § 2.8 (F8), § 3 (ENF-SEC-03) et § 5.
 * Conception : docs/lot6/etape0-conception-parcours.md, § 3 et § 4.
 *
 * Modèle du cours (séance 3, diapo 59) :
 *   DE  : course PAYEE d'Aïcha avec Paul Ngô, préparée par l'API ; note et commentaire saisis
 *   g   : la page de la course (notation), puis la page publique /chauffeurs/chf-1
 *   RA  : formulaire de notation présent ou retiré ; avis affichés, comptés avant / après ; note
 *         moyenne ; boîtes de dialogue ouvertes par la page
 *   N   : égalité exacte ; note moyenne affichée à une décimale (Tol 0,05)
 * Étiquettes ANO- posées APRÈS exécution sur G03, jamais déduites du code.
 */
import { expect, test } from './outils/fixtures';
import { amenerA } from './outils/api';
import { AICHA, PAUL_NGO } from './outils/donnees';
import { connecter } from './pages/connexion';
import { PageCourse } from './pages/course';
import { PageProfilChauffeur } from './pages/profil-chauffeur';

/** Charge XSS de la séance 13 (diapo 308). */
const CHARGE_XSS = '<img src=x onerror=alert(\'XSS\')>';

test.describe('P4 — Notation et affichage des avis (passager, puis visiteur ; F8)', () => {
  // EF-NOT-01 : une seule notation, sur une course PAYEE. EF-NOT-02 : la note est la moyenne de toutes
  // les notes : (55 + 2) / 13 = 4,38, affichée 4.4. EF-NOT-03 : le commentaire paraît sur la page publique.
  test('P4a Aïcha note 2 sa course payée → formulaire retiré ; page de Paul Ngô : un avis de plus, note 4.4',
    async ({ page, request, nouvelActeur }) => {
      const commentaire = 'Trajet rapide, casque fourni';
      const c = await amenerA(request, 'PAYEE');
      expect(c.chauffeurId, 'précondition : Paul Ngô assigné (EF-ATT-02)').toBe(PAUL_NGO.id);
      const visiteur = await nouvelActeur();
      const profil = new PageProfilChauffeur(visiteur);
      await profil.ouvrir(PAUL_NGO.id);
      const avisAvant = await profil.avis.count();

      await connecter(page, AICHA);
      const course = new PageCourse(page);
      expect(await course.ouvrir(c.id)).toBe(200);
      await expect(course.etat).toHaveText('PAYEE');
      await expect(course.note, 'formulaire de notation proposé').toBeVisible();
      expect(await course.noter(2, commentaire), 'Noter').toBe(200);
      await expect(course.note, 'formulaire de notation retiré : une seule notation').toHaveCount(0);

      await profil.ouvrir(PAUL_NGO.id);
      await expect(profil.avis).toHaveCount(avisAvant + 1);
      await expect(profil.avis.filter({ hasText: commentaire })).toHaveCount(1);
      await expect(profil.note).toHaveText('4.4');
    });

  // EF-NOT-03, ENF-SEC-03 : le commentaire s'affiche comme du texte ; rien n'est interprété comme du HTML
  // ou du script. L'oracle n'impose pas un échappement précis, seulement que rien ne soit interprété.
  // G03 (08/12/2026) : l'alerte « XSS » s'ouvre ; l'avis n'affiche que « ★★ », la balise <img> est interprétée.
  test('ANO-EF-NOT-03 P4b commentaire « <img src=x onerror=alert(\'XSS\')> » → affiché comme du texte, aucun script exécuté',
    async ({ page, request, nouvelActeur }) => {
      const c = await amenerA(request, 'PAYEE');
      expect(c.chauffeurId, 'précondition : Paul Ngô assigné (EF-ATT-02)').toBe(PAUL_NGO.id);
      await connecter(page, AICHA);
      const course = new PageCourse(page);
      expect(await course.ouvrir(c.id)).toBe(200);
      expect(await course.noter(2, CHARGE_XSS), 'Noter').toBe(200);
      await expect(course.note).toHaveCount(0);

      const visiteur = await nouvelActeur();
      const profil = new PageProfilChauffeur(visiteur);
      const dialogues = profil.surveillerDialogues();
      await profil.ouvrir(PAUL_NGO.id);
      expect(dialogues, 'aucune boîte de dialogue ouverte par le commentaire').toEqual([]);
      await expect(profil.avis.locator('img'), 'aucune balise du commentaire interprétée').toHaveCount(0);
      await expect(profil.avis.filter({ hasText: CHARGE_XSS }), 'le commentaire affiché tel quel').toHaveCount(1);
    });
});
