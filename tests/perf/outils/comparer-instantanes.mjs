/**
 * Lot 7 — S5 : comparaison d'instantanés de la mémoire du serveur (ENF-PERF-03).
 * Auteur : Jovanny (G03). Conception : docs/lot7/etape0-conception.md, § 5 (S5).
 *
 * Usage : node comparer-instantanes.mjs <instantané> [instantané suivant]
 * Dans Docker, depuis la racine du dépôt (le Node 22 de l'image de l'application, sans dépendance) :
 *   docker run --rm --name bendskin-lot7-analyse \
 *     -v "$INSTANTANES:/instantanes:ro" -v "$PWD/tests/perf/outils:/outils:ro" bendskin-lot7-app:g03 \
 *     node /outils/comparer-instantanes.mjs /instantanes/endurance-g03-1.heapsnapshot \
 *       /instantanes/endurance-g03-2.heapsnapshot
 *
 * Complète la comparaison dans Chrome DevTools (marche à suivre : docs/lot7/etape4-endurance.md).
 * Pour chaque instantané :
 * - la taille des objets atteignables depuis la racine, le total qu'affiche DevTools ;
 * - la Map du cache des estimations, celle de la propriété « entrees » (src/infra/cache.ts) : son
 *   nombre d'entrées et sa taille retenue, c'est-à-dire la mémoire que libérerait sa disparition.
 * Avec deux instantanés : les classes d'objets qui ont le plus grossi, comme la vue Comparison.
 *
 * Deux choix :
 * - Les clés du cache sont des chaînes concaténées (src/services/services.ts, ligne 64). Un
 *   instantané n'en garde pas le texte : on compte les entrées par les liens de la table de la Map,
 *   pas en cherchant les clés.
 * - Le fichier est lu par morceaux. Un grand instantané dépasse la longueur maximale d'une chaîne de
 *   Node, donc JSON.parse ne peut pas le lire d'un coup.
 * Tailles en Mo de 10⁶ octets, comme DevTools. Vérifié par outils/fabrique-instantanes.mjs.
 */
import { closeSync, openSync, readSync, statSync } from 'node:fs';
import { basename } from 'node:path';

const MORCEAU = 16 * 1024 * 1024;

// ------------------------------------------------------------------ lecture d'un instantané

/**
 * Lit un fichier .heapsnapshot (JSON écrit par V8) : nœuds et liens dans des tableaux typés.
 * Le fichier est en ASCII : V8 écrit les autres caractères en \uXXXX.
 */
