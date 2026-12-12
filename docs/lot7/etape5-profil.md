# Lot 7 — Étape 5 : S6, profil des statistiques (flame graph)

Auteur : Jovanny (G03). Référence unique : cahier des charges v1.0, ENF-PERF-02, EF-ADM-03.

S6 est un diagnostic, sans oracle : il ne vérifie aucune exigence, d'où un nom sans `ANO-`. Il
explique la lenteur mesurée à l'étape 3 (ANO-ENF-PERF-02), comme le demande l'énoncé : « Profilez
enfin un point d'accès lent avec node --cpu-prof ou Chrome DevTools, et expliquez à partir du flame
graph d'où vient la lenteur. »

Fichiers — 1 script et 4 outils :
- `tests/perf/profil-statistiques.sh` — S6 : conditions, 5 appels chronométrés, arrêt du serveur,
  copie et résumé du profil ;
- `tests/perf/outils/resumer-profil.mjs` — résumé d'un profil : périodes d'activité, répartition du
  temps, fonctions les plus coûteuses ;
- `tests/perf/outils/fabrique-profil.mjs` — sa vérification : un processus au déroulé connu ;
- `tests/perf/outils/figures-profil.mjs` — les trois figures du profil (§ 6, point 8), générées
  à partir du profil ;
- `tests/perf/outils/detailler-appels.mjs` — la durée de chaque partie des appels, relevée dans le
  profil (§ 3) ;
- `tests/perf/resultats/` :
  - `profil-statistiques-g03.cpuprofile` — le profil (1 056 ko), à ouvrir dans DevTools (§ 6) ;
  - `profil-statistiques-g03-bilan.txt` — la sortie du script : durées des appels, arrêt, résumé ;
  - `profil-statistiques-g03-resume.txt` — le résumé seul ;
  - `profil-statistiques-g03-appels.txt` — les parties de chaque appel.

Conception : [étape 0](etape0-conception.md), § 5 (S6). Mesures reprises :
[étape 3](etape3-statistiques.md) (S3, S4).

## 1. Déroulement (09/12/2026)

Serveur de production (image g03) sur MongoDB, avec les 10 001 courses payées de l'étape 3. Le
profileur de Node passe par `NODE_OPTIONS` :

```sh
MONGODB_URI=mongodb://mongo:27017 \
NODE_OPTIONS_PERF='--cpu-prof --cpu-prof-dir=/app/profils --cpu-prof-name=statistiques.cpuprofile' \
  docker compose -f tests/perf/docker-compose.yml up -d mongo app
tests/perf/profil-statistiques.sh g03 > tests/perf/resultats/profil-statistiques-g03-bilan.txt 2>&1
docker compose -f tests/perf/docker-compose.yml down
```

Le script vérifie d'abord ses conditions : MongoDB, profileur réglé, 10 001 courses payées, aucun
profil dans le conteneur. Des pauses de 10 s séparent ensuite chaque étape dans le profil.

| Heure | Étape |
|---|---|
| 0 h 36 min 33 s | début : conditions réunies |
| 0 h 36 min 43 s | connexion de l'administrateur |
| 0 h 36 min 53 s à 0 h 37 min 02 s | 5 appels successifs à `GET /api/admin/stats` |
| 0 h 37 min 12 s | `docker stop` : le serveur s'arrête avec le code 0, et Node écrit le profil |

C'est le second passage. Le premier, à 0 h 24, est remplacé (§ 5).

## 2. Résultats sur G03

Les 5 appels, chronométrés par curl, ont tous répondu 200 :

| Passage | Appel 1 | Appel 2 | Appel 3 | Appel 4 | Appel 5 |
|---|---|---|---|---|---|
| second, retenu | 2,18 s | 1,59 s | 1,55 s | 1,59 s | 1,53 s |
| premier | 1,85 s | 1,56 s | 1,52 s | 1,60 s | 1,51 s |

