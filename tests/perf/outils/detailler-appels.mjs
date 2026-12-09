/**
 * Lot 7 — S6 : durée de chaque partie des appels aux statistiques, relevée dans le profil.
 * Auteur : Jovanny (G03). Résultats : docs/lot7/etape5-profil.md, § 3.
 *
 * Usage : node detailler-appels.mjs <profil.cpuprofile> [appels : 5] [lectures de chauffeurs par appel : 10001]
 *
 * statistiques() (src/services/services.ts) lit toutes les courses (DepotMongo.courses), puis appelle
 * DepotMongo.chauffeur une fois par course payée. Le profil permet de mesurer chaque partie :
 * - la boucle des lectures de chauffeurs d'un appel va du premier au dernier échantillon dont la pile
 *   contient DepotMongo.chauffeur. Les (appels − 1) plus grands écarts entre deux de ces échantillons
 *   séparent les appels ; le plus grand des autres écarts est affiché, pour juger de la séparation ;
 * - l'écart entre deux boucles comprend la lecture des courses de l'appel suivant et le passage d'un
 *   appel à l'autre (fin de la réponse, fin et relance de curl, réception de la requête) ;
 * - le calcul consacré à la lecture des courses : l'activité des échantillons dont la pile contient
 *   DepotMongo.courses, ou toArray du pilote MongoDB, qui reçoit et décode les courses. Pendant les
 *   appels de G03, seule la lecture des courses se sert de toArray.
 * Les méthodes de l'application sont reconnues à leur nom et à leur fichier, compilé par Next.js dans
 * .next/server : la compilation garde le nom des méthodes. La durée d'un échantillon va jusqu'à
 * l'échantillon suivant, comme dans resumer-profil.mjs et DevTools.
 */
import { readFileSync } from 'node:fs';
import { basename } from 'node:path';

const [fichier, appelsTexte = '5', lecturesTexte = '10001'] = process.argv.slice(2);
if (!fichier) {
  console.error('usage : node detailler-appels.mjs <profil.cpuprofile> [appels : 5] [lectures par appel : 10001]');
  process.exit(2);
}
const appels = Number(appelsTexte), lectures = Number(lecturesTexte);
const p = JSON.parse(readFileSync(fichier, 'utf8'));
const noeuds = new Map(p.nodes.map(n => [n.id, n]));
const parent = new Map();
for (const n of p.nodes) for (const c of n.children ?? []) parent.set(c, n.id);

const N = p.samples.length;
const t = new Float64Array(N);
let instant = p.startTime;
for (let i = 0; i < N; i++) { instant += p.timeDeltas[i]; t[i] = instant; }
const duree = i => Math.max(0, (i + 1 < N ? t[i + 1] : p.endTime) - t[i]);
const cadre = id => noeuds.get(id).callFrame;
const SPECIAUX = new Set(['(root)', '(idle)', '(program)', '(garbage collector)']);
const actif = id => { const f = cadre(id).functionName; return f === '(garbage collector)' || !SPECIAUX.has(f); };

// La pile d'un nœud contient-elle un cadre qui vérifie `test` ? Réponse gardée par nœud.
function dansLaPile(test) {
  const memo = new Map();
  const f = id => {
    if (id === undefined) return false;
    if (!memo.has(id)) memo.set(id, test(cadre(id)) || f(parent.get(id)));
    return memo.get(id);
  };
  return f;
}
const methode = nom => c => c.functionName === nom && c.url.includes('/.next/server/');
const sousChauffeur = dansLaPile(methode('chauffeur'));
const sousCourses = dansLaPile(c => methode('courses')(c)
  || (c.functionName === 'toArray' && c.url.includes('/node_modules/mongodb/')));

const s = us => (us / 1e6).toFixed(2).replace('.', ',');
const ms = us => String(Math.round(us / 1000)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
console.log(`=== ${basename(fichier)} : ${appels} appels, `
  + `${String(lectures).replace(/\B(?=(\d{3})+(?!\d))/g, ' ')} lectures de chauffeurs par appel`);

// Boucles des lectures de chauffeurs.
const marques = [];
for (let i = 0; i < N; i++) if (sousChauffeur(p.samples[i])) marques.push(i);
if (marques.length < appels) {
  console.log(`boucles : ${marques.length} échantillon(s) de DepotMongo.chauffeur, trop peu pour ${appels} appels`);
} else {
  const fin = i => t[i] + duree(i);
  const ecarts = [];
  for (let k = 1; k < marques.length; k++) ecarts.push({ k, d: t[marques[k]] - fin(marques[k - 1]) });
  const tries = [...ecarts].sort((a, b) => b.d - a.d);
  const coupes = tries.slice(0, appels - 1).map(e => e.k).sort((a, b) => a - b);
  const bornes = [0, ...coupes, marques.length];
  console.log('boucles des lectures de chauffeurs (échantillons dont la pile contient DepotMongo.chauffeur) ; '
    + 'écart : temps depuis la fin de la boucle précédente :');
  let finPrecedente = null;
  for (let a = 0; a < appels; a++) {
    const debut = t[marques[bornes[a]]], arret = fin(marques[bornes[a + 1] - 1]);
    const ecart = finPrecedente === null ? '' : ` ; écart ${ms(debut - finPrecedente)} ms`;
    console.log(`  appel ${a + 1} : de ${s(debut - p.startTime)} à ${s(arret - p.startTime)} s, `
      + `soit ${s(arret - debut)} s, ${((arret - debut) / 1000 / lectures).toFixed(3).replace('.', ',')} ms `
      + `par lecture${ecart}`);
    finPrecedente = arret;
  }
  if (appels > 1) {
    const separation = tries.slice(0, appels - 1).map(e => e.d);
    console.log(`séparation des appels : les ${appels - 1} plus grands écarts entre deux de ces échantillons vont `
      + `de ${ms(Math.min(...separation))} à ${ms(Math.max(...separation))} ms ; le plus grand des autres est de `
      + `${ms(tries[appels - 1]?.d ?? 0)} ms`);
  }
}

// Calcul consacré à la lecture des courses.
let courses = 0;
for (let i = 0; i < N; i++) if (actif(p.samples[i]) && sousCourses(p.samples[i])) courses += duree(i);
console.log('lecture des courses (pile contenant DepotMongo.courses, ou toArray du pilote MongoDB) : '
  + `${ms(courses)} ms d'activité sur tout le profil, soit ${ms(courses / appels)} ms par appel`);
