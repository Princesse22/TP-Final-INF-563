
import { describe, expect, test } from 'vitest';
import { tarif } from '@/domain/tarif';

// 10 h 00 à Douala (= 09 h 00 UTC) : tarif de jour
const JOUR = new Date('2026-11-23T09:00:00Z');

describe('tarif — exemples nominaux (à compléter par vos propres classes et valeurs limites)', () => {
  test.each([
    // distanceM, attenteSec, montant attendu
    [800, 0, 500],   // course courte : montant minimum
    [2600, 0, 600],  // 300 + 4 tranches × 75 = 600
  ])('distance %i m, attente %i s → %i FCFA', (distanceM, attenteSec, attendu) => {
    expect(tarif(distanceM, attenteSec, JOUR).montant).toBe(attendu);
  });
});