- Les appels 2 à 5 restent dans la plage de S3 : médiane de 1,61 à 1,64 s, minimum 1,44 s. Le
  profileur ne ralentit pas le serveur de façon visible, et le profil représente bien les appels de
  S3.
- Le premier appel suit le démarrage du serveur et de MongoDB, d'où sa lenteur. MongoDB doit relire
  les courses sur le disque, et V8 n'a pas encore optimisé le code.

Le profil couvre 44,75 s, avec un échantillon toutes les 1,19 ms en médiane. Le résumé y trouve
5 périodes d'activité. J'ai identifié le contenu de chacune dans le profil :

| Période | De … à | Activité | Contenu |
|---|---|---|---|
| 1 | 0,01 à 0,36 s | 345 ms | démarrage de Next.js : chargement des modules |
| 2 | 8,38 à 9,04 s | 54 ms | ramasse-miettes seul |
| 3 | 15,82 à 15,99 s | 125 ms | connexion, dont 37 ms de `scryptSync` (hachage du mot de passe) |
| 4 | 22,91 à 22,94 s | 29 ms | un minuteur de Node (`processTimers`) |
| 5 | 26,03 à 34,54 s | 5 317 ms | **les 5 appels**, analysés ci-dessous |
| hors des périodes | — | 40 ms | échantillons isolés : minuteurs du pilote MongoDB, pour l'entretien du pool de connexions (`ensureMinPoolSize`) et la surveillance du serveur (`emitAndLogHeartbeat`) |

Les 8,52 s des appels, selon ce qui s'exécute à chaque échantillon :

| Catégorie | Durée | Part |
|---|---|---|
| attente (`(idle)`) : le fil principal attend, ici les réponses de MongoDB | 2 865 ms | 33,6 % |
| pilote MongoDB (`mongodb`, `bson`) | 2 415 ms | 28,4 % |
| fonctions natives de V8, selon le résumé : fonctions sans fichier, de V8 (`runMicrotasks`) ou de Node en C++ (`writeBuffer`) | 1 127 ms | 13,2 % |
| Node : sockets, flux, `async_hooks` | 1 052 ms | 12,3 % |
| V8 hors JavaScript (`(program)`) | 334 ms | 3,9 % |
| ramasse-miettes | 320 ms | 3,8 % |
| code de l'application (`.next/server`) | 300 ms | 3,5 % |
| Next.js | 104 ms | 1,2 % |

Les fonctions les plus coûteuses (DevTools : Self Time pour le temps propre, Total Time pour le
temps inclusif) :

| Fonction | Fichier | Temps propre | Temps inclusif | Rôle |
|---|---|---|---|---|
| `writeCommand` | `connection.js` (pilote) | — | 1 050 ms | envoie une commande à MongoDB |
| `writeBuffer` | native (Node) | 785 ms | 785 ms | l'écriture sur le socket, au bout de `writeCommand` |
| `shift` | `responses.js` (pilote) | — | 727 ms | extrait et décode le document suivant d'une réponse |
| `next` | `abstract_cursor.js` (pilote) | — | 720 ms | lit le document d'un curseur |
| `command` | `server.js` (pilote) | — | 645 ms | exécute une commande sur le serveur MongoDB |
| `chauffeur` | `238.js` (application) | — | 639 ms | `DepotMongo.chauffeur`, un `findOne` par appel |
| `deserializeObject` | `bson.cjs` (pilote) | 426 ms | — | décode un document reçu |
| `runMicrotasks` | native (V8) | 260 ms | 4 614 ms | reprend les promesses : 54 % du temps des appels passe sous elle |
| `promiseInitHook`, `_propagate` | `async_hooks` (Node) | 236 + 132 ms | — | suivent chaque promesse créée, pour le contexte asynchrone de Next.js |
| `sansId` | `238.js` (application) | 222 ms | — | `DepotMongo.sansId`, la copie d'un document sans `_id` |

