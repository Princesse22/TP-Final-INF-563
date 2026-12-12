/**
 * Lot 7 — S6 : figures du profil des statistiques, générées à partir du vrai profil CPU.
 * Auteur : Jovanny (G03). Lecture des figures : docs/lot7/etape5-profil.md, § 3 et § 6.
 *
 * Usage : node figures-profil.mjs <profil.cpuprofile> <dossier de sortie>
 *
 * Produit trois images PNG, rendues par le Chromium de Playwright (déjà installé pour le lot 6) :
 * - etape5-bottom-up.png : vue d'ensemble de l'activité, sélection des 5 appels (26,0 à 34,5 s) et
 *   temps propre de chaque fonction sur cette sélection, comme l'onglet « De bas en haut » de DevTools ;
 * - etape5-appel.png : flame chart de 28,1 à 28,5 s (fin d'un appel, lecture des courses de l'appel
 *   suivant, début de sa boucle de lectures de chauffeurs) ;
 * - etape5-lectures.png : flame chart de 12 ms au milieu de la boucle du 3e appel.
 * Ce sont des figures construites par ce script, pas des captures de Chrome DevTools. Le profil se
 * lit aussi dans DevTools (étape 5, § 6) : mêmes données, même découpage du temps.
 *
 * Temps : secondes depuis le début du profil. La durée d'un échantillon va jusqu'à l'échantillon
 * suivant, comme dans resumer-profil.mjs et DevTools. (idle) n'est pas dessiné.
 */
import { readFileSync, mkdirSync } from 'node:fs';
import { basename, join, resolve } from 'node:path';
import { chromium } from '@playwright/test';

const [fichier, sortie] = process.argv.slice(2);
if (!fichier || !sortie) {
  console.error('usage : node figures-profil.mjs <profil.cpuprofile> <dossier de sortie>');
  process.exit(2);
}
mkdirSync(sortie, { recursive: true });
const p = JSON.parse(readFileSync(fichier, 'utf8'));

// --- Arbre et échantillons ---------------------------------------------------------------------
const noeud = new Map(p.nodes.map((n) => [n.id, n]));
const parent = new Map();
for (const n of p.nodes) for (const c of n.children ?? []) parent.set(c, n.id);
const pile = (id) => { const r = []; for (let x = id; x !== undefined; x = parent.get(x)) r.unshift(x); return r; };
const piles = new Map();
const pileDe = (id) => { if (!piles.has(id)) piles.set(id, pile(id)); return piles.get(id); };

const t = []; let acc = p.startTime;
for (const d of p.timeDeltas) { acc += d; t.push((acc - p.startTime) / 1e6); }
const fin = (p.endTime - p.startTime) / 1e6;
const duree = (i) => (i + 1 < t.length ? t[i + 1] : fin) - t[i];

