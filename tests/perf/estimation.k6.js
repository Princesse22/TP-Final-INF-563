/**
 * Lot 7 — S1 : ENF-PERF-01, estimations sous 20 utilisateurs virtuels. Remplace l'exemple fourni.
 * Auteur : Jovanny (G03). Référence unique : cahier des charges v1.0, ENF-PERF-01, EF-TAR-08, EF-TAR-09,
 * § 4.1. Conception : docs/lot7/etape0-conception.md, § 5 (S1).
 *
 * ENF-PERF-01 : POST /api/estimations, « latence p95 < 300 ms et taux d'erreur < 1 % sous 20
 * utilisateurs virtuels pendant 1 minute ».
 * - Charge : exactement 20 utilisateurs virtuels pendant 1 min, sans pause, sans montée ni descente.
 * - Requêtes : un trajet différent à chaque itération (outils/donnees.js), donc le cache ne répond
 *   jamais. Tous restent sous les 30 000 m (EF-TAR-08) : chaque réponse doit être un 200.
 * - Seuils : les objectifs du CdC (séance 12, diapo 289), sur les seules requêtes du scénario.
 * - Contrôles : statut et forme de la réponse (EF-TAR-09), comptés à part des seuils.
 *
 * Chaque mesure se fait sur un serveur qui vient de démarrer. Sur le même serveur, une nouvelle
 * exécution enverrait les mêmes trajets, que le cache garde 5 minutes (§ 1.2).
 *
 * Depuis la racine du dépôt (docs/lot7/etape2-s1-estimations.md) :
 *   docker compose -f tests/perf/docker-compose.yml up -d app
 *   docker compose -f tests/perf/docker-compose.yml run --rm k6 run \
 *     --summary-export=resultats/estimation-g03.json estimation.k6.js
 */
import http from 'k6/http';
import exec from 'k6/execution';
import { check } from 'k6';
import { BASE, entetes, trajet } from './outils/donnees.js';

export const options = {
  scenarios: {
    estimations: { executor: 'constant-vus', vus: 20, duration: '1m' },
  },
  thresholds: {
    'http_req_duration{scenario:estimations}': ['p(95)<300'],
    'http_req_failed{scenario:estimations}': ['rate<0.01'],
  },
  summaryTrendStats: ['avg', 'min', 'med', 'max', 'p(90)', 'p(95)', 'p(99)'],
};

/** Trajet de P1a (lot 6) : le serveur est interrogé une fois avant la mesure, hors des seuils. */
const P1A = { depart: { lat: 4.0511, lon: 9.7679 }, arrivee: { lat: 4.0612, lon: 9.7861 } };

export function setup() {
  const r = http.post(`${BASE}/api/estimations`, JSON.stringify({ ...P1A, attenteSec: 0 }), { headers: entetes() });
  if (r.status !== 200) throw new Error(`l'application ne répond pas comme prévu : statut ${r.status}`);
}

/** EF-TAR-09 : { distanceM, montant, detail: { tranches, minutesAttente, nuit } }. */
function formeEstimation(r) {
  let c;
  try {
    c = r.json();
  } catch (e) {
    return false;
  }
  const nombre = x => typeof x === 'number' && Number.isFinite(x);
  return c !== null && typeof c === 'object' && nombre(c.distanceM) && nombre(c.montant)
    && c.detail !== null && typeof c.detail === 'object'
    && nombre(c.detail.tranches) && nombre(c.detail.minutesAttente) && typeof c.detail.nuit === 'boolean';
}

export default function () {
  const { depart, arrivee } = trajet(exec.scenario.iterationInTest);
  const r = http.post(`${BASE}/api/estimations`, JSON.stringify({ depart, arrivee, attenteSec: 0 }), { headers: entetes() });
  check(r, {
    'statut 200': x => x.status === 200,
    'réponse { distanceM, montant, detail }': formeEstimation,
  });
}