Un tiret signale une valeur hors des 15 premières du résumé. Le code compilé par Next.js garde le
nom des méthodes. `238.js` (`.next/server/chunks/`) contient les dépôts de `src/infra/`, dont
`DepotMongo`.

## 3. Lecture : d'où vient la lenteur

`statistiques()` (`src/services/services.ts`, lignes 270 à 287) lit d'abord toutes les courses, puis
fait un `await depot.chauffeur(...)` par course payée. Le profil montre ce que coûte chaque partie.

Un appel, d'après le profil (appels 2 à 5) :

| Partie | Durée | Dans le flame graph |
|---|---|---|
| lecture des 10 001 courses, et passage d'un appel au suivant | 0,18 à 0,22 s | `toArray` → `deserializeObject` (décodage), puis `courses` → `sansId` (copie) |
| 10 001 lectures de chauffeurs | 1,33 à 1,41 s, soit 87 à 91 % de l'appel | `chauffeur` → `findOne` → … → `writeCommand` → `writeBuffer`, l'attente, puis `next` → `deserializeObject` |

Ces durées viennent de `outils/detailler-appels.mjs`, dont le résultat est
`profil-statistiques-g03-appels.txt`. L'outil découpe le profil d'après les échantillons dont la
pile contient `DepotMongo.chauffeur` :
- la boucle d'un appel va du premier au dernier de ces échantillons ;
- l'écart sépare la fin d'une boucle du début de la suivante. Les 4 plus grands écarts, de 180 à
  215 ms, séparent les 5 appels ; le plus grand des autres n'est que de 78 ms.

- **La lenteur vient de la boucle des lectures de chauffeurs** : 10 001 `findOne` successifs, un par
  course payée. C'est ANO-EF-ADM-03 (S4 : 10 002 lectures par appel). Chaque lecture ne coûte
  qu'environ 0,14 ms. Mais la boucle attend chaque réponse avant de lancer la lecture suivante :
  environ 1,4 s par appel.
- **Ce n'est pas MongoDB qui est lent.** Le fil principal n'attend ses réponses qu'un tiers du temps
  (33,6 %), soit environ 0,05 ms par lecture.
- **Ce n'est pas le calcul des totaux.** Il n'apparaît pas parmi les fonctions coûteuses : tout le
  code de l'application pèse 3,5 %, et surtout `sansId`.
- **Le temps va au coût fixe de chaque lecture dans le serveur, payé 10 001 fois.** Il se répartit
  ainsi :
  - préparer et envoyer la commande : `writeCommand`, 1 050 ms, dont 785 ms d'écriture sur le
    socket ;
  - lire et décoder la réponse : `shift`, `deserializeObject` ;
  - ouvrir et lire un curseur : `cursorInit`, `next` ;
  - reprendre une promesse à chaque `await` : `runMicrotasks`, et 368 ms d'`async_hooks`.
- **La lecture des courses pèse peu.** Elle se fait une fois par appel, et prend au plus 0,18 à
  0,22 s. Le calcul qu'elle demande prend 132 ms par appel : réception et décodage par `toArray`,
  puis copie par `sansId`. C'est la réponse à la question laissée par l'étape 3 (§ 4,
  ANO-ENF-PERF-02).
- **Conclusion.** ANO-ENF-PERF-02 et ANO-EF-ADM-03 ont la même cause, maintenant mesurée. Un seul
  rapport d'anomalie peut citer les deux exigences, comme l'étape 3 le prévoyait.
- **Ordre de grandeur, pas une mesure.** Si les chauffeurs étaient lus une seule fois, il resterait
  la lecture des courses, au plus 0,2 s par appel d'après ce profil, sous les 500 ms d'ENF-PERF-02.
  L'étape 6 le vérifiera sur la copie corrigée.

## 4. Vérification des outils

- `fabrique-profil.mjs` lance, avec le Node de l'image, un processus au déroulé connu :
  - 1 s de calcul ;
  - 3 s d'attente ;
  - 2 s où 5 ms de calcul alternent avec 5 ms d'attente ;
  - 3 s d'attente.
