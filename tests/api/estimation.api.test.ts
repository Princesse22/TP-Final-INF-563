/**
 * EXEMPLE — test d'API (niveau intégration, séance 12).
 * Les gestionnaires de routes sont appelés en processus avec le dépôt en mémoire.
 */
import { beforeEach, describe, expect, test } from 'vitest';
import { api, reinitialiser } from '../helpers/api';

beforeEach(reinitialiser);

describe('POST /api/estimations', () => {
  test('renvoie une distance et un montant pour une course dans Douala', async () => {
    const r = await api('POST', '/api/estimations', {
      corps: { depart: { lat: 4.0511, lon: 9.7679 }, arrivee: { lat: 4.0612, lon: 9.7861 } },
      maintenant: '2026-11-23T09:00:00Z',
    });
    expect(r.statut).toBe(200);
    expect(r.donnees.distanceM).toBeGreaterThan(0);
    expect(r.donnees.montant % 25).toBe(0);
  });

  test('refuse des coordonnées invalides', async () => {
    const r = await api('POST', '/api/estimations', { corps: { depart: { lat: 95, lon: 9 }, arrivee: { lat: 4, lon: 9 } } });
    expect(r.statut).toBe(400);
  });
});
