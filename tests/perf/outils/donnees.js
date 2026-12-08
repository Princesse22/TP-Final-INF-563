/**
 * Lot 7 — données du cahier des charges et trajets des scénarios k6.
 * Auteur : Jovanny (G03). Référence unique : cahier des charges v1.0, § 1.2, § 4.1, § 5.
 * Conception : docs/lot7/etape0-conception.md.
 *
 * Positions de chf-1 et chf-4 : celle de Paul Ngô est au § 5 ; celle de Brice Tchoumi est lue dans les
 * données de démonstration de l'application. Ce sont des entrées, pas des résultats attendus (lot 6).
 */
import http from 'k6/http';

/** Adresse de l'application vue depuis le conteneur k6 (réseau Docker du lot 7). */
export const BASE = __ENV.BASE_URL || 'http://app:3000';

/** T0 = 23/11/2026 à 10 h 00 à Douala (UTC+1), comme aux lots 4 et 6 (séance 9, diapo 205). */
export const T0 = '2026-11-23T09:00:00.000Z';

/** En-têtes de chaque requête : corps JSON, horloge fixée (CdC § 4.1), jeton s'il y en a un (EF-AUT-03). */
export function entetes(jeton) {
  const h = { 'Content-Type': 'application/json', 'X-Test-Now': T0 };
  if (jeton) h.Authorization = `Bearer ${jeton}`;
  return h;
}

// Comptes de démonstration (CdC § 5).
export const MOT_DE_PASSE_DEMO = 'motdepasse-demo';
export const ADMIN = { telephone: '+237600000000', motDePasse: 'admin-bendskin-2026' };
export const AICHA = { nom: 'Aïcha Mbarga', telephone: '+237677000001', motDePasse: MOT_DE_PASSE_DEMO };
export const JEAN_PAUL = { nom: 'Jean-Paul Essomba', telephone: '+237677000002', motDePasse: MOT_DE_PASSE_DEMO };
export const PAUL_NGO = {
  id: 'chf-1', nom: 'Paul Ngô', telephone: '+237699000001', motDePasse: MOT_DE_PASSE_DEMO,
  position: { lat: 4.0511, lon: 9.7679 },
};
export const BRICE_TCHOUMI = {
  id: 'chf-4', nom: 'Brice Tchoumi', telephone: '+237699000004', motDePasse: MOT_DE_PASSE_DEMO,
  position: { lat: 4.07, lon: 9.74 },
};

/** Connexion (EF-AUT-02) : renvoie le jeton ; une connexion refusée arrête le script. */
export function connecter(compte) {
  const r = http.post(
    `${BASE}/api/auth/connexion`,
    JSON.stringify({ telephone: compte.telephone, motDePasse: compte.motDePasse }),
    { headers: entetes() },
  );
  if (r.status !== 200) throw new Error(`connexion impossible pour ${compte.telephone} : statut ${r.status}`);
  return r.json('token');
}

/** Rayon terrestre du CdC (§ 1.2), en mètres. */
export const RAYON_TERRE_M = 6371000;

/** Point à `metres` au nord de `p`, sur son méridien : la haversine y vaut R·Δφ (solution manufacturée). */
export function auNord(p, metres) {
  return { lat: p.lat + (metres / RAYON_TERRE_M) * (180 / Math.PI), lon: p.lon };
}

// Carré de Douala où tirer les trajets : lat [4,00 ; 4,10], lon [9,65 ; 9,80]. Le plus long trajet y
// mesure 20,0 km, soit 25,0 km estimés, sous les 30 000 m (EF-TAR-08) : chaque requête doit valoir 200.
const LAT_MIN = 4.0;
const LON_MIN = 9.65;
const PAS = 0.0001; // degré, environ 11 m
const NB_LAT = 1000; // départs de 4,0000 à 4,0999
const NB_LON = 1500; // départs de 9,6500 à 9,7999

/** Nombre de trajets différents que fournit `trajet`. */
export const NB_TRAJETS = NB_LAT * NB_LON;

const arrondi4 = x => Math.round(x * 1e4) / 1e4;

/** Suite pseudo-aléatoire fixée (mulberry32) : même graine, même suite, d'une exécution à l'autre. */
function suiteFixee(graine) {
  let a = graine >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Le n-ième trajet, n de 0 à NB_TRAJETS − 1.
 * - Le départ parcourt une grille de pas 0,0001° : deux trajets n'ont jamais le même départ.
 * - L'arrivée est tirée par une suite fixée.
 * Aucun trajet ne se répète, aucun n'a son arrivée à son départ, et deux exécutions envoient les mêmes
 * trajets (séance 9, diapo 204).
 */
export function trajet(n) {
  if (!Number.isInteger(n) || n < 0 || n >= NB_TRAJETS) throw new Error(`trajet ${n} hors de la grille`);
  const depart = { lat: arrondi4(LAT_MIN + (n % NB_LAT) * PAS), lon: arrondi4(LON_MIN + Math.floor(n / NB_LAT) * PAS) };
  const alea = suiteFixee(n + 1);
  const arrivee = { lat: arrondi4(LAT_MIN + alea() * NB_LAT * PAS), lon: arrondi4(LON_MIN + alea() * NB_LON * PAS) };
  // Une distance nulle relève d'EF-TAR-01, un cas fonctionnel, pas du lot 7 (un test, une cause). Un seul
  // trajet de la grille (n = 1 000 571) tombait sur son départ : son arrivée est décalée d'un pas.
  if (arrivee.lat === depart.lat && arrivee.lon === depart.lon) {
    arrivee.lat = arrondi4(arrivee.lat + (arrivee.lat < LAT_MIN + (NB_LAT / 2) * PAS ? PAS : -PAS));
  }
  return { depart, arrivee };
}
