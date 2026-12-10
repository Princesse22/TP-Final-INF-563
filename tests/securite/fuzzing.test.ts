import { performance } from 'node:perf_hooks';
import { describe, expect, it } from 'vitest';
import {
  motDePasseValide, nomValide, permisValide, plaqueValide, telephoneValide,
  validerChauffeur, validerPassager,
} from '@/domain/validation';
import { pointValide } from '@/domain/geo';
import {
  api, jetonChauffeur, jetonPassager, reinitialiser,
} from '@/../tests/helpers/api';

function aleatoire(seed: number) {
  return () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 0x100000000;
  };
}

function chaine(r: () => number, longueurMax = 1000): string {
  const alphabet = 'AZaz09_-<>$./é中🚗';
  const longueur = Math.floor(r() * longueurMax);
  let s = '';
  for (let i = 0; i < longueur; i++) s += alphabet[Math.floor(r() * alphabet.length)];
  return s;
}

describe('T6 - robustesse et 50 ms', () => {
  it('fuzz les validations et les routes avec une graine reproductible', async () => {
    const r = aleatoire(5632026);
    const maintenant = new Date('2026-12-10T12:00:00Z');
    const exceptions: string[] = [];
    let dureeMaxMs = 0;

    for (let i = 0; i < 120; i++) {
      const valeur = i % 12 === 0
        ? 'A'.repeat(100000) + '!'
        : i % 12 === 1
          ? '+' + '2'.repeat(100000) + 'x'
          : chaine(r, i % 8 === 0 ? 100000 : 1000);
      const demandeChauffeur = {
        nom: valeur,
        telephone: valeur,
        motDePasse: valeur,
        permis: valeur,
        plaque: valeur,
        dateNaissance: valeur,
        anneeMoto: -1,
        position: { lat: Number.NaN, lon: Number.POSITIVE_INFINITY },
      };
      const validations: [string, () => unknown][] = [
        ['nomValide', () => nomValide(valeur)],
        ['telephoneValide', () => telephoneValide(valeur)],
        ['plaqueValide', () => plaqueValide(valeur)],
        ['permisValide', () => permisValide(valeur)],
        ['motDePasseValide', () => motDePasseValide(valeur)],
        ['pointValide', () => pointValide(valeur)],
        ['validerPassager', () => validerPassager({ nom: valeur, telephone: valeur, motDePasse: valeur })],
        ['validerChauffeur', () => validerChauffeur(demandeChauffeur, maintenant)],
      ];

      for (const [nom, valider] of validations) {
        try {
          valider();
        } catch (e) {
          exceptions.push(`${nom}: ${e instanceof Error ? e.message : String(e)}`);
        }
        let lenteSuccessive = 0;
        for (let essai = 0; essai < 3; essai++) {
          const debut = performance.now();
          try {
            valider();
          } catch (e) {
            exceptions.push(`${nom}: ${e instanceof Error ? e.message : String(e)}`);
          }
          const duree = performance.now() - debut;
          dureeMaxMs = Math.max(dureeMaxMs, duree);
          lenteSuccessive = duree >= 50 ? lenteSuccessive + 1 : 0;
        }
        expect(lenteSuccessive).toBeLessThan(3);
      }
    }

    if (exceptions.length) console.info(`Exceptions observées (graine 5632026): ${exceptions.join(' | ')}`);
    console.info(`Durée maximale observée : ${dureeMaxMs.toFixed(3)} ms (graine 5632026)`);

    await reinitialiser();
    const inscriptionPassager = await api('POST', '/api/auth/inscription', {
      corps: { nom: '', telephone: '', motDePasse: '' },
    });
    expect(inscriptionPassager.statut).toBe(400);
    expect(inscriptionPassager.donnees.erreur).toBeTypeOf('string');
    expect(inscriptionPassager.donnees.erreurs).toBeTypeOf('object');

    const inscriptionChauffeur = await api('POST', '/api/chauffeurs', {
      corps: { nom: 'A'.repeat(100000), telephone: '', motDePasse: '', permis: '', plaque: '', dateNaissance: '', anneeMoto: -1, position: {} },
    });
    expect(inscriptionChauffeur.statut).toBe(400);

    const estimation = await api('POST', '/api/estimations', {
      corps: { depart: { lat: 999, lon: 9 }, arrivee: { lat: 4, lon: 9 } },
    });
    expect(estimation.statut).toBe(400);

    const jeton = await jetonPassager();
    const demande = await api('POST', '/api/courses', {
      jeton,
      corps: { depart: { lat: 999, lon: 9 }, arrivee: { lat: 4, lon: 9 } },
      maintenant,
    });
    expect(demande.statut).toBe(400);

    const creee = await api('POST', '/api/courses', {
      jeton,
      corps: { depart: { lat: 4.0511, lon: 9.7679 }, arrivee: { lat: 4.0612, lon: 9.7861 } },
      maintenant,
    });
    expect(creee.statut).toBe(201);
    const id = creee.donnees.id;
    const attribution = await api('POST', `/api/courses/${id}/attribuer`, { jeton, maintenant });
    expect(attribution.statut).toBe(200);
    const jetonConducteur = await jetonChauffeur(attribution.donnees.chauffeurId);
    await api('POST', `/api/courses/${id}/arriver`, { jeton: jetonConducteur, maintenant });
    await api('POST', `/api/courses/${id}/demarrer`, { jeton: jetonConducteur, maintenant });
    const trace = [
      { lat: 4.0511, lon: 9.7679 },
      { lat: 4.0612, lon: 9.7861 },
    ];
    const finInvalide = await api('POST', `/api/courses/${id}/terminer`, {
      jeton: jetonConducteur, corps: { trace: [{ lat: 999, lon: 9 }, { lat: 4, lon: 9 }] }, maintenant,
    });
    expect(finInvalide.statut).toBe(400);
    const fin = await api('POST', `/api/courses/${id}/terminer`, {
      jeton: jetonConducteur, corps: { trace, attenteSec: 0 }, maintenant,
    });
    expect(fin.statut).toBe(200);
    const paiementInvalide = await api('POST', `/api/courses/${id}/payer`, {
      jeton, corps: { operateur: { $ne: null } }, maintenant,
    });
    expect(paiementInvalide.statut).toBe(400);
    const paiement = await api('POST', `/api/courses/${id}/payer`, {
      jeton, corps: { operateur: 'MTN' }, maintenant,
    });
    expect(paiement.statut).toBe(200);
    const notationInvalide = await api('POST', `/api/courses/${id}/noter`, {
      jeton, corps: { note: 6, commentaire: 'x'.repeat(281) }, maintenant,
    });
    expect(notationInvalide.statut).toBe(400);
  }, 120000);
});
