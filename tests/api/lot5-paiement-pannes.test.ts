import { beforeEach, describe, expect, test } from 'vitest';
import { api, reinitialiser } from '../helpers/api';
import { agir, amenerA, etatDe } from '../helpers/courses';
import { compterDebits, configurerPasserelle, lireComptabilite } from '../helpers/parcours';

beforeEach(reinitialiser);

const difference = (avant: Awaited<ReturnType<typeof lireComptabilite>>, apres: typeof avant) => ({
  chiffreAffaires: apres.chiffreAffaires - avant.chiffreAffaires,
  commissions: apres.commissions - avant.commissions,
  revenusNets: apres.revenusNets - avant.revenusNets,
});


describe('Lot 5 — pannes et lenteurs de paiement (EF-PAI-06, EF-PAI-07)', () => {
  test('un refus ne modifie ni la course ni la comptabilité, et un nouvel essai peut réussir', async () => {
    const course = await amenerA('TERMINEE');
    const comptabiliteAvant = await lireComptabilite(course);
    const debitsAvant = await compterDebits();

    await configurerPasserelle('echec');
    const refus = await agir(course, 'payer', course.jetons.passager);
    const apresRefus = await lireComptabilite(course);

    expect({
      statut: refus.statut,
      etat: await etatDe(course),
      dernierPaiement: (await api('GET', `/api/courses/${course.id}`, { jeton: course.jetons.admin })).donnees.dernierPaiement,
      nouveauxDebits: (await compterDebits()) - debitsAvant,
      comptabilite: difference(comptabiliteAvant, apresRefus),
    }).toEqual({
      statut: 502,
      etat: 'TERMINEE',
      dernierPaiement: 'ECHEC',
      nouveauxDebits: 0,
      comptabilite: { chiffreAffaires: 0, commissions: 0, revenusNets: 0 },
    });

    await configurerPasserelle('ok');
    const nouvelEssai = await agir(course, 'payer', course.jetons.passager);
    expect({
      statut: nouvelEssai.statut,
      etat: await etatDe(course),
      nouveauxDebits: (await compterDebits()) - debitsAvant,
      comptabilite: difference(comptabiliteAvant, await lireComptabilite(course)),
    }).toEqual({
      statut: 200,
      etat: 'PAYEE',
      nouveauxDebits: 1,
      comptabilite: { chiffreAffaires: 600, commissions: 90, revenusNets: 510 },
    });
  });

  test('un délai dépassé remet la course à TERMINEE sans écriture comptable', async () => {
    const course = await amenerA('TERMINEE');
    const comptabiliteAvant = await lireComptabilite(course);
    await configurerPasserelle('delai');

    const reponse = await agir(course, 'payer', course.jetons.passager);
    const paiement = (await api('GET', `/api/courses/${course.id}`, { jeton: course.jetons.admin })).donnees;

    expect({
      statut: reponse.statut,
      etat: paiement.etat,
      dernierPaiement: paiement.dernierPaiement,
      comptabilite: difference(comptabiliteAvant, await lireComptabilite(course)),
    }).toEqual({
      statut: 504,
      etat: 'TERMINEE',
      dernierPaiement: 'DELAI',
      comptabilite: { chiffreAffaires: 0, commissions: 0, revenusNets: 0 },
    });
  });

  test('une réponse lente mais dans le délai produit un seul débit et des écritures équilibrées', async () => {
    const course = await amenerA('TERMINEE');
    const comptabiliteAvant = await lireComptabilite(course);
    const debitsAvant = await compterDebits();
    await configurerPasserelle('ok', 50);

    const reponse = await agir(course, 'payer', course.jetons.passager);

    expect({
      statut: reponse.statut,
      etat: await etatDe(course),
      nouveauxDebits: (await compterDebits()) - debitsAvant,
      comptabilite: difference(comptabiliteAvant, await lireComptabilite(course)),
    }).toEqual({
      statut: 200,
      etat: 'PAYEE',
      nouveauxDebits: 1,
      comptabilite: { chiffreAffaires: 600, commissions: 90, revenusNets: 510 },
    });
  });
});