function lire(fichier) {
  let etape = 'entete';
  let attente = ''; // en-tête en cours de lecture, ou fin du morceau précédent quand on cherche un repère
  let meta, N, M, F, FL, champsN, champsL;
  let nType, nNom, nTaille, nLiens, lType, lNom, lVers;
  let nombre = 0, dansNombre = false, champ = 0, rang = 0;
  const chaines = [];
  let dansChaine = false, echappe = false, avecEchappement = false, partiel = '';

  function entete(texte) {
    // texte : {"snapshot":{"meta":{…},"node_count":…,"edge_count":…,…},
    const j = JSON.parse(`${texte.trim().replace(/,$/, '')}}`);
    meta = j.snapshot.meta;
    N = j.snapshot.node_count;
    M = j.snapshot.edge_count;
    F = meta.node_fields.length;
    FL = meta.edge_fields.length;
    const n = meta.node_fields, l = meta.edge_fields;
    champsN = { type: n.indexOf('type'), nom: n.indexOf('name'), taille: n.indexOf('self_size'), liens: n.indexOf('edge_count') };
    champsL = { type: l.indexOf('type'), nom: l.indexOf('name_or_index'), vers: l.indexOf('to_node') };
    nType = new Uint8Array(N); nNom = new Uint32Array(N); nTaille = new Uint32Array(N); nLiens = new Uint32Array(N);
    lType = new Uint8Array(M); lNom = new Uint32Array(M); lVers = new Uint32Array(M);
  }

  const rangerNoeud = v => {
    if (champ === champsN.type) nType[rang] = v;
    else if (champ === champsN.nom) nNom[rang] = v;
    else if (champ === champsN.taille) nTaille[rang] = v;
    else if (champ === champsN.liens) nLiens[rang] = v;
    if (++champ === F) { champ = 0; rang++; }
  };
  const rangerLien = v => {
    if (champ === champsL.type) lType[rang] = v;
    else if (champ === champsL.nom) lNom[rang] = v;
    else if (champ === champsL.vers) lVers[rang] = v / F; // V8 donne la position dans « nodes »
    if (++champ === FL) { champ = 0; rang++; }
  };

  /** Nombres jusqu'au « ] » qui ferme le tableau : renvoie la position qui le suit, ou -1. */
  function nombres(t, ranger) {
    for (let i = 0; i < t.length; i++) {
      const c = t.charCodeAt(i);
      if (c >= 48 && c <= 57) {
        nombre = nombre * 10 + (c - 48);
        dansNombre = true;
      } else {
        if (dansNombre) { ranger(nombre); nombre = 0; dansNombre = false; }
        if (c === 93) return i + 1;
      }
    }
    return -1;
  }

  /** Chaînes JSON jusqu'au « ] » qui ferme le tableau : renvoie la position qui le suit, ou -1. */
  function lireChaines(t) {
    let debut = 0;
    for (let i = 0; i < t.length; i++) {
      const c = t.charCodeAt(i);
      if (dansChaine) {
        if (echappe) echappe = false;
        else if (c === 92) { echappe = true; avecEchappement = true; }
        else if (c === 34) {
          const brut = partiel + t.slice(debut, i);
          partiel = '';
          dansChaine = false;
          chaines.push(avecEchappement ? decoder(brut) : brut);
        }
      } else if (c === 34) {
        dansChaine = true; echappe = false; avecEchappement = false; partiel = ''; debut = i + 1;
      } else if (c === 93) {
        return i + 1;
      }
    }
    if (dansChaine) partiel += t.slice(debut);
    return -1;
  }

  function verifier(attendu, quoi) {
    if (rang !== attendu || champ !== 0) {
      throw new Error(`${fichier} : ${rang} ${quoi} lus, ${attendu} annoncés dans l'en-tête`);
    }
  }

  function traiter(t) {
    while (t.length > 0) {
      if (etape === 'entete') {
        attente += t;
        const i = attente.indexOf('"nodes":[');
        if (i < 0) return;
        entete(attente.slice(0, i));
        t = attente.slice(i + '"nodes":['.length);
        attente = '';
        etape = 'noeuds';
      } else if (etape === 'noeuds' || etape === 'liens') {
        const noeuds = etape === 'noeuds';
        const j = nombres(t, noeuds ? rangerNoeud : rangerLien);
        if (j < 0) return;
        if (noeuds) verifier(N, 'nœuds'); else verifier(M, 'liens');
        t = t.slice(j);
        champ = 0; rang = 0;
        etape = noeuds ? 'versLiens' : 'versChaines';
      } else if (etape === 'versLiens' || etape === 'versChaines') {
        const repere = etape === 'versLiens' ? '"edges":[' : '"strings":[';
        const texte = attente + t;
        const i = texte.indexOf(repere);
        if (i < 0) { attente = texte.slice(-repere.length); return; }
        attente = '';
        t = texte.slice(i + repere.length);
        etape = etape === 'versLiens' ? 'liens' : 'chaines';
      } else if (etape === 'chaines') {
        if (lireChaines(t) >= 0) etape = 'fini';
        return;
      } else {
        return;
      }
    }
  }

  const fd = openSync(fichier, 'r');
  try {
    const tampon = Buffer.allocUnsafe(MORCEAU);
    let lus;
    while (etape !== 'fini' && (lus = readSync(fd, tampon, 0, MORCEAU, null)) > 0) {
      traiter(tampon.toString('latin1', 0, lus));
    }
  } finally {
    closeSync(fd);
  }
  if (etape !== 'fini') throw new Error(`${fichier} : fichier incomplet (lecture arrêtée à l'étape ${etape})`);

  // premier[n] : indice du premier lien du nœud n ; ses liens vont jusqu'à premier[n + 1].
  const premier = new Uint32Array(N + 1);
  for (let n = 0; n < N; n++) premier[n + 1] = premier[n] + nLiens[n];
  if (premier[N] !== M) throw new Error(`${fichier} : les liens des nœuds ne totalisent pas edge_count`);
  return { meta, N, M, nType, nNom, nTaille, premier, lType, lNom, lVers, chaines };
}

function decoder(brut) {
  try {
    return JSON.parse(`"${brut}"`);
  } catch {
    return brut;
  }
}

// ------------------------------------------------------------------ analyse

