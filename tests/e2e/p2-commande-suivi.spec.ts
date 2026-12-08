/**
 * Lot 6 — Parcours P2 : commande et suivi d'une course, par le passager et le chauffeur (F4, F5, F7).
 * Auteur : Jovanny (G03). Référence unique : cahier des charges v1.0, § 2.4, § 2.5, § 2.7, § 3, § 4.1 et § 5.
 * Conception : docs/lot6/etape0-conception-parcours.md, § 3 et § 4.
 *
 * Modèle du cours (séance 3, diapo 59) :
 *   DE  : comptes du § 5 ; course commandée dans le formulaire ou préparée par l'API ; horloge T0
 *   g   : les pages de commande et de suivi, l'API, la passerelle simulée
 *   RA  : état, chauffeur, montant et distance affichés ; statut HTTP de chaque geste ;
 *         débits acceptés par la passerelle (§ 4.1), comptés avant / après
 *   N   : égalité exacte, Tol = 0 (diapo 49)
 * Un navigateur par acteur : la session est rangée dans le localStorage (fixture nouvelActeur).
 * La page d'une course ne se rafraîchit pas seule : l'autre acteur recharge la sienne.
 * Étiquettes ANO- posées APRÈS exécution sur G03, jamais déduites du code.
 */
import { expect, test } from './outils/fixtures';
import { amenerA, debitsAcceptes } from './outils/api';
import { AICHA, ARRIVEE_FORMULAIRE, COURSE_DEMO, DEPART, JEAN_PAUL, PAUL_NGO } from './outils/donnees';
import { connecter } from './pages/connexion';
import { PageCourse } from './pages/course';
import { PageNouvelleCourse } from './pages/nouvelle-course';

test.describe('P2 — Commande et suivi d\'une course (passager et chauffeur ; F4, F5, F7)', () => {
  // F5 (créer) ; EF-ATT-01, 02, 04 : Paul Ngô est le seul chauffeur éligible à moins de 3 km du départ.
  // EF-PAI-01 à 03, 05 : la trace de l'interface (21 points en ligne droite) mesure 2 310 m ;
  // 3 tranches, 300 + 225 = 525 FCFA ; un seul débit, de 525 FCFA.
  test('P2a Aïcha commande, Paul Ngô conduit, Aïcha paie par MTN → PAYEE, 525 FCFA, un seul débit de 525 FCFA',
    async ({ page, nouvelActeur, request }) => {
      await connecter(page, AICHA);
      const commande = new PageNouvelleCourse(page);
      await commande.ouvrir();
      const id = await commande.commander({ depart: DEPART, arrivee: ARRIVEE_FORMULAIRE });
      const passager = new PageCourse(page);
      await expect(passager.etat).toHaveText('DEMANDEE');

      expect(await passager.agir('attribuer'), 'Trouver un chauffeur').toBe(200);
      await expect(passager.etat).toHaveText('ACCEPTEE');
      await expect(passager.chauffeur).toHaveText(PAUL_NGO.nom);

      const pageChauffeur = await nouvelActeur();
      await connecter(pageChauffeur, PAUL_NGO);
      const chauffeur = new PageCourse(pageChauffeur);
      expect(await chauffeur.ouvrir(id)).toBe(200);
      await expect(chauffeur.etat).toHaveText('ACCEPTEE');
      for (const [action, etat] of [['arriver', 'ARRIVEE'], ['demarrer', 'EN_COURS'], ['terminer', 'TERMINEE']] as const) {
        expect(await chauffeur.agir(action), action).toBe(200);
        await expect(chauffeur.etat).toHaveText(etat);
      }
      await expect(chauffeur.montant).toHaveText('525');

      expect(await passager.recharger()).toBe(200);
      await expect(passager.etat).toHaveText('TERMINEE');
      await expect(passager.montant).toHaveText('525');
      const avant = await debitsAcceptes(request);
      expect(await passager.agir('payer-mtn'), 'Payer (MTN MoMo)').toBe(200);
      await expect(passager.etat).toHaveText('PAYEE');
      const apres = await debitsAcceptes(request);
      expect(apres.slice(avant.length), 'exactement un débit, de 525 FCFA, par MTN')
        .toEqual([expect.objectContaining({ montant: 525, operateur: 'MTN' })]);
    });

  // EF-ATT-03 : aucun chauffeur éligible à 3 km au plus du départ (4,10 ; 9,60) → 409, la course reste DEMANDEE.
  test('P2b aucun chauffeur à moins de 3 km du départ (4,10 ; 9,60) → 409, la course reste DEMANDEE', async ({ page }) => {
    await connecter(page, AICHA);
    const commande = new PageNouvelleCourse(page);
    await commande.ouvrir();
    await commande.commander({ depart: { lat: 4.1, lon: 9.6 }, arrivee: ARRIVEE_FORMULAIRE });
    const course = new PageCourse(page);
    await expect(course.etat).toHaveText('DEMANDEE');

    expect(await course.agir('attribuer'), 'Trouver un chauffeur').toBe(409);
    await expect(course.messageAction).toBeVisible();
    await expect(course.messageAction).not.toHaveText(/effectué/);
    expect(await course.recharger()).toBe(200);
    await expect(course.etat).toHaveText('DEMANDEE');
    await expect(course.chauffeur).toHaveText('—');
  });

  // EF-CYC-02, ENF-SEC-01 : la course n'est lisible que par son passager, son chauffeur et l'administrateur.
  // G03 (08/12/2026) : 200 ; Jean-Paul voit l'état, le chauffeur, la distance et le montant de la course d'Aïcha.
  test('ANO-EF-CYC-02 P2c Jean-Paul ouvre la course d\'Aïcha (crs-demo-1) → 403, aucun détail affiché', async ({ page }) => {
    await connecter(page, JEAN_PAUL);
    const course = new PageCourse(page);
    expect(await course.ouvrir(COURSE_DEMO), 'lecture de la course d\'Aïcha par Jean-Paul').toBe(403);
    await expect(course.messageCourse).toBeVisible();
    await expect(course.messageCourse).not.toHaveText('Chargement…');
    await expect(course.etat).toHaveCount(0);
    await expect(course.montant).toHaveCount(0);
  });

  // EF-PAI-01 : distance facturée = arrondi au mètre de la somme des segments, sans arrondi intermédiaire.
  // La trace de « Terminer » (21 points en ligne droite, de DEPART à ARRIVEE_FORMULAIRE) mesure 2 310,05 m.
  // Seul « Terminer » passe par l'écran : c'est lui qui envoie la trace. Le reste est préparé par l'API.
  // G03 (08/12/2026) : « Distance : 2300 m ». Tronquer chaque segment au mètre donne exactement 2 300.
  test('ANO-EF-PAI-01 P2d Paul Ngô termine la course avec la trace de l\'interface → 2 310 m facturés', async ({ page, request }) => {
    const c = await amenerA(request, 'EN_COURS', { depart: DEPART, arrivee: ARRIVEE_FORMULAIRE });
    expect(c.chauffeurId, 'précondition : Paul Ngô assigné (EF-ATT-02)').toBe(PAUL_NGO.id);
    await connecter(page, PAUL_NGO);
    const course = new PageCourse(page);
    expect(await course.ouvrir(c.id)).toBe(200);
    expect(await course.agir('terminer'), 'Terminer').toBe(200);
    await expect(course.etat).toHaveText('TERMINEE');
    await expect(course.ligneDistance).toHaveText(/^Distance : 2310 m ·/);
  });
});
