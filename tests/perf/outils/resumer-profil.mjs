/**
 * Lot 7 — S6 : résumé d'un profil du processeur de Node (fichier .cpuprofile de --cpu-prof).
 * Auteur : Jovanny (G03). Conception : docs/lot7/etape0-conception.md, § 5 (S6).
 *
 * Usage : node resumer-profil.mjs <profil.cpuprofile> [pause minimale entre deux périodes, en s : 2]
 *
 * Complète le flame graph de Chrome DevTools (marche à suivre : docs/lot7/etape5-profil.md).
 * - Périodes d'activité : suites d'échantillons de JavaScript ou du ramasse-miettes « denses »,
 *   c'est-à-dire entourés d'au moins 10 ms d'activité dans les 100 ms centrées sur eux, séparées par
 *   plus de 2 s sans eux. profil-statistiques.sh sépare ainsi, par des pauses de 10 s, le démarrage,
 *   la connexion, les appels et l'arrêt. Les échantillons isolés, comme ceux des minuteurs du pilote
 *   MongoDB pendant les pauses, ne prolongent pas une période : leur temps est donné à part.
 * - La plus longue période (les appels) est répartie selon ce qui s'exécute à chaque échantillon :
 *   - (idle) : le fil principal attend, ici les réponses de MongoDB ;
 *   - (garbage collector) et (program) : le ramasse-miettes, puis V8 hors JavaScript ;
 *   - JavaScript, selon le fichier de la fonction en cours : pilote MongoDB (mongodb, bson), Node
 *     (node:), Next.js, application compilée par Next.js (.next/server), fonctions natives de V8.
 * - Puis les fonctions les plus coûteuses, en temps propre et en temps inclusif (DevTools : Self
 *   Time et Total Time). Le code compilé par Next.js a des noms raccourcis : fichier, ligne et
 *   colonne le désignent.
 * La durée d'un échantillon va jusqu'à l'échantillon suivant, comme dans DevTools.
 */
import { readFileSync } from 'node:fs';
import { basename } from 'node:path';

const [fichier, pauseTexte = '2'] = process.argv.slice(2);
if (!fichier) {
  console.error('usage : node resumer-profil.mjs <profil.cpuprofile> [pause minimale en s]');
  process.exit(2);
}
const p = JSON.parse(readFileSync(fichier, 'utf8'));
const noeuds = new Map(p.nodes.map(n => [n.id, n]));
const parent = new Map();
for (const n of p.nodes) for (const c of n.children ?? []) parent.set(c, n.id);

// Instant de chaque échantillon (µs), puis sa durée : jusqu'à l'échantillon suivant.
const N = p.samples.length;
const t = new Float64Array(N);
let instant = p.startTime;
for (let i = 0; i < N; i++) { instant += p.timeDeltas[i]; t[i] = instant; }
const duree = i => Math.max(0, (i + 1 < N ? t[i + 1] : p.endTime) - t[i]);

const cadre = id => noeuds.get(id).callFrame;
const SPECIAUX = new Set(['(root)', '(idle)', '(program)', '(garbage collector)']);
const actif = id => { const f = cadre(id).functionName; return f === '(garbage collector)' || !SPECIAUX.has(f); };

