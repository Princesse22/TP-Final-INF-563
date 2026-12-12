
import { beforeEach, describe, expect, test } from 'vitest';
import { reinitialiser } from '../helpers/api';
import { creerCourseTerminee, debitsDeLOperateur, lireComptabilite, lireCourse, payer, reglerPasserelle } from '../helpers/parcours';

beforeEach(reinitialiser);

describe('EF-PAI-03 - paiements simultanes', () => {

  test('ANO-PAI-01 cinq paiements en meme temps : un seul aboutit, un seul debit', async () => {
    const { idCourse, jetonDuPassager } = await creerCourseTerminee();
    const avant = await lireComptabilite();
    await reglerPasserelle('ok', 50);

    // On lance les 5 demandes sans attendre la reponse de la precedente
    const demandes = [];
    for (let i = 0; i < 5; i++) {
      demandes.push(payer(idCourse, jetonDuPassager));
    }
    // Puis on attend les 5 reponses
    const reponses = await Promise.all(demandes);

    // On compte les 200 et les 409
    let nombreDe200 = 0;
    let nombreDe409 = 0;
    for (const reponse of reponses) {
      if (reponse.statut === 200) nombreDe200++;
      if (reponse.statut === 409) nombreDe409++;
    }
    expect(nombreDe200).toBe(1);
    expect(nombreDe409).toBe(4);

    // Le plus important : le passager n'a ete debite qu'une seule fois
    expect((await debitsDeLOperateur()).length).toBe(1);

    // La course est payee et la comptabilite n'a compte la course qu'une fois
    expect((await lireCourse(idCourse, jetonDuPassager)).etat).toBe('PAYEE');
    const apres = await lireComptabilite();
    expect(apres.chiffreAffaires - avant.chiffreAffaires).toBe(600);
  });

  test('payer une course deja payee : 409, aucun nouveau debit', async () => {
    const { idCourse, jetonDuPassager } = await creerCourseTerminee();

    const premier = await payer(idCourse, jetonDuPassager);
    expect(premier.statut).toBe(200);

    const second = await payer(idCourse, jetonDuPassager);
    expect(second.statut).toBe(409);
    expect((await debitsDeLOperateur()).length).toBe(1);
  });
});