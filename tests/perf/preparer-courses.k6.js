/**
 * Lot 7 — S2 : préparation de S3 et S4, 10 000 courses payées créées par l'API.
 * Auteur : Jovanny (G03). Référence unique : cahier des charges v1.0, F4, F5, F7, § 4.1, § 5.
 * Conception : docs/lot7/etape0-conception.md, § 5 (S2).
 *
 * Énoncé, lot 7 : « lancez l'application avec MongoDB et créez d'abord 10 000 courses en base ».
 * ENF-PERF-02 parle de « 10 000 courses payées » : chaque course suit le cycle de F5 jusqu'au paiement.
 * - Un utilisateur virtuel, une course après l'autre : une course demande un chauffeur disponible,
 *   et il ne le redevient qu'après le paiement (EF-ATT-04, EF-PAI-05).
 * - Course paire : Aïcha, départ au point de Paul Ngô (chf-1). Course impaire : Jean-Paul, départ au
 *   point de Brice Tchoumi (chf-4). Chacun est le seul chauffeur éligible à 3 km de son point
 *   (EF-ATT-01, 02).
 * - Trace de 2 points sur le méridien du départ, à 2 400,3 m l'un de l'autre : 2 400 m facturés
 *   (EF-PAI-01), 525 FCFA de jour (EF-PAI-02) ; attente 0 s ; paiement par MTN.
 * - Chaque étape doit renvoyer le statut et l'état attendus ; au premier écart, le script s'arrête.
 * - Au départ, la base ne contient que les données de démonstration ; à la fin, 10 001 courses
 *   payées, avec crs-demo-1. Le script refuse donc de tourner deux fois sur la même base.
 * - L'adresse d'une action contient l'identifiant de sa course. Les mesures sont donc regroupées par
 *   action (étiquette name), et l'étiquette url n'est pas collectée : sans cela, k6 créait plus de
 *   400 000 séries de mesures (docs/lot7/etape3-statistiques.md, § 3 ; corrigé à l'étape 6).
 *
 * L'application tourne sur MongoDB (docs/lot7/etape3-statistiques.md) :
 *   MONGODB_URI=mongodb://mongo:27017 docker compose -f tests/perf/docker-compose.yml up -d mongo app
 *   docker compose -f tests/perf/docker-compose.yml run --rm k6 run --quiet \
 *     --summary-export=resultats/preparer-courses-g03.json preparer-courses.k6.js
 */
import http from 'k6/http';
import exec from 'k6/execution';
import { check } from 'k6';
import {
  ADMIN, AICHA, BASE, BRICE_TCHOUMI, JEAN_PAUL, PAUL_NGO, auNord, connecter, entetes,
} from './outils/donnees.js';

const NB_COURSES = 10000;
const LONGUEUR_TRACE_M = 2400.3;
const DISTANCE_M = 2400; // arrondi au mètre (EF-PAI-01)
const MONTANT = 525; // 300 + 3 tranches × 75 (EF-TAR-03 à 07), de jour

export const options = {
  scenarios: {
    preparation: { executor: 'per-vu-iterations', vus: 1, iterations: NB_COURSES, maxDuration: '1h' },
  },
  thresholds: { checks: ['rate==1'] },
  // Étiquettes système par défaut de k6, sauf url (voir l'en-tête).
  systemTags: ['proto', 'subproto', 'status', 'method', 'name', 'group', 'check', 'error', 'error_code',
    'tls_version', 'scenario', 'service', 'expected_response'],
};

function lire(r) {
  try {
    return r.json();
  } catch (e) {
    return null;
  }
}

/** Au premier écart, tout s'arrête : sans ses 10 000 courses, S3 et S4 n'auraient pas de sens. */
function exiger(i, etape, r, conforme) {
  if (!check(r, { [etape]: () => conforme })) {
    exec.test.abort(`course ${i} : « ${etape} » non obtenu ; statut ${r.status} : ${String(r.body).slice(0, 300)}`);
  }
}