- `resumer-profil.mjs` y retrouve deux périodes de 1,01 et 2,01 s, aucune activité hors des
  périodes, et 52 % d'attente dans la seconde.
- Les profils de `--cpu-prof` marquent donc bien l'attente du fil principal (`(idle)`).
- Pour la conception (« À vérifier ») : aux deux passages, `docker stop` arrête le serveur proprement.
  Next.js ferme le serveur, appelle `process.exit(0)`, et Node écrit le profil.
- `detailler-appels.mjs` est confronté à une mesure indépendante, les durées relevées par curl. Pour
  les appels 2 à 5, l'écart ajouté à la boucle dépasse la durée mesurée par curl de 17 à 35 ms
  seulement, soit le temps qui sépare deux lancements de curl.

## 5. Écarts à la fiche de l'étape 0

- **Premier passage remplacé : défaut du résumé, corrigé.**
  - Au premier passage (0 h 24), les appels ont duré 1,85 ; 1,56 ; 1,52 ; 1,60 et 1,51 s, et le
    serveur s'est arrêté avec le code 0.
  - Mais le résumé délimitait alors les périodes par plus de 2 s sans aucun échantillon actif.
    Pendant les pauses, les minuteurs du pilote MongoDB donnent un échantillon toutes les 0,5 à 1 s
    environ. Ils ont rattaché aux appels les 2,8 s de pause qui les précédaient.
  - Résultat : 52 % d'attente sur 10,97 s, au lieu de 35,6 % sur 8,17 s.
  - Désormais, un échantillon ne délimite une période que s'il est entouré d'au moins 10 ms
    d'activité dans les 100 ms centrées sur lui. Le temps des échantillons isolés est donné à part.
  - Vérification : le profil fabriqué donne les mêmes deux périodes qu'avant (§ 4). Le premier
    profil de S6 donne une période des appels de 33,92 à 42,09 s, et 35,6 % d'attente.
  - S6 a été rejoué pour que le bilan, le profil et le résumé viennent du même passage.
- **Condition ajoutée au script.**
  - Un conteneur redémarré, et non recréé, garde le profil du passage précédent, et le script
    l'aurait copié. Le script s'arrête donc avec le code 3 si un profil existe déjà.
  - Essai : avec un faux profil placé dans le conteneur, le script s'arrête aussitôt avec le code 3.
    Le conteneur a ensuite été recréé.
- **Même profil sur la copie corrigée** (étape 0, § 5) : fait à l'étape 6, avec la copie corrigée.

## 6. Lire le profil dans Chrome DevTools

1. Dans Chrome, ouvrir un onglet vide, puis les outils de développement (⌥⌘I), onglet
   **Performance**.
2. Bouton **Load profile** (flèche vers le haut, dans la barre de l'onglet) : charger
   `tests/perf/resultats/profil-statistiques-g03.cpuprofile`.
3. La vue d'ensemble, en haut, couvre les 44,75 s du serveur.
   - On y voit de petits blocs vers 0, 8,4, 15,8 et 22,9 s (périodes 1 à 4 du § 2).
   - Puis un bloc dense de 26,0 à 34,5 s : les 5 appels. Le sélectionner à la souris dans la vue
     d'ensemble.
4. Onglet **Bottom-Up**, en bas, trié par **Self Time**.
   - En tête, parmi les fonctions : `writeBuffer`, `deserializeObject`, `runMicrotasks`,
     `promiseInitHook` et `sansId`, avec les durées du § 2 à quelques millisecondes près.
   - Déplier `writeBuffer` : ses appelants remontent jusqu'à `writeCommand` (`connection.js`, pilote
     MongoDB).
   - Avec **Group by URL**, les fichiers du pilote (`connection.js`, `bson.cjs`,
     `abstract_cursor.js`…) passent devant le code de l'application (`238.js`).
