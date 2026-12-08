/**
 * Lot 7 — vérification de comparer-instantanes.mjs (S5, étape 4).
 * Auteur : Jovanny (G03).
 *
 * Fabrique deux instantanés de la mémoire d'un processus Node dont le cache a 5 000, puis 20 000
 * entrées. Les clés sont construites comme dans src/services/services.ts (ligne 64), donc en chaînes
 * concaténées. Une autre Map, de 300 entrées, sert de témoin.
 * Attendu de comparer-instantanes.mjs : 5 000, puis 20 000 entrées dans le cache, dont les clés sont
 * presque toutes des chaînes concaténées (V8 en aplatit parfois une quand il doit la comparer à une
 * autre), et un cache qui porte 100 % de la croissance.
 *
 * Usage, dans Docker, depuis la racine du dépôt, avec un dossier de travail hors du dépôt :
 *   docker run --rm --name bendskin-lot7-essai -v "<dossier>:/essai" \
 *     -v "$PWD/tests/perf/outils:/outils:ro" bendskin-lot7-app:g03 sh -c 'cd /essai \
 *     && node /outils/fabrique-instantanes.mjs a.heapsnapshot b.heapsnapshot \
 *     && node /outils/comparer-instantanes.mjs a.heapsnapshot b.heapsnapshot'
 */
import v8 from 'node:v8';

/** Même forme que l'objet du cache de G03 : la Map est sous la propriété « entrees ». */
class CacheEstimations {
  constructor() { this.max = 1000; this.ttlMs = 300000; this.entrees = new Map(); }
}
const cache = new CacheEstimations();
const temoin = new Map();
for (let i = 0; i < 300; i++) temoin.set(`temoin-${i}`, { i });
globalThis.retenus = { cache, temoin };

function remplir(jusqua) {
  for (let i = cache.entrees.size; i < jusqua; i++) {
    const depart = { lat: 4 + (i % 1000) / 10000, lon: 9.7 + Math.floor(i / 1000) / 10000 };
    const arrivee = { lat: depart.lat + 0.01, lon: depart.lon + 0.02 };
    const cle = `${depart.lat},${depart.lon}|${arrivee.lat},${arrivee.lon}|0|jour`;
    cache.entrees.set(cle, {
      v: { distanceM: 1000 + i, montant: 300, detail: { tranches: 1, minutesAttente: 0, nuit: false } },
      expire: 1795424700000,
    });
  }
}

const [premier, second] = process.argv.slice(2);
if (!premier || !second) {
  console.error('usage : node fabrique-instantanes.mjs <premier instantané> <second instantané>');
  process.exit(2);
}
remplir(5000);
v8.writeHeapSnapshot(premier);
remplir(20000);
v8.writeHeapSnapshot(second);
console.log(`entrées : ${cache.entrees.size} ; une clé : ${[...cache.entrees.keys()][12345]}`);
