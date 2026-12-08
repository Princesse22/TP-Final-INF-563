/**
 * Lot 7 — S3 : ANO-ENF-PERF-02, statistiques avec 10 000 courses payées.
 * Auteur : Jovanny (G03). Référence unique : cahier des charges v1.0, ENF-PERF-02, § 5.
 * Conception : docs/lot7/etape0-conception.md, § 5 (S3) et § 7 (A1, A4).
 *
 * ENF-PERF-02 : « GET /api/admin/stats : p95 < 500 ms avec 10 000 courses payées en base ».
 * - Données : les 10 001 courses payées de S2 (crs-demo-1 et 10 000, A4) ; sinon la préparation
 *   s'arrête avant toute mesure.
 * - Charge (A1) : un administrateur, 50 appels l'un après l'autre, avec un jeton obtenu une fois.
 * - Seuil : p(95) < 500, sur les seuls appels aux statistiques (pas sur la préparation).
 * - Contrôle : statut 200, compté à part du seuil. Les totaux (EF-ADM-02) sont vérifiés par
 *   totaux-statistiques.k6.js, un test conforme : un test, une cause.
 *
 * Étiquette ANO- posée après l'échec observé sur G03 le 08/12/2026 : p95 = 2,3 s. Le seuil doit
 * rester manqué sur G03 (docs/lot7/etape3-statistiques.md).
 *
 * Après S2, sur MongoDB :
 *   docker compose -f tests/perf/docker-compose.yml run --rm k6 run --quiet \
 *     --summary-export=resultats/ANO-ENF-PERF-02-statistiques-g03.json ANO-ENF-PERF-02-statistiques.k6.js
 */
import http from 'k6/http';
import { check } from 'k6';
import { ADMIN, BASE, connecter, entetes } from './outils/donnees.js';

const NB_PAYEES = 10001;

export const options = {
  scenarios: {
    'ANO-ENF-PERF-02': { executor: 'per-vu-iterations', vus: 1, iterations: 50, maxDuration: '30m' },
  },
  thresholds: {
    'http_req_duration{scenario:ANO-ENF-PERF-02}': ['p(95)<500'],
  },
  summaryTrendStats: ['avg', 'min', 'med', 'max', 'p(90)', 'p(95)', 'p(99)'],
};

export function setup() {
  const jeton = connecter(ADMIN);
  const r = http.get(`${BASE}/api/admin/courses?statut=PAYEE`, { headers: entetes(jeton) });
  let payees = null;
  try {
    payees = r.json();
  } catch (e) {
    payees = null;
  }
  if (r.status !== 200 || !Array.isArray(payees)) throw new Error(`liste des courses payées : statut ${r.status}`);
  if (payees.length !== NB_PAYEES) throw new Error(`il faut 10 001 courses payées en base (S2) ; il y en a ${payees.length}`);
  return { jeton };
}

export default function ({ jeton }) {
  const r = http.get(`${BASE}/api/admin/stats`, { headers: entetes(jeton) });
  check(r, { 'statut 200': x => x.status === 200 });
}
