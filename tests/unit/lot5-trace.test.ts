import { describe, expect, test } from 'vitest';
import { longueurTrace } from '@/domain/geo';

const RAYON_TERRE = 6371000;

// Fabrique une trace qui part de Douala et monte vers le nord.
// Chaque nombre du tableau "segments" est la longueur d'un morceau, en metres.
function traceVersLeNord(segments: number[]) {
  const trace = [{ lat: 4.0, lon: 9.7 }];

  for (const metres of segments) {
    const dernier = trace[trace.length - 1];
    const ecartEnDegres = (metres / RAYON_TERRE) * 180 / Math.PI;
    trace.push({ lat: dernier.lat + ecartEnDegres, lon: dernier.lon });
  }
  return trace;
}

describe('EF-PAI-01 - distance facturee (traces de longueur connue)', () => {

  test('un segment de 2600,2 m donne 2600 m', () => {
    expect(longueurTrace(traceVersLeNord([2600.2]))).toBe(2600);
  });

  // 2600,6 doit etre arrondi au plus proche, donc 2601 et pas 2600
  test('ANO-EF-PAI-01 un segment de 2600,6 m donne 2601 m (arrondi au plus proche)', () => {
    expect(longueurTrace(traceVersLeNord([2600.6]))).toBe(2601);
  });

  // 10 x 100,4 = 1004 m.
  // Si l'appli arrondissait chaque segment (100 m), elle trouverait 1000 m.
  test('ANO-EF-PAI-01 dix segments de 100,4 m donnent 1004 m (pas d\'arrondi a chaque segment)', () => {
    const segments = [100.4, 100.4, 100.4, 100.4, 100.4, 100.4, 100.4, 100.4, 100.4, 100.4];
    expect(longueurTrace(traceVersLeNord(segments))).toBe(1004);
  });

  // Relation metamorphique : faire le trajet dans l'autre sens ne change pas sa longueur
  test('la trace parcourue a l\'envers a la meme longueur', () => {
    const aller = traceVersLeNord([350.3, 1200.8, 75.5]);
    const retour = [...aller].reverse();

    expect(longueurTrace(retour)).toBe(longueurTrace(aller));
  });
});
