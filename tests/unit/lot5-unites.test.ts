import { describe, expect, test } from 'vitest';
import { distance } from '@/domain/geo';
import { minutesAttente, tarif } from '@/domain/tarif';
import { commission, estEligible } from '@/domain/regles';
import type { Chauffeur } from '@/domain/modeles';

const RAYON_TERRE = 6371000;

describe('secondes -> minutes : attente facturee (EF-TAR-04)', () => {

  // minutes = 0 si attente <= 180, sinon arrondi au-dessus de (attente - 180) / 60
  test.each([
    [0, 0],
    [180, 0],    
    [181, 1],    
    [240, 1],    
    [241, 2],    
    [3600, 57],  
  ])('ANO-ATT-01 attente de %i s -> %i minute(s) facturee(s)', (secondes, minutesAttendues) => {
    expect(minutesAttente(secondes)).toBe(minutesAttendues);
  });
});

describe('kilometres -> metres : rayon d\'attribution de 3 km (EF-ATT-01)', () => {
  const depart = { lat: 4.05, lon: 9.76 };

  // Fabrique un chauffeur eligible en tout point, place a "metres" au nord du depart
  function chauffeurA(metres: number): Chauffeur {
    const ecartEnDegres = (metres / RAYON_TERRE) * 180 / Math.PI;
    return {
      id: 'chf-test', nom: 'Test', telephone: '+237699999999', permis: 'LT1234567', plaque: 'LT 123 AB',
      dateNaissance: '1990-01-01', anneeMoto: 2022,
      position: { lat: depart.lat + ecartEnDegres, lon: depart.lon },
      disponible: true, suspendu: false, avertissements: 0, nbCourses: 12, notes: [5], revenusNets: 0,
    };
  }

  // on encadre la limite avec 2999 m et 3001 m
  test('un chauffeur a 2999 m est eligible', () => {
    expect(estEligible(chauffeurA(2999), depart)).toBe(true);
  });

  test('un chauffeur a 3001 m n\'est pas eligible', () => {
    expect(estEligible(chauffeurA(3001), depart)).toBe(false);
  });
});

describe('degres -> radians -> metres (EF-TAR-01)', () => {

  test('1 degre de latitude le long d\'un meridien = R x pi / 180 = 111 194,93 m', () => {
    const attendu = RAYON_TERRE * Math.PI / 180;
    const calcule = distance({ lat: 0, lon: 9 }, { lat: 1, lon: 9 });

    // Ecart relatif : (ecart / valeur attendue), au plus un milliardieme
    expect(Math.abs(calcule - attendu) / attendu).toBeLessThanOrEqual(0.000000001);
  });
});

describe('FCFA entiers : pas de centimes', () => {

  test('le montant d\'une course est toujours entier, multiple de 25 et au moins 500', () => {
    const jour = new Date('2026-11-23T09:00:00Z');
    const attentes = [0, 60, 179, 180, 181, 600];

    // On parcourt les distances de 0 a 30 000 m (pas de 137 m) avec plusieurs attentes
    for (let d = 0; d <= 30000; d += 137) {
      for (const attente of attentes) {
        const montant = tarif(d, attente, jour).montant;

        expect(Number.isInteger(montant)).toBe(true);
        expect(montant % 25).toBe(0);
        expect(montant).toBeGreaterThanOrEqual(500);
      }
    }
  });

  test('la commission est toujours entiere (montants de 500 a 10 000 FCFA)', () => {
    for (let montant = 500; montant <= 10000; montant += 25) {
      expect(Number.isInteger(commission(montant))).toBe(true);
    }
  });
});