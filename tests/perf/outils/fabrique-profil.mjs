/**
 * Lot 7 — vérification de resumer-profil.mjs (S6, étape 5).
 * Auteur : Jovanny (G03).
 *
 * Un processus au déroulé connu, à lancer avec le profileur de Node :
 * 1 s de calcul ; 3 s d'attente ; 2 s où 5 ms de calcul alternent avec l'attente d'un minuteur de
 * 5 ms ; 3 s d'attente.
 * Attendu de resumer-profil.mjs : deux périodes d'activité, d'environ 1 s et 2 s ; dans la seconde,
 * analysée, environ la moitié du temps en attente (idle) et l'autre moitié dans calculer().
 *
 * Usage, dans Docker, depuis la racine du dépôt, avec un dossier de travail hors du dépôt :
 *   docker run --rm --name bendskin-lot7-essai -v "<dossier>:/essai" \
 *     -v "$PWD/tests/perf/outils:/outils:ro" bendskin-lot7-app:g03 sh -c \
 *     'node --cpu-prof --cpu-prof-dir=/essai --cpu-prof-name=essai.cpuprofile /outils/fabrique-profil.mjs \
 *     && node /outils/resumer-profil.mjs /essai/essai.cpuprofile'
 */
const attendre = ms => new Promise(r => setTimeout(r, ms));

function calculer(ms) {
  const fin = performance.now() + ms;
  let x = 0;
  while (performance.now() < fin) x += Math.sqrt(x + 1);
  return x;
}

calculer(1000);
await attendre(3000);
const fin = performance.now() + 2000;
while (performance.now() < fin) {
  calculer(5);
  await attendre(5);
}
await attendre(3000);
