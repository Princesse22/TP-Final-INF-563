import { performance } from 'node:perf_hooks';
import { describe, expect, it } from 'vitest';
import {
  motDePasseValide, nomValide, permisValide, plaqueValide, telephoneValide, validerPassager,
} from '@/domain/validation';
import { pointValide } from '@/domain/geo';
import { api, reinitialiser } from '@/../tests/helpers/api';

function aleatoire(seed: number) {
  return () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 0x100000000;
  };
}

function chaine(r: () => number, longueurMax = 1000): unknown {
  const alphabet = 'AZaz09_-<>$./é中🚗';
  const longueur = Math.floor(r() * longueurMax);
  let s = '';
  for (let i = 0; i < longueur; i++) s += alphabet[Math.floor(r() * alphabet.length)];
  return s;
}

describe('T6 - robustesse et 50 ms', () => {
  it('les validations rendent la main et les routes invalides repondent 400', async () => {
    const r = aleatoire(5632026);
    const fonctions = [nomValide, telephoneValide, plaqueValide, permisValide, motDePasseValide, pointValide];
    for (let i = 0; i < 300; i++) {
      const valeur = i % 7 === 0 ? { longueur: 100000 } : chaine(r, i % 11 === 0 ? 100000 : 1000);
      for (const fonction of fonctions) {
        const debut = performance.now();
        let exception = false;
        try { fonction(valeur as never); } catch { exception = true; }
        const duree = performance.now() - debut;
        expect(exception).toBe(false);
        if (duree >= 50) {
          const a = performance.now(); try { fonction(valeur as never); } catch {}
          const b = performance.now(); try { fonction(valeur as never); } catch {}
          expect(Math.max(b - debut, a - debut)).toBeLessThan(50);
        }
      }
    }

    await reinitialiser();
    const ins = await api('POST', '/api/auth/inscription', {
      corps: { nom: '', telephone: '', motDePasse: '', permis: '', plaque: '', dateNaissance: '', anneeMoto: -1, position: {} },
    });
    expect(ins.statut).toBe(400);
    expect(ins.donnees.erreur).toBeTypeOf('string');
    expect(ins.donnees.erreurs).toBeTypeOf('object');
  }, 120000);
});