5. Onglet **Call Tree** : sous `processTicksAndRejections` > `runMicrotasks`, on trouve les reprises
   de promesses :
   - celles du pilote : `writeCommand`, `command`, `toArray`, `next`, `cursorInit` ;
   - celles de l'application : `chauffeur`, `courses`.
6. Dans le flame chart du fil principal, zoomer (molette, ou touches W et S) sur le passage d'un
   appel au suivant, par exemple de 28,1 à 28,5 s.
   - Le début de l'appel 2 est un bloc de `toArray` → `deserializeObject`, puis de `courses` →
     `sansId` : la lecture des courses.
   - Suit la longue boucle des lectures de chauffeurs.
7. Zoomer sur quelques millisecondes de cette boucle.
   - Les piles se suivent, une par échantillon, d'environ 1,2 ms chacune. Elles alternent entre
     l'envoi d'une commande (`writeCommand` → `writeBuffer`), le décodage d'une réponse (`next` →
     `deserializeObject`), la reprise de `chauffeur` et des trous : l'attente de MongoDB.
   - Une lecture (0,14 ms) est plus brève qu'un intervalle d'échantillonnage (1,2 ms). Chaque
     échantillon tombe donc sur une lecture différente, et le motif ne se voit qu'en proportions.
8. Figures versées dans `docs/lot7/` (étape 0, § 10). Elles sont **générées** à partir du même
   profil par `tests/perf/outils/figures-profil.mjs` (rendu par le Chromium de Playwright), et non
   capturées dans DevTools ; chacune le dit dans son en-tête. Elles montrent les mêmes vues, avec le
   même découpage du temps :
   - `etape5-bottom-up.png` : la vue du point 4, sélection des 5 appels (26,0 à 34,5 s) et temps
     propre de chaque fonction ; valeurs à quelques millisecondes de celles du § 2 (`writeBuffer`
     780 ms, `deserializeObject` 425 ms, `sansId` 222 ms) ;
   - `etape5-appel.png` : la vue du point 6, de 28,1 à 28,5 s, avec la lecture des courses
     (`courses` → `sansId`) puis le début de la boucle ;
   - `etape5-lectures.png` : la vue du point 7, 12 ms au milieu de la boucle du 3e appel.

   Régénérer : `node tests/perf/outils/figures-profil.mjs tests/perf/resultats/profil-statistiques-g03.cpuprofile docs/lot7`.

## 7. Limites

- Les valeurs valent pour cet environnement (étape 0, § 3) : l'application et MongoDB partagent la
  machine virtuelle de Docker. Au lancement, le Mac utilisait 6,1 Go de mémoire d'échange, avec 30 %
  de mémoire libre et une charge de 3,3. S6 ne mesure pas de seuil, mais la répartition du temps.
- Le profileur échantillonne : une fonction plus brève que l'intervalle (1,2 ms) n'est vue qu'en
  proportion. Sur 8,52 s, soit environ 7 000 échantillons, les parts sont solides ; les quelques
  millisecondes d'une petite fonction le sont moins.
- 5 appels seulement, dont un premier plus lent : les parts reflètent surtout les 4 appels suivants.
- L'attente (`(idle)`) compte aussi le court intervalle entre deux appels : curl se termine, puis le
  script relance curl.
- Les bornes d'une boucle (§ 3) sont celles de ses échantillons de `DepotMongo.chauffeur`, un toutes
  les 13 ms en moyenne. Les durées des boucles et les écarts sont donc précis à quelques dizaines de
  millisecondes.
- Observation hors du champ de S6, sans verdict : la connexion occupe le fil principal 37 ms avec
  `scryptSync`, un hachage synchrone du mot de passe.

## 8. Durées

- Chaque passage dure environ 50 s : trois pauses de 10 s, environ 9 s d'appels, puis l'arrêt. Le
  résumé prend quelques secondes.
- Les deux passages, la correction du résumé et ses vérifications ont eu lieu entre 0 h 23 et
  0 h 38.
