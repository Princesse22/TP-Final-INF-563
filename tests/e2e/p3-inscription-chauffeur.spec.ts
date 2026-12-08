/**
 * Lot 6 — Parcours P3 : inscription d'un chauffeur avec saisies erronées, puis connexion (F1, F2).
 * Auteur : Jovanny (G03). Référence unique : cahier des charges v1.0, § 2.1 (F1), § 2.2 (F2) et § 5.
 * Conception : docs/lot6/etape0-conception-parcours.md, § 3.
 *
 * Modèle du cours (séance 3, diapo 59) :
 *   DE  : les sept champs saisis ; horloge T0 (23/11/2026) pour l'âge et l'année de la moto
 *   g   : la page d'inscription, POST /api/chauffeurs, la connexion, la page publique du chauffeur
 *   RA  : statut HTTP, messages par champ, message général, confirmation ; page publique
 *   N   : égalité exacte
 * P3a met les sept champs en défaut à la fois, parce qu'EF-CHF-09 exige que la réponse les liste tous.
 * Chaque champ n'est faux que d'une façon : une classe invalide par champ (diapo 90).
 */
import { expect, test } from './outils/fixtures';
import { PAUL_NGO } from './outils/donnees';
import { connecter, PageConnexion } from './pages/connexion';
import { CHAMPS_INSCRIPTION, PageInscriptionChauffeur, type SaisieInscription } from './pages/inscription-chauffeur';
import { PageProfilChauffeur } from './pages/profil-chauffeur';

/** Une classe invalide par champ. */
const ERRONEE: Required<SaisieInscription> = {
  nom: '1abc', // EF-CHF-01 : commence par un chiffre
  telephone: '699123456', // EF-CHF-02 : sans « +237 »
  motDePasse: 'court', // EF-CHF-03 : 5 caractères
  permis: 'LT12345', // EF-CHF-04 : 5 chiffres au lieu de 7
  plaque: 'LT123AB', // EF-CHF-05 : sans espaces
  dateNaissance: '14/05/1990', // F1 : format AAAA-MM-JJ
  anneeMoto: '2010', // EF-CHF-07 : avant 2017 (2026 − 9)
};

/** La même personne, saisies corrigées : 36 ans à T0, moto de 2022. */
const CORRIGEE: Required<SaisieInscription> = {
  nom: 'Jean-Paul Mbida', telephone: '+237699123456', motDePasse: 'secret-2026', permis: 'LT1234567',
  plaque: 'CE 4567 CD', dateNaissance: '1990-05-14', anneeMoto: '2022',
};

test.describe('P3 — Inscription d\'un chauffeur avec saisies erronées (visiteur, puis chauffeur ; F1, F2)', () => {
  // EF-CHF-01 à 05, 07, 09, puis EF-CHF-11 et EF-AUT-02.
  test('P3a sept champs erronés, puis corrigés ; le chauffeur se connecte → 7 messages, puis inscrit : 0 course, sans note ni avis',
    async ({ page, nouvelActeur }) => {
      const inscription = new PageInscriptionChauffeur(page);
      await inscription.ouvrir();
      const refus = await inscription.inscrire(ERRONEE);
      expect(refus.statut, 'EF-CHF-09 : statut 400').toBe(400);
      for (const k of CHAMPS_INSCRIPTION) await expect(inscription.erreur(k), `message du champ ${k}`).toBeVisible();
      await expect(inscription.erreursDeChamp, 'un message par champ invalide, pas plus').toHaveCount(7);
      await expect(inscription.erreurGenerale).toBeVisible();
      await expect(inscription.confirmation).toHaveCount(0);

      const accord = await inscription.inscrire(CORRIGEE);
      expect(accord.statut, 'EF-CHF-11 : statut 201').toBe(201);
      const id = accord.corps?.id ?? '';
      expect(id, 'EF-CHF-11 : réponse 201 { id }').not.toBe('');
      await expect(inscription.confirmation).toHaveText('Inscription enregistrée.');
      await expect(inscription.erreursDeChamp).toHaveCount(0);
      await expect(inscription.erreurGenerale).toHaveCount(0);

      await connecter(page, { nom: CORRIGEE.nom, telephone: CORRIGEE.telephone, motDePasse: CORRIGEE.motDePasse });
      await expect(new PageConnexion(page).message).toHaveText('Connecté (chauffeur)');

      const visiteur = await nouvelActeur();
      const profil = new PageProfilChauffeur(visiteur);
      await profil.ouvrir(id);
      await expect(profil.nom).toHaveText(CORRIGEE.nom);
      await expect(profil.ligneCourses).toHaveText(/Courses : 0$/);
      await expect(profil.note, 'sans note').toHaveText('—');
      await expect(profil.aucunAvis).toBeVisible();
      await expect(profil.avis).toHaveCount(0);
    });

  // EF-CHF-10 : téléphone déjà utilisé par un compte (Paul Ngô, § 5) → 409.
  test('P3b téléphone déjà utilisé (+237699000001) → 409, message d\'erreur, aucune confirmation', async ({ page }) => {
    const inscription = new PageInscriptionChauffeur(page);
    await inscription.ouvrir();
    const r = await inscription.inscrire({ ...CORRIGEE, telephone: PAUL_NGO.telephone });
    expect(r.statut).toBe(409);
    await expect(inscription.erreurGenerale).toBeVisible();
    await expect(inscription.confirmation).toHaveCount(0);
  });
});