export function setup() {
  const jetons = {
    admin: connecter(ADMIN), aicha: connecter(AICHA), jeanPaul: connecter(JEAN_PAUL),
    paulNgo: connecter(PAUL_NGO), briceTchoumi: connecter(BRICE_TCHOUMI),
  };
  const r = http.get(`${BASE}/api/admin/courses`, { headers: entetes(jetons.admin) });
  const courses = lire(r);
  if (r.status !== 200 || !Array.isArray(courses)) throw new Error(`liste des courses : statut ${r.status}`);
  if (courses.length !== 1 || courses[0].id !== 'crs-demo-1') {
    throw new Error(`la base doit ne contenir que crs-demo-1 ; elle contient ${courses.length} courses`);
  }
  // Passerelle simulée : succès, sans latence (CdC § 4.1).
  const p = http.post(`${BASE}/api/test/passerelle`, JSON.stringify({ mode: 'ok', latenceMs: 0 }), { headers: entetes() });
  if (p.status !== 200) throw new Error(`réglage de la passerelle : statut ${p.status}`);
  return jetons;
}

export default function (jetons) {
  const i = exec.scenario.iterationInTest;
  const pair = i % 2 === 0;
  const jetonPassager = pair ? jetons.aicha : jetons.jeanPaul;
  const chauffeur = pair ? PAUL_NGO : BRICE_TCHOUMI;
  const jetonChauffeur = pair ? jetons.paulNgo : jetons.briceTchoumi;
  const depart = chauffeur.position;
  const fin = auNord(depart, LONGUEUR_TRACE_M);

  let r = http.post(`${BASE}/api/courses`, JSON.stringify({ depart, arrivee: fin }), { headers: entetes(jetonPassager) });
  let c = lire(r);
  exiger(i, 'créer : 201, DEMANDEE', r, r.status === 201 && c !== null && c.etat === 'DEMANDEE' && typeof c.id === 'string');

  const chemin = `${BASE}/api/courses/${encodeURIComponent(c.id)}`;
  const agir = (action, jeton, corps) => http.post(`${chemin}/${action}`, JSON.stringify(corps || {}),
    { headers: entetes(jeton), tags: { name: `${BASE}/api/courses/{id}/${action}` } });

  r = agir('attribuer', jetonPassager);
  c = lire(r);
  exiger(i, 'attribuer : 200, ACCEPTEE, chauffeur du point de départ', r,
    r.status === 200 && c !== null && c.etat === 'ACCEPTEE' && c.chauffeurId === chauffeur.id);

  r = agir('arriver', jetonChauffeur);
  c = lire(r);
  exiger(i, 'arriver : 200, ARRIVEE', r, r.status === 200 && c !== null && c.etat === 'ARRIVEE');

  r = agir('demarrer', jetonChauffeur);
  c = lire(r);
  exiger(i, 'démarrer : 200, EN_COURS', r, r.status === 200 && c !== null && c.etat === 'EN_COURS');

  r = agir('terminer', jetonChauffeur, { trace: [depart, fin], attenteSec: 0 });
  c = lire(r);
  exiger(i, 'terminer : 200, TERMINEE, 2 400 m, 525 FCFA', r, r.status === 200 && c !== null
    && c.etat === 'TERMINEE' && c.distanceM === DISTANCE_M && c.montant === MONTANT);

  r = agir('payer', jetonPassager, { operateur: 'MTN' });
  c = lire(r);
  exiger(i, 'payer par MTN : 200, PAYEE', r, r.status === 200 && c !== null && c.etat === 'PAYEE');

  if ((i + 1) % 1000 === 0) console.log(`${i + 1} courses payées`);
}

export function teardown(jetons) {
  const r = http.get(`${BASE}/api/admin/courses?statut=PAYEE`, { headers: entetes(jetons.admin) });
  const payees = lire(r);
  const n = Array.isArray(payees) ? payees.length : -1;
  console.log(`courses payées en base : ${n}`);
  check(n, { 'à la fin : 10 001 courses payées': x => x === NB_COURSES + 1 });
}
