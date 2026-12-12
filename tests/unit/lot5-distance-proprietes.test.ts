
//proprietes :
//   1. de A a A, la distance vaut 0
//   2. de A a B = de B a A (symetrie)
//   3. passer par C n'est jamais plus court : d(A,B) <= d(A,C) + d(C,B)
// On verifie ces proprietes sur 2000 points tires au hasard.

import { describe, expect, test } from 'vitest';
import { distance } from '@/domain/geo';
import { creerHasard, pointAuHasard } from '../helpers/alea';

const NOMBRE_DE_POINTS = 2000;

function tolerance(d: number) {
  return 0.000001 + 0.000000001 * d;
}

describe('EF-TAR-01 - proprietes de la distance', () => {

  test('ANO-EF-TAR-01 la distance d\'un point a lui-meme vaut 0 (2000 points)', () => {
    const hasard = creerHasard(42);
    const pointsEnErreur: string[] = [];

    // On teste chaque point et on garde ceux ou la distance n'est pas 0
    for (let i = 0; i < NOMBRE_DE_POINTS; i++) {
      const A = pointAuHasard(hasard);
      const d = distance(A, A);

      // On ecrit "!(d <= ...)" et pas "d > ..." pour attraper aussi NaN
      // (NaN = "pas un nombre", toute comparaison avec NaN est fausse)
      if (!(Math.abs(d) <= 0.000000001)) {
        pointsEnErreur.push('(' + A.lat + ', ' + A.lon + ') donne ' + d);
      }
    }

    // On affiche au plus 5 exemples, avec le nombre total d'erreurs
    const message = pointsEnErreur.length + ' points sur ' + NOMBRE_DE_POINTS + ' ne donnent pas 0';
    expect(pointsEnErreur.slice(0, 5), message).toEqual([]);
  });

  test('symetrie : la distance de A a B est egale a celle de B a A (2000 couples)', () => {
    const hasard = creerHasard(7);

    for (let i = 0; i < NOMBRE_DE_POINTS; i++) {
      const A = pointAuHasard(hasard);
      const B = pointAuHasard(hasard);
      const aller = distance(A, B);
      const retour = distance(B, A);

      expect(Math.abs(aller - retour)).toBeLessThanOrEqual(tolerance(aller));
    }
  });

  test('inegalite triangulaire : passer par C n\'est jamais plus court (2000 triplets)', () => {
    const hasard = creerHasard(2026);

    for (let i = 0; i < NOMBRE_DE_POINTS; i++) {
      // On reste entre -60 et 60 degres de latitude pour eviter les poles
      const A = pointAuHasard(hasard, -60, 60);
      const B = pointAuHasard(hasard, -60, 60);
      const C = pointAuHasard(hasard, -60, 60);

      const direct = distance(A, B);
      const parC = distance(A, C) + distance(C, B);

      expect(direct).toBeLessThanOrEqual(parC + tolerance(parC));
    }
  });
});
