/**
 * Lot 7 — S5 : ENF-PERF-03, charge de l'endurance (30 min à 200 estimations par seconde).
 * Auteur : Jovanny (G03). Référence unique : cahier des charges v1.0, ENF-PERF-03, § 1.2 (cache des
 * estimations), EF-TAR-08, EF-TAR-09, § 4.1. Conception : docs/lot7/etape0-conception.md, § 5 (S5)
 * et § 7 (A2, A3).
 *
 * ENF-PERF-03 : « La mémoire du serveur reste stable (pas de croissance continue) lors d'un test
 * d'endurance de 30 minutes à charge constante ».
 * - Charge (A2) : 200 estimations par seconde pendant 30 min, exécuteur constant-arrival-rate avec
 *   20 utilisateurs virtuels réservés. Le débit reste fixé même si le serveur ralentit. Il vaut 0,08
 *   du débit maximal mesuré par S1 (2 532 par seconde) : loin de la saturation (file M/M/1).
 * - Requêtes : comme S1, un trajet différent à chaque itération, soit 360 000 trajets, 360 fois la
 *   limite de 1 000 entrées du cache (§ 1.2). Un cache conforme n'en garde jamais plus de 1 000.
 * - Horloge fixée à T0 (§ 4.1), comme partout au lot 7 : vues du serveur, les entrées du cache
 *   n'expirent jamais. S5 éprouve donc la borne de 1 000 entrées, pas la durée de vie de 5 min.
 * - Contrôles : statut et forme de la réponse (EF-TAR-09), comptés à part.
 *
 * Ce script ne fait que la charge : il n'a pas de seuil. La mémoire se relève hors de k6, et le
 * critère A3 s'applique par ANO-ENF-PERF-03-endurance.sh, qui lance ce script. Étiquette ANO- posée
 * après l'échec observé le 08/12 : docs/lot7/etape4-endurance.md.
 */
import http from 'k6/http';
import exec from 'k6/execution';
import { check } from 'k6';
import { BASE, entetes, trajet } from './outils/donnees.js';

export const options = {
  scenarios: {
    'ANO-ENF-PERF-03': {
      executor: 'constant-arrival-rate', rate: 200, timeUnit: '1s', duration: '30m',
      preAllocatedVUs: 20, maxVUs: 20,
    },
  },
  summaryTrendStats: ['avg', 'min', 'med', 'max', 'p(90)', 'p(95)', 'p(99)'],
};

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
