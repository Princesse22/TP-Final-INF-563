import { beforeEach, describe, expect, test } from 'vitest';
import { reinitialiser } from '../helpers/api';
import { agir, amenerA, etatDe } from '../helpers/courses';
import { compterDebits, configurerPasserelle, lireComptabilite } from '../helpers/parcours';

beforeEach(reinitialiser);

const difference = (avant: Awaited<ReturnType<typeof lireComptabilite>>, apres: typeof avant) => ({
  chiffreAffaires: apres.chiffreAffaires - avant.chiffreAffaires,
  commissions: apres.commissions - avant.commissions,
  revenusNets: apres.revenusNets - avant.revenusNets,
});


describe('Lot 5 — concurrence des paiements (EF-PAI-03)', () => {
  test('ANO-EF-PAI-03 cinq demandes simultanées ne doivent débiter la course qu’une fois', async () => {
    const course = await amenerA('TERMINEE');
    const comptabiliteAvant = await lireComptabilite(course);
    const debitsAvant = await compterDebits();
    await configurerPasserelle('ok', 50);

    const reponses = await Promise.all(
      Array.from({ length: 5 }, () => agir(course, 'payer', course.jetons.passager)),
    );

    expect({
      statuts: reponses.map(reponse => reponse.statut).sort((a, b) => a - b),
      etat: await etatDe(course),
      nouveauxDebits: (await compterDebits()) - debitsAvant,
      comptabilite: difference(comptabiliteAvant, await lireComptabilite(course)),
    }).toEqual({
      statuts: [200, 409, 409, 409, 409],
      etat: 'PAYEE',
      nouveauxDebits: 1,
      comptabilite: { chiffreAffaires: 600, commissions: 90, revenusNets: 510 },
    });
  });

  test('un paiement répété après succès est refusé sans nouvel débit', async () => {
    const course = await amenerA('TERMINEE');
    const debitsAvant = await compterDebits();
    await configurerPasserelle('ok');

    const premier = await agir(course, 'payer', course.jetons.passager);
    const second = await agir(course, 'payer', course.jetons.passager);

    expect({
      statuts: [premier.statut, second.statut],
      nouveauxDebits: (await compterDebits()) - debitsAvant,
      etat: await etatDe(course),
    }).toEqual({ statuts: [200, 409], nouveauxDebits: 1, etat: 'PAYEE' });
  });
});
