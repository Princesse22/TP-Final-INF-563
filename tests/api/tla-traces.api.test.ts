/**
 * Lot 9 — Traces TLC transformées en tests automatisés (énoncé, lot 9).
 * Auteur : André (G03). Modèle : formel/BendSkin.tla ; sorties : formel/sorties/.
 * Conception : docs/lot9/etape10-tla.md.
 *
 * Trace 1 (BendSkin_G03.cfg, AnnuleeNeDemarreJamais violée) : Init → Annuler → Demarrer.
 *   Rejouée deux fois : sur la règle du domaine (trace exacte, depuis DEMANDEE) et sur l'API
 *   (depuis ACCEPTEE, pour qu'un chauffeur assigné puisse appeler « démarrer » sans ambiguïté
 *   403 / 409 ; le modèle fait abstraction des acteurs).
 * Trace 2 (BendSkin_NonAtomique.cfg, JamaisDebiteeDeuxFois violée) : course TERMINEE, deux demandes
 *   de paiement lues avant toute écriture. Rejouée en envoyant deux paiements SIMULTANÉS.
 *   RA (CdC EF-PAI-03) : un seul 200, l'autre 409, un seul débit, course PAYEE.
 *
 * Modèle de test : RA = état relu après chaque pas de la trace ; N = égalité ; Tol = 0.
 * Étiquettes ANO- posées APRÈS exécution sur G03.
 */
import { beforeEach, describe, expect, test } from 'vitest';
import { api, reinitialiser } from '../helpers/api';
import { agir, amenerA, etatDe } from '../helpers/courses';
import { etatCible, transitionAutorisee } from '@/domain/regles';
import type { EtatCourse } from '@/domain/modeles';

beforeEach(reinitialiser);

describe('Trace TLC 1 — une course annulée ne démarre jamais (EF-CYC-01)', () => {
  test('ANO-EF-CYC-01 trace exacte sur la règle : DEMANDEE --annuler--> ANNULEE --demarrer--> refusé', () => {
    let etat: EtatCourse = 'DEMANDEE';
    expect(transitionAutorisee('annuler', etat)).toBe(true);
    etat = etatCible('annuler');
    expect(etat).toBe('ANNULEE');
    expect(transitionAutorisee('demarrer', etat)).toBe(false);   // pas 3 de la trace : doit être refusé
  });

  test('ANO-EF-CYC-01 trace rejouée sur l\'API : attribuer, annuler, démarrer → 409, course ANNULEE', async () => {
    const c = await amenerA('ACCEPTEE');
    const etats: string[] = [await etatDe(c)];
    expect((await agir(c, 'annuler', c.jetons.passager)).statut).toBe(200);
    etats.push(await etatDe(c));
    const r = await agir(c, 'demarrer', c.jetons.chauffeur!);
    etats.push(await etatDe(c));
    expect({ statutDemarrer: r.statut, etats }).toEqual({ statutDemarrer: 409, etats: ['ACCEPTEE', 'ANNULEE', 'ANNULEE'] });
  });
});

describe('Trace TLC 2 — jamais deux débits avec deux demandes concurrentes (EF-PAI-03)', () => {
  const nbDebits = async () => ((await api('GET', '/api/test/passerelle')).donnees.debits as unknown[]).length;

  test.each([
    { latenceMs: 0, verifie: 'passerelle immédiate' },
    { latenceMs: 50, verifie: 'passerelle lente (50 ms)' },
  ])('ANO-EF-PAI-03 deux paiements simultanés ($verifie) → un 200, un 409, un seul débit, PAYEE', async ({ latenceMs }) => {
    await api('POST', '/api/test/passerelle', { corps: { mode: 'ok', latenceMs } });
    const c = await amenerA('TERMINEE');
    const avant = await nbDebits();
    // Les deux requêtes partent avant que l'une ait répondu : c'est l'entrelacement Lire(r1), Lire(r2).
    const [a, b] = await Promise.all([agir(c, 'payer', c.jetons.passager), agir(c, 'payer', c.jetons.passager)]);
    expect({ statuts: [a.statut, b.statut].sort(), nouveauxDebits: (await nbDebits()) - avant, etat: await etatDe(c) })
      .toEqual({ statuts: [200, 409], nouveauxDebits: 1, etat: 'PAYEE' });
  });
});
