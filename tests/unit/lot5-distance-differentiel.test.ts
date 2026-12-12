
//   d = 2R * arcsin( racine( sin2(dLat/2) + cos(lat1) * cos(lat2) * sin2(dLon/2) ) )

import { describe, expect, test } from 'vitest';
import { distance } from '@/domain/geo';
import { creerHasard, pointAuHasard } from '../helpers/alea';

const RAYON_TERRE = 6371000;
const NOMBRE_DE_POINTS = 2000;

function tolerance(d: number) {
  return 0.000001 + 0.000000001 * d;
}

// Conversion degres -> radians
function enRadians(degres: number) {
  return degres * Math.PI / 180;
}

// Notre version de la formule de haversine, ecrite a partir du cahier des charges
function haversine(A: { lat: number; lon: number }, B: { lat: number; lon: number }) {
  const dLat = enRadians(B.lat - A.lat);
  const dLon = enRadians(B.lon - A.lon);

  const a = Math.sin(dLat / 2) * Math.sin(dLat / 2)
    + Math.cos(enRadians(A.lat)) * Math.cos(enRadians(B.lat)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);

  // Math.min(1, ...) evite que des arrondis donnent un nombre un peu plus grand que 1
  return 2 * RAYON_TERRE * Math.asin(Math.min(1, Math.sqrt(a)));
}

describe('EF-TAR-01 - comparaison avec notre formule de haversine', () => {

  // Avant de comparer l'appli a notre formule, on verifie notre formule elle-meme.
  // Sinon, une erreur de notre part ferait accuser l'appli a tort.
  test('notre formule donne la bonne valeur pour 1 degre de latitude (R x pi / 180 = 111 194,93 m)', () => {
    const attendu = RAYON_TERRE * Math.PI / 180;
    const calcule = haversine({ lat: 0, lon: 9 }, { lat: 1, lon: 9 });

    expect(Math.abs(calcule - attendu)).toBeLessThanOrEqual(tolerance(attendu));
  });

  test('longues distances : l\'appli donne le meme resultat que notre formule (2000 couples)', () => {
    const hasard = creerHasard(11);

    for (let i = 0; i < NOMBRE_DE_POINTS; i++) {
      const A = pointAuHasard(hasard, -60, 60);
      const B = pointAuHasard(hasard, -60, 60);
      const attendu = haversine(A, B);

      expect(Math.abs(distance(A, B) - attendu)).toBeLessThanOrEqual(tolerance(attendu));
    }
  });

  test('ANO-EF-TAR-01 courtes distances de 1 a 100 m a Douala : meme resultat que notre formule (2000 couples)', () => {
    const hasard = creerHasard(99);
    const couplesEnErreur: string[] = [];
    let plusGrandEcart = 0;

    for (let i = 0; i < NOMBRE_DE_POINTS; i++) {
      // Point A quelque part dans Douala
      const A = pointAuHasard(hasard, 3.9, 4.1, 9.6, 9.8);

      // Point B a une petite distance de A (entre 1 et 100 m), dans une direction au hasard
      const metres = 1 + 99 * hasard();
      const direction = 2 * Math.PI * hasard();
      const ecartEnDegres = (metres / RAYON_TERRE) * 180 / Math.PI;
      const B = {
        lat: A.lat + ecartEnDegres * Math.cos(direction),
        // On divise par cos(latitude) car les degres de longitude sont plus courts loin de l'equateur
        lon: A.lon + ecartEnDegres * Math.sin(direction) / Math.cos(enRadians(A.lat)),
      };

      const attendu = haversine(A, B);
      const ecart = Math.abs(distance(A, B) - attendu);

      // Meme astuce qu'a l'etape 1 : "!(ecart <= ...)" attrape aussi NaN
      if (!(ecart <= tolerance(attendu))) {
        couplesEnErreur.push('distance ' + attendu.toFixed(3) + ' m, ecart ' + ecart + ' m');
      }
      if (ecart > plusGrandEcart) {
        plusGrandEcart = ecart;
      }
    }

    const message = couplesEnErreur.length + ' couples sur ' + NOMBRE_DE_POINTS
      + ' hors tolerance, plus grand ecart : ' + plusGrandEcart + ' m';
    expect(couplesEnErreur.slice(0, 5), message).toEqual([]);
  });
});
