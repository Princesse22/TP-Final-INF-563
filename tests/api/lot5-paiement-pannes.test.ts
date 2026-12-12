

import { beforeEach, describe, expect, test } from 'vitest';
import { reinitialiser } from '../helpers/api';
import { creerCourseTerminee, debitsDeLOperateur, lireComptabilite, lireCourse, payer, reglerPasserelle } from '../helpers/parcours';

// Avant chaque test, on repart des donnees de demo
beforeEach(reinitialiser);

describe('EF-PAI-06 - pannes de la passerelle', () => {

  test('refus de l\'operateur : 502, course TERMINEE, rien en comptabilite, et on peut repayer', async () => {
    const { idCourse, jetonDuPassager } = await creerCourseTerminee();
    const comptabiliteAvant = await lireComptabilite();

    // On provoque un refus
    await reglerPasserelle('echec');
    const reponse = await payer(idCourse, jetonDuPassager);
    expect(reponse.statut).toBe(502);

    // La course revient en TERMINEE avec la trace de l'echec
    const course = await lireCourse(idCourse, jetonDuPassager);
    expect(course.etat).toBe('TERMINEE');
    expect(course.dernierPaiement).toBe('ECHEC');

    // Rien n'a bouge en comptabilite et l'operateur n'a rien debite
    expect(await lireComptabilite()).toEqual(comptabiliteAvant);
    expect(await debitsDeLOperateur()).toEqual([]);

    // L'operateur remarche : le passager peut payer
    await reglerPasserelle('ok');
    const nouvelEssai = await payer(idCourse, jetonDuPassager);
    expect(nouvelEssai.statut).toBe(200);
    expect((await lireCourse(idCourse, jetonDuPassager)).etat).toBe('PAYEE');
    expect((await debitsDeLOperateur()).length).toBe(1);
  });

  test('operateur trop lent (delai depasse) : 504, course TERMINEE, rien en comptabilite', async () => {
    const { idCourse, jetonDuPassager } = await creerCourseTerminee();
    const comptabiliteAvant = await lireComptabilite();

    await reglerPasserelle('delai');
    const reponse = await payer(idCourse, jetonDuPassager);
    expect(reponse.statut).toBe(504);

    const course = await lireCourse(idCourse, jetonDuPassager);
    expect(course.etat).toBe('TERMINEE');
    expect(course.dernierPaiement).toBe('DELAI');
    expect(await lireComptabilite()).toEqual(comptabiliteAvant);
  });

  test('operateur lent mais dans les temps (100 ms < 200 ms) : le paiement reussit', async () => {
    const { idCourse, jetonDuPassager } = await creerCourseTerminee();

    await reglerPasserelle('ok', 100);
    const reponse = await payer(idCourse, jetonDuPassager);
    expect(reponse.statut).toBe(200);

    const course = await lireCourse(idCourse, jetonDuPassager);
    expect(course.etat).toBe('PAYEE');
    expect(course.dernierPaiement).toBe('OK');
    expect((await debitsDeLOperateur()).length).toBe(1);
  });

  test('operateur inconnu (WAVE) : 400, la course reste TERMINEE (EF-PAI-03)', async () => {
    const { idCourse, jetonDuPassager } = await creerCourseTerminee();

    const reponse = await payer(idCourse, jetonDuPassager, 'WAVE');
    expect(reponse.statut).toBe(400);
    expect((await lireCourse(idCourse, jetonDuPassager)).etat).toBe('TERMINEE');
  });
});

describe('EF-PAI-05 et EF-PAI-07 - comptabilite apres un paiement reussi', () => {

  test('course de 600 FCFA : +600 debites, +90 de commission, +510 au chauffeur', async () => {
    const { idCourse, jetonDuPassager } = await creerCourseTerminee();
    const avant = await lireComptabilite();

    const reponse = await payer(idCourse, jetonDuPassager);
    expect(reponse.statut).toBe(200);
    const apres = await lireComptabilite();

    // Ce qui a change avec ce paiement
    expect(apres.nbCourses - avant.nbCourses).toBe(1);
    expect(apres.chiffreAffaires - avant.chiffreAffaires).toBe(600);
    expect(apres.commissions - avant.commissions).toBe(90);       // 15 % de 600
    expect(apres.totalChauffeurs - avant.totalChauffeurs).toBe(510); // 600 - 90

    // EF-PAI-07 : total debite aux passagers = total verse aux chauffeurs + commissions
    expect(apres.chiffreAffaires).toBe(apres.totalChauffeurs + apres.commissions);
  });
});