function analyser(fichier) {
  const debut = performance.now();
  const h = lire(fichier);
  const { N, nType, nNom, nTaille, premier, lType, lNom, lVers, chaines } = h;
  const typesN = h.meta.node_types[0], typesL = h.meta.edge_types[0];
  const OBJET = typesN.indexOf('object'), NATIF = typesN.indexOf('native'), SYSTEME = typesN.indexOf('hidden');
  const CODE = typesN.indexOf('code'), CHAINE = typesN.indexOf('string');
  const CONCATENEE = typesN.indexOf('concatenated string'), EXTRAITE = typesN.indexOf('sliced string');
  const FAIBLE = typesL.indexOf('weak'), RACCOURCI = typesL.indexOf('shortcut');
  const PROPRIETE = typesL.indexOf('property'), INTERNE = typesL.indexOf('internal');
  const ids = texte => {
    const s = new Set();
    for (let i = 0; i < chaines.length; i++) if (chaines[i] === texte) s.add(i);
    return s;
  };
  const ID_MAP = ids('Map'), ID_TABLE = ids('table'), ID_ENTREES = ids('entrees');

  // Nœuds atteignables depuis la racine (nœud 0) par des liens essentiels, comme dans DevTools : ni
  // liens faibles, ni raccourcis ailleurs qu'à la racine. « sans » : un nœud que l'on retire.
  const file = new Uint32Array(N);
  function atteignables(sans) {
    const vu = new Uint8Array(N);
    let tete = 0, queue = 0;
    vu[0] = 1;
    file[queue++] = 0;
    while (tete < queue) {
      const u = file[tete++];
      for (let e = premier[u]; e < premier[u + 1]; e++) {
        const t = lType[e];
        if (t === FAIBLE || (t === RACCOURCI && u !== 0)) continue;
        const v = lVers[e];
        if (v === sans || vu[v]) continue;
        vu[v] = 1;
        file[queue++] = v;
      }
    }
    return vu;
  }

  // Total et classes (regroupement de la vue Summary de DevTools), sur les nœuds atteignables.
  const vus = atteignables(-1);
  let total = 0, nbAtteignables = 0;
  const parCle = new Map();
  for (let n = 0; n < N; n++) {
    if (!vus[n]) continue;
    total += nTaille[n];
    nbAtteignables++;
    const t = nType[n];
    const cle = t === OBJET || t === NATIF ? -1 - nNom[n] : t;
    const s = parCle.get(cle);
    if (s) { s.nombre++; s.taille += nTaille[n]; } else parCle.set(cle, { nombre: 1, taille: nTaille[n] });
  }
  const classes = new Map();
  for (const [cle, s] of parCle) {
    const nom = cle < 0 ? chaines[-1 - cle]
      : cle === SYSTEME ? '(system)' : cle === CODE ? '(compiled code)' : `(${typesN[cle]})`;
    const c = classes.get(nom) ?? { nombre: 0, taille: 0 };
    classes.set(nom, { nombre: c.nombre + s.nombre, taille: c.taille + s.taille });
  }

  // Entrées d'une Map : liens de sa table vers des chaînes (les clés) et vers des objets (les valeurs).
  const estMap = n => nType[n] === OBJET && ID_MAP.has(nNom[n]);
  function entrees(m) {
    for (let e = premier[m]; e < premier[m + 1]; e++) {
      if (lType[e] !== INTERNE || !ID_TABLE.has(lNom[e])) continue;
      const table = lVers[e];
      const r = { cles: 0, concatenees: 0, valeurs: 0 };
      for (let f = premier[table]; f < premier[table + 1]; f++) {
        const t = nType[lVers[f]];
        if (t === CONCATENEE) { r.cles++; r.concatenees++; } else if (t === CHAINE || t === EXTRAITE) r.cles++;
        else if (t === OBJET) r.valeurs++;
      }
      return r;
    }
    return { cles: 0, concatenees: 0, valeurs: 0 };
  }

  // Le cache : une Map sous une propriété « entrees ». Taille retenue : ce qui n'est plus atteignable
  // quand on retire la Map (définition de DevTools, par les dominateurs).
  const caches = [], toutes = [];
  for (let n = 0; n < N; n++) {
    if (!vus[n]) continue;
    if (estMap(n)) toutes.push({ map: n, ...entrees(n) });
    for (let e = premier[n]; e < premier[n + 1]; e++) {
      if (lType[e] === PROPRIETE && ID_ENTREES.has(lNom[e]) && estMap(lVers[e])) {
        caches.push({ proprietaire: chaines[nNom[n]], map: lVers[e] });
      }
    }
  }
  for (const c of caches) {
    c.entrees = entrees(c.map);
    const sans = atteignables(c.map);
    c.retenue = 0;
    for (let n = 0; n < N; n++) if (vus[n] && !sans[n]) c.retenue += nTaille[n];
  }
  const duCache = new Set(caches.map(c => c.map));
  const plusGrandes = toutes.sort((a, b) => Math.max(b.cles, b.valeurs) - Math.max(a.cles, a.valeurs)).slice(0, 3)
    .map(m => ({ entrees: Math.max(m.cles, m.valeurs), cache: duCache.has(m.map) }));

  return {
    nom: basename(fichier), octets: statSync(fichier).size, N, M: h.M, nbAtteignables, total, classes,
    caches, nbMaps: toutes.length, plusGrandes, duree: performance.now() - debut,
  };
}

