/**
 * Lot 7 — S3 : ANO-ENF-PERF-02, statistiques avec 10 000 courses payées ; contrôles d'EF-ADM-02.
 * Auteur : Jovanny (G03). Référence unique : cahier des charges v1.0, ENF-PERF-02, EF-ADM-02, § 5.
 * Conception : docs/lot7/etape0-conception.md, § 5 (S3) et § 7 (A1, A4).
 *
 * ENF-PERF-02 : « GET /api/admin/stats : p95 < 500 ms avec 10 000 courses payées en base ».
 * - Charge (A1) : un administrateur, 50 appels l'un après l'autre, avec un jeton obtenu une fois.
 * - Seuil : p(95) < 500, sur les seuls appels aux statistiques (pas sur la préparation).
 * - Contrôles (EF-ADM-02), à part du seuil :
 *   - nbCourses = 10 001 (crs-demo-1 et les 10 000 courses de S2, A4) ;
 *   - chiffreAffaires = 600 + 10 000 × 525 = 5 250 600 FCFA ;
 *   - commissions, et revenus nets de chaque chauffeur : sommes exactes calculées sur la liste des
 *     courses PAYEE (GET /api/admin/courses?statut=PAYEE). Pas les 790 090 FCFA que donnerait le CdC
 *     (90 + 10 000 × 79) : le contrôle mêlerait le défaut d'EF-PAI-05, déjà démontré aux lots 4 et 6
 *     (un test, une cause) ;
 *   - Paul Ngô (chf-1) : 5 001 courses ; Brice Tchoumi (chf-4) : 5 000.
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
import { ADMIN, BASE, BRICE_TCHOUMI, PAUL_NGO, connecter, entetes } from './outils/donnees.js';

const NB_PAYEES = 10001;
const CHIFFRE_AFFAIRES = 600 + 10000 * 525;
const PAR_CHAUFFEUR = [
  { chauffeur: PAUL_NGO, nbCourses: 5001 },
  { chauffeur: BRICE_TCHOUMI, nbCourses: 5000 },
];

export const options = {
  scenarios: {
    'ANO-ENF-PERF-02': { executor: 'per-vu-iterations', vus: 1, iterations: 50, maxDuration: '30m' },
  },
  thresholds: {
    'http_req_duration{scenario:ANO-ENF-PERF-02}': ['p(95)<500'],
  },
  summaryTrendStats: ['avg', 'min', 'med', 'max', 'p(90)', 'p(95)', 'p(99)'],
};

function lire(r) {
  try {
    return r.json();
  } catch (e) {
    return null;
  }
}

export function setup() {
  const jeton = connecter(ADMIN);
  const r = http.get(`${BASE}/api/admin/courses?statut=PAYEE`, { headers: entetes(jeton) });
  const payees = lire(r);
  if (r.status !== 200 || !Array.isArray(payees)) throw new Error(`liste des courses payées : statut ${r.status}`);
  if (payees.length !== NB_PAYEES) throw new Error(`il faut 10 001 courses payées en base (S2) ; il y en a ${payees.length}`);
  const sommes = { chiffreAffaires: 0, commissions: 0, revenusNets: {} };
  for (const c of payees) {
    sommes.chiffreAffaires += c.montant;
    sommes.commissions += c.commission;
    sommes.revenusNets[c.chauffeurId] = (sommes.revenusNets[c.chauffeurId] || 0) + c.montant - c.commission;
  }
  // Précondition : chaque course de S2 vaut 525 FCFA, sinon l'oracle du chiffre d'affaires ne tient plus.
  if (sommes.chiffreAffaires !== CHIFFRE_AFFAIRES) {
    throw new Error(`les courses payées totalisent ${sommes.chiffreAffaires} FCFA, au lieu de ${CHIFFRE_AFFAIRES}`);
  }
  return { jeton, sommes };
}

export default function ({ jeton, sommes }) {
  const r = http.get(`${BASE}/api/admin/stats`, { headers: entetes(jeton) });
  const s = lire(r);
  const ligne = id => (s && Array.isArray(s.parChauffeur) ? s.parChauffeur.find(e => e.id === id) : undefined);
  check(r, { 'statut 200': x => x.status === 200 });
  const controles = {
    'EF-ADM-02 : nbCourses = 10 001': () => s !== null && s.nbCourses === NB_PAYEES,
    'EF-ADM-02 : chiffreAffaires = 5 250 600': () => s !== null && s.chiffreAffaires === CHIFFRE_AFFAIRES,
    'EF-ADM-02 : commissions = somme des commissions enregistrées': () => s !== null && s.commissions === sommes.commissions,
  };
  for (const { chauffeur, nbCourses } of PAR_CHAUFFEUR) {
    controles[`EF-ADM-02 : ${chauffeur.nom} (${chauffeur.id}), ${nbCourses} courses et ses revenus nets`] = () => {
      const e = ligne(chauffeur.id);
      return e !== undefined && e.nom === chauffeur.nom && e.nbCourses === nbCourses
        && e.revenusNets === sommes.revenusNets[chauffeur.id];
    };
  }
  check(s, controles);
}
