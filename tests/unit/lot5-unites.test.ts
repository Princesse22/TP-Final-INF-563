import { describe, expect, test } from 'vitest';
import { commission, estEligible } from '@/domain/regles';
import type { Chauffeur } from '@/domain/modeles';
import { distance } from '@/domain/geo';
import { minutesAttente, tarif } from '@/domain/tarif';

const RAYON_TERRE_M = 6_371_000;
const JOUR = new Date('2026-11-23T09:00:00Z');

function chauffeur(position: Chauffeur['position']): Chauffeur {
  return {
    id: 'chf-test',
    nom: 'Jean Mbarga',
    telephone: '+237699123456',
    permis: 'LT1234567',
    plaque: 'LT 123 AB',
    dateNaissance: '1990-05-15',
    anneeMoto: 2022,
    position,
    disponible: true,
    suspendu: false,
    avertissements: 0,
    nbCourses: 10,
    notes: [5],
    revenusNets: 0,
  };
}

describe('Lot 5 — conversions et unités', () => {
  test('un degré de latitude correspond à R × π / 180 mètres', () => {
    const attendu = RAYON_TERRE_M * Math.PI / 180;
    const obtenu = distance({ lat: 0, lon: 0 }, { lat: 1, lon: 0 });

    expect(Math.abs(obtenu - attendu)).toBeLessThanOrEqual(0.001);
  });


  test.each([
    { distanceM: 2999, attendu: true },
    { distanceM: 3001, attendu: false },
  ])('le rayon d’attribution de 3 km est mesuré en mètres ($distanceM m)', ({ distanceM, attendu }) => {
    const depart = { lat: 0, lon: 0 };
    const position = { lat: distanceM / RAYON_TERRE_M * 180 / Math.PI, lon: 0 };

    expect(estEligible(chauffeur(position), depart)).toBe(attendu);
  });

  test.each([
    { distanceM: 0, montant: 500 },
    { distanceM: 2001, montant: 525 },
    { distanceM: 2600, montant: 600 },
    { distanceM: 3501, montant: 750 },
  ])('le tarif de $distanceM m est exprimé en FCFA entiers, par multiples de 25', ({ distanceM, montant }) => {
    const obtenu = tarif(distanceM, 0, JOUR).montant;

    expect(obtenu).toBe(montant);
    expect(Number.isInteger(obtenu)).toBe(true);
    expect(obtenu % 25).toBe(0);
  });

  test.each([
    { secondes: 0, minutes: 0 },
    { secondes: 180, minutes: 0 },
    { secondes: 181, minutes: 1 },
    { secondes: 240, minutes: 1 },
    { secondes: 241, minutes: 2 },
    { secondes: 3600, minutes: 57 },
  ])('ANO-EF-TAR-04 : $secondes secondes correspondent à $minutes minutes facturées', ({ secondes, minutes }) => {
    expect(minutesAttente(secondes)).toBe(minutes);
  });

  test('ANO-EF-PAI-05 : 15 % de 525 FCFA s’arrondit à 79 FCFA', () => {
    expect(commission(525)).toBe(79);
  });
});