// ------------------------------------------------------------------ affichage

const entier = n => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
const signe = n => (n > 0 ? '+' : '') + entier(n);
const mo = o => `${(o / 1e6).toFixed(1).replace('.', ',')} Mo`;
const moSigne = o => (o > 0 ? '+' : '') + mo(o);
const pct = x => `${(100 * x).toFixed(1).replace('.', ',')} %`;
const colonne = (texte, largeur, aDroite = false) => (aDroite ? String(texte).padStart(largeur) : String(texte).padEnd(largeur));
const somme = (r, f) => r.caches.reduce((s, c) => s + f(c), 0);

function afficher(r) {
  console.log(`=== ${r.nom} : ${mo(r.octets)} sur le disque, lu et analysé en ${(r.duree / 1000).toFixed(1).replace('.', ',')} s`);
  console.log(`nœuds : ${entier(r.N)}, dont ${entier(r.nbAtteignables)} atteignables ; liens : ${entier(r.M)}`);
  console.log(`taille des objets atteignables (total de DevTools) : ${mo(r.total)}`);
  if (r.caches.length === 0) console.log('cache des estimations : aucune Map sous une propriété « entrees »');
  for (const c of r.caches) {
    const e = c.entrees;
    console.log(`cache des estimations (propriété « entrees » d'un objet ${c.proprietaire}) :`);
    console.log(`  entrées : ${entier(e.cles)} (clés : ${entier(e.concatenees)} chaînes concaténées, `
      + `${entier(e.cles - e.concatenees)} chaînes simples ; valeurs : ${entier(e.valeurs)})`);
    console.log(`  taille retenue : ${mo(c.retenue)}, soit ${pct(c.retenue / r.total)} du total`
      + (e.cles ? `, environ ${entier(c.retenue / e.cles)} octets par entrée` : ''));
  }
  console.log(`les 3 plus grandes des ${entier(r.nbMaps)} Map, en entrées : `
    + r.plusGrandes.map(m => entier(m.entrees) + (m.cache ? ' (le cache)' : '')).join(' ; '));
  console.log('');
}

function comparer(a, b) {
  console.log(`=== ${b.nom} par rapport à ${a.nom}`);
  console.log(`taille des objets atteignables : ${mo(a.total)} → ${mo(b.total)} (${moSigne(b.total - a.total)})`);
  const ea = somme(a, c => c.entrees.cles), eb = somme(b, c => c.entrees.cles);
  const ra = somme(a, c => c.retenue), rb = somme(b, c => c.retenue);
  console.log(`entrées du cache : ${entier(ea)} → ${entier(eb)} (${signe(eb - ea)})`);
  console.log(`taille retenue par le cache : ${mo(ra)} → ${mo(rb)} (${moSigne(rb - ra)})`
    + (b.total > a.total ? `, soit ${pct((rb - ra) / (b.total - a.total))} de la croissance` : ''));
  const noms = new Set([...a.classes.keys(), ...b.classes.keys()]);
  const vide = { nombre: 0, taille: 0 };
  const lignes = [...noms].map(nom => {
    const x = a.classes.get(nom) ?? vide, y = b.classes.get(nom) ?? vide;
    return { nom, dn: y.nombre - x.nombre, dt: y.taille - x.taille };
  }).sort((p, q) => q.dt - p.dt);
  console.log('classes qui ont le plus grossi (vue Comparison de DevTools, colonnes # Delta et Size Delta) :');
  console.log(`  ${colonne('classe', 34)}${colonne('Δ nombre', 14, true)}${colonne('Δ taille', 14, true)}`);
  for (const l of lignes.slice(0, 12)) {
    console.log(`  ${colonne(l.nom.length > 33 ? `${l.nom.slice(0, 32)}…` : l.nom, 34)}${colonne(signe(l.dn), 14, true)}${colonne(moSigne(l.dt), 14, true)}`);
  }
}

const fichiers = process.argv.slice(2);
if (fichiers.length < 1 || fichiers.length > 2) {
  console.error('usage : node comparer-instantanes.mjs <instantané> [instantané suivant]');
  process.exit(2);
}
const resultats = fichiers.map(f => {
  const r = analyser(f);
  afficher(r);
  return r;
});
if (resultats.length === 2) comparer(resultats[0], resultats[1]);