const nom = (id) => noeud.get(id).callFrame.functionName || '(anonyme)';
const url = (id) => noeud.get(id).callFrame.url || '';
const fichierCourt = (u) => (u ? basename(u.replace(/^file:\/\//, '')) : '');
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const estIdle = (id) => nom(id) === '(idle)';

function categorie(id) {
  const u = url(id), n = nom(id);
  if (/^\(/.test(n) && !u) return 'systeme';
  if (/\.next\/server/.test(u)) return 'application';
  if (/node_modules\/(mongodb|bson)/.test(u)) return 'pilote';
  if (/^node:/.test(u) || !u) return 'node';
  return 'autre';
}
const COULEUR = { application: '#f2a65a', pilote: '#a98bd6', node: '#7fb3d5', autre: '#9bd09b', systeme: '#c8c8c8' };
const LEGENDE = { application: 'application (.next/server)', pilote: 'pilote MongoDB (mongodb, bson)', node: 'Node.js', autre: 'autres modules', systeme: '(program), (garbage collector)' };

// --- Flame chart : rectangles d'une fenêtre ----------------------------------------------------
function rectangles(a, b) {
  const ouverts = []; const r = [];
  const fermer = (prof) => { while (ouverts.length > prof) { const o = ouverts.pop(); r.push(o); } };
  for (let i = 0; i < t.length; i++) {
    const d0 = t[i], d1 = t[i] + duree(i);
    if (d1 <= a || d0 >= b) continue;
    const s = pileDe(p.samples[i]).slice(1); // sans (root)
    if (s.length === 0 || estIdle(s[s.length - 1])) { fermer(0); continue; }
    let k = 0;
    while (k < ouverts.length && k < s.length && ouverts[k].id === s[k] && Math.abs(ouverts[k].fin - Math.max(d0, a)) < 1e-9) k++;
    fermer(k);
    for (let j = 0; j < ouverts.length; j++) ouverts[j].fin = Math.min(d1, b);
    for (let j = k; j < s.length; j++) ouverts.push({ id: s[j], prof: j, debut: Math.max(d0, a), fin: Math.min(d1, b) });
  }
  fermer(0);
  return r;
}

function svgFlame(a, b, largeur, titre) {
  const rects = rectangles(a, b);
  const profMax = Math.max(0, ...rects.map((x) => x.prof));
  const h = 18, haut = 40, H = haut + (profMax + 1) * h + 10;
  const x = (s) => ((s - a) / (b - a)) * largeur;
  let g = '';
  // graduation
  const pas = (b - a) > 0.2 ? 0.05 : (b - a) > 0.02 ? 0.002 : 0.001;
  for (let s = Math.ceil(a / pas) * pas; s <= b + 1e-9; s += pas) {
    const X = x(s).toFixed(1);
    const lib = (b - a) > 0.2 ? `${s.toFixed(2).replace('.', ',')} s` : `${(s * 1000).toFixed(0)} ms`;
    const ancre = X < 30 ? 'start' : X > largeur - 30 ? 'end' : 'middle';
    g += `<line x1="${X}" y1="22" x2="${X}" y2="${H}" stroke="#e4e4e4"/><text x="${X}" y="16" font-size="11" text-anchor="${ancre}" fill="#555">${lib}</text>`;
  }
  for (const r of rects) {
    const X = x(r.debut), W = Math.max(0.6, x(r.fin) - X), Y = haut + r.prof * h;
    const c = COULEUR[categorie(r.id)];
    g += `<rect x="${X.toFixed(2)}" y="${Y}" width="${W.toFixed(2)}" height="${h - 2}" fill="${c}" stroke="#ffffff" stroke-width="0.3"><title>${esc(nom(r.id))} ${esc(fichierCourt(url(r.id)))}</title></rect>`;
    const lib = nom(r.id);
    if (W > lib.length * 6.3 + 6) g += `<text x="${(X + 3).toFixed(2)}" y="${Y + 12}" font-size="11" fill="#222">${esc(lib)}</text>`;
  }
  return `<h2>${esc(titre)}</h2><svg width="${largeur}" height="${H}" font-family="Menlo, monospace">${g}</svg>`;
}

// --- Vue d'ensemble et temps propre --------------------------------------------------------------
function svgEnsemble(a, b, largeur) {
  const pasS = 0.1, n = Math.ceil(fin / pasS), act = new Array(n).fill(0);
  for (let i = 0; i < t.length; i++) {
    const s = pileDe(p.samples[i]); if (estIdle(s[s.length - 1])) continue;
    act[Math.min(n - 1, Math.floor(t[i] / pasS))] += duree(i);
  }
  const H = 70, x = (s) => (s / fin) * largeur;
  let g = `<rect x="${x(a)}" y="0" width="${x(b) - x(a)}" height="${H}" fill="#dbe9fb"/>`;
  act.forEach((v, k) => { const hh = (v / pasS) * (H - 20); g += `<rect x="${x(k * pasS)}" y="${H - 15 - hh}" width="${Math.max(1, x(pasS) - 0.5)}" height="${hh}" fill="#6b8fd6"/>`; });
  for (let s = 0; s <= fin; s += 5) g += `<text x="${x(s)}" y="${H - 2}" font-size="11" fill="#555">${s} s</text>`;
  return `<svg width="${largeur}" height="${H}" font-family="Menlo, monospace">${g}</svg>`;
}

function tempsPropre(a, b) {
  const self = new Map(), total = new Map(); let fenetre = 0;
  for (let i = 0; i < t.length; i++) {
    const d0 = Math.max(t[i], a), d1 = Math.min(t[i] + duree(i), b); if (d1 <= d0) continue;
    const d = d1 - d0; fenetre += d;
    const s = pileDe(p.samples[i]).slice(1); if (!s.length) continue;
    const cle = (id) => `${nom(id)}|${fichierCourt(url(id))}|${categorie(id)}`;
    const feuille = cle(s[s.length - 1]); self.set(feuille, (self.get(feuille) ?? 0) + d);
    for (const k of new Set(s.map(cle))) total.set(k, (total.get(k) ?? 0) + d);
  }
  return { fenetre, lignes: [...self].sort((x, y) => y[1] - x[1]).map(([k, v]) => ({ k, self: v, total: total.get(k) })) };
}

function tableau(a, b, n) {
  const { fenetre, lignes } = tempsPropre(a, b);
  const ms = (s) => (s * 1000).toFixed(1).replace('.', ',');
  const pc = (s) => ((s / fenetre) * 100).toFixed(1).replace('.', ',');
  let h = `<table><tr><th>Temps propre</th><th></th><th>Temps total</th><th></th><th>Fonction</th><th>Fichier</th></tr>`;
  for (const l of lignes.slice(0, n)) {
    const [f, fi, cat] = l.k.split('|');
    h += `<tr><td>${ms(l.self)} ms</td><td>${pc(l.self)} %</td><td>${ms(l.total)} ms</td><td>${pc(l.total)} %</td><td><span class="pastille" style="background:${COULEUR[cat]}"></span>${esc(f)}</td><td>${esc(fi)}</td></tr>`;
  }
  return { html: h + '</table>', fenetre, lignes };
}

// --- Boucle du 3e appel : 12 ms en son milieu --------------------------------------------------
const tChauffeur = [];
for (let i = 0; i < t.length; i++) if (pileDe(p.samples[i]).some((id) => nom(id) === 'chauffeur' && /\.next\/server/.test(url(id)))) tChauffeur.push(t[i]);
const boucles = []; let debutB = tChauffeur[0];
for (let k = 1; k < tChauffeur.length; k++) if (tChauffeur[k] - tChauffeur[k - 1] > 0.1) { boucles.push([debutB, tChauffeur[k - 1]]); debutB = tChauffeur[k]; }
boucles.push([debutB, tChauffeur[tChauffeur.length - 1]]);
const [b3a, b3b] = boucles[2]; const milieu = (b3a + b3b) / 2;

// --- Pages et captures -------------------------------------------------------------------------
const L = 1360;
const legende = Object.entries(LEGENDE).map(([k, v]) => `<span class="leg"><span class="pastille" style="background:${COULEUR[k]}"></span>${esc(v)}</span>`).join('');
const source = `Figure générée par <code>tests/perf/outils/figures-profil.mjs</code> à partir de <code>${esc(basename(fichier))}</code> (profil CPU réel de G03, S6, 09/12/2026). Ce n'est pas une capture de Chrome DevTools.`;
const page = (corps) => `<!DOCTYPE html><html lang="fr"><meta charset="utf-8"><style>
body{font-family:-apple-system,Helvetica,Arial,sans-serif;margin:16px;width:${L}px;color:#222}
h1{font-size:18px;margin:0 0 6px} h2{font-size:14px;margin:14px 0 6px} .src{font-size:12px;color:#555;margin-bottom:8px}
table{border-collapse:collapse;font-size:13px;font-family:Menlo,monospace} td,th{border-bottom:1px solid #e3e3e3;padding:3px 10px;text-align:left} td:nth-child(-n+4){text-align:right}
.pastille{display:inline-block;width:10px;height:10px;margin-right:6px;border-radius:2px;vertical-align:middle}.leg{margin-right:16px;font-size:12px}
</style><body>${corps}</body></html>`;

const A = 26.0, B = 34.5;
const tab = tableau(A, B, 15);
const figures = {
  'etape5-bottom-up.png': page(`<h1>S6 — profil des statistiques (G03) : temps propre des fonctions sur les 5 appels</h1><div class="src">${source}</div>
<h2>Vue d'ensemble de l'activité (44,75 s), sélection des 5 appels : 26,0 à 34,5 s</h2>${svgEnsemble(A, B, L)}
<h2>Sélection 26,0 – 34,5 s (${(tab.fenetre).toFixed(2).replace('.', ',')} s) — temps propre, par ordre décroissant (équivalent de l'onglet « De bas en haut »)</h2>${tab.html}<p>${legende}</p>`),
  'etape5-appel.png': page(`<h1>S6 — passage d'un appel au suivant : lecture des courses, puis boucle des lectures de chauffeurs</h1><div class="src">${source}</div>${svgFlame(28.1, 28.5, L, 'Flame chart du fil principal, 28,1 – 28,5 s (piles de haut en bas : appelant au-dessus de l\'appelé)')}<p>${legende}</p>`),
  'etape5-lectures.png': page(`<h1>S6 — quelques millisecondes de la boucle des lectures de chauffeurs (3e appel)</h1><div class="src">${source}</div>${svgFlame(milieu, milieu + 0.012, L, `Flame chart du fil principal, ${(milieu * 1000).toFixed(0)} – ${((milieu + 0.012) * 1000).toFixed(0)} ms (une pile par échantillon d'environ 1,2 ms ; les trous sont l'attente de MongoDB)`)}<p>${legende}</p>`),
};

const navigateur = await chromium.launch();
const onglet = await navigateur.newPage({ viewport: { width: L + 32, height: 800 }, deviceScaleFactor: 1 });
for (const [nomFichier, html] of Object.entries(figures)) {
  await onglet.setContent(html);
  await onglet.screenshot({ path: join(sortie, nomFichier), fullPage: true });
  console.log('écrit', resolve(sortie, nomFichier));
}
await navigateur.close();

console.log(`boucles détectées : ${boucles.length} ; 3e boucle ${b3a.toFixed(3)} – ${b3b.toFixed(3)} s`);
console.log('temps propre, 26,0 – 34,5 s :');
for (const l of tab.lignes.slice(0, 8)) console.log(`  ${(l.self * 1000).toFixed(1).padStart(8)} ms  ${l.k.split('|').slice(0, 2).join('  ')}`);