function categorie(id) {
  const { functionName: f, url: u } = cadre(id);
  if (f === '(idle)') return 'attente (idle)';
  if (f === '(garbage collector)') return 'ramasse-miettes';
  if (f === '(program)' || f === '(root)') return 'V8 hors JavaScript (program)';
  if (/\/node_modules\/(mongodb|bson)\//.test(u)) return 'pilote MongoDB (mongodb, bson)';
  if (u.startsWith('node:')) return 'Node (node:)';
  if (u.includes('/node_modules/next/')) return 'Next.js';
  if (u.includes('/.next/server/')) return 'application compilée par Next.js (.next/server)';
  if (u.includes('/node_modules/')) return 'autres modules';
  if (u === '') return 'fonctions natives de V8';
  return 'autres fichiers';
}
function cle(id) {
  const { functionName: f, url: u, lineNumber: l, columnNumber: c } = cadre(id);
  if (SPECIAUX.has(f)) return f;
  return `${f || '(anonyme)'} ${u ? `${basename(u)}:${l + 1}:${c + 1}` : '(native)'}`;
}

// Échantillons denses : actifs, avec au moins SEUIL d'activité dans les 2 × DEMI_FENETRE centrées sur
// eux (deux index parcourent les échantillons actifs).
const DEMI_FENETRE = 50e3, SEUIL = 10e3; // µs
const actifs = [];
for (let i = 0; i < N; i++) if (actif(p.samples[i])) actifs.push(i);
const dense = new Uint8Array(N);
for (let k = 0, g = 0, d = 0, somme = 0; k < actifs.length; k++) {
  const i = actifs[k];
  for (; d < actifs.length && t[actifs[d]] <= t[i] + DEMI_FENETRE; d++) somme += duree(actifs[d]);
  for (; t[actifs[g]] < t[i] - DEMI_FENETRE; g++) somme -= duree(actifs[g]);
  if (somme >= SEUIL) dense[i] = 1;
}

// Périodes d'activité : suites d'échantillons denses, séparées par plus de `pause` sans eux.
const pause = Number(pauseTexte) * 1e6;
const periodes = [];
let courante = null, dernier = -Infinity;
for (const i of actifs) {
  if (!dense[i]) continue;
  if (!courante || t[i] - dernier > pause) { courante = { debut: i, fin: i }; periodes.push(courante); }
  courante.fin = i;
  dernier = t[i];
}
if (periodes.length === 0) { console.error(`${fichier} : aucune période d'activité`); process.exit(2); }
const etendue = q => t[q.fin] + duree(q.fin) - t[q.debut];
const analysee = periodes.reduce((a, b) => (etendue(b) > etendue(a) ? b : a));

// Activité (JavaScript et ramasse-miettes) de chaque période, et hors des périodes.
const activite = new Map(periodes.map(q => [q, 0]));
let horsPeriodes = 0;
for (const i of actifs) {
  const q = periodes.find(r => i >= r.debut && i <= r.fin);
  if (q) activite.set(q, activite.get(q) + duree(i)); else horsPeriodes += duree(i);
}

const s = us => (us / 1e6).toFixed(2).replace('.', ',');
const ms = us => String(Math.round(us / 1000)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
const pct = (x, total) => `${(100 * x / total).toFixed(1).replace('.', ',')} %`;
const intervalles = Array.from(p.timeDeltas).sort((a, b) => a - b);
console.log(`=== ${basename(fichier)} : ${N} échantillons sur ${s(p.endTime - p.startTime)} s, `
  + `intervalle médian ${(intervalles[N >> 1] / 1000).toFixed(2).replace('.', ',')} ms`);
console.log(`périodes d'activité (au moins 10 ms de JavaScript ou de ramasse-miettes sur 100 ms ; `
  + `séparées par plus de ${pauseTexte} s) :`);
periodes.forEach((q, k) => {
  console.log(`  ${k + 1} : de ${s(t[q.debut] - p.startTime)} à ${s(t[q.fin] + duree(q.fin) - p.startTime)} s, `
    + `soit ${s(etendue(q))} s, dont ${ms(activite.get(q))} ms d'activité`
    + `${q === analysee ? ' : la plus longue, analysée ci-dessous' : ''}`);
});
console.log(`activité hors des périodes (échantillons isolés) : ${ms(horsPeriodes)} ms`);

// Répartition et fonctions, sur la période analysée.
const total = etendue(analysee);
const parCategorie = new Map(), propre = new Map(), inclusif = new Map();
const ajouter = (m, k, v) => m.set(k, (m.get(k) ?? 0) + v);
for (let i = analysee.debut; i <= analysee.fin; i++) {
  const id = p.samples[i], d = duree(i);
  ajouter(parCategorie, categorie(id), d);
  ajouter(propre, cle(id), d);
  const vues = new Set();
  for (let a = id; a !== undefined; a = parent.get(a)) {
    const k = cle(a);
    if (!SPECIAUX.has(k) && !vues.has(k)) { vues.add(k); ajouter(inclusif, k, d); }
  }
}
const tableau = (titre, m, n) => {
  console.log(titre);
  [...m].sort((a, b) => b[1] - a[1]).slice(0, n)
    .forEach(([k, v]) => console.log(`  ${ms(v).padStart(7)} ms  ${pct(v, total).padStart(7)}  ${k}`));
};
console.log('');
tableau(`répartition des ${s(total)} s de la période analysée :`, parCategorie, 12);
console.log('');
tableau('fonctions les plus coûteuses en temps propre (Self Time) :', propre, 15);
console.log('');
tableau('fonctions les plus coûteuses en temps inclusif (Total Time), hors (root) :', inclusif, 15);
