# Lot 7 — Étape 6 : contrôle des faux positifs sur la copie corrigée

Auteur : Jovanny (G03). Référence unique : cahier des charges v1.0, § 1.2 (cache des estimations),
EF-ADM-02, EF-ADM-03, ENF-PERF-01 à 03.

L'énoncé (§ 6) : « Un test qui échoue sur une version conforme au cahier des charges est un faux
positif, et il coûte des points » (−0,5 point chacun, § 10). Les scénarios sont donc rejoués sur une
copie de G03 où les défauts visés sont corrigés d'après le CdC (étape 0, § 8) :
- un test `ANO-` doit échouer sur G03 et passer sur la copie ;
- un test conforme doit passer sur les deux versions.

Fichiers :
- `tests/perf/preparer-courses.k6.js` — S2, corrigé : mesures regroupées par action (§ 5) ;
- `tests/perf/resultats/`, les résultats de la copie, sous l'étiquette `corrigee` :
  - S1 : `estimation-corrigee.txt` et `.json` ;
  - S2 : `preparer-courses-corrigee.txt` et `.json` ;
  - S3 : `ANO-ENF-PERF-02-statistiques-corrigee.txt` et `.json` ;
  - EF-ADM-02 : `totaux-statistiques-corrigee.txt` et `.json` ;
  - S4 : `ANO-EF-ADM-03-lectures-statistiques-corrigee-10001-courses.txt` ;
  - S5 : `ANO-ENF-PERF-03-endurance-corrigee-bilan.txt`, `-memoire.csv`, `.txt` et `.json`, ainsi
    que `-machine.csv` (état de la machine hôte toutes les 30 s) ;
  - S6 : `profil-statistiques-corrigee.cpuprofile`, `-bilan.txt`, `-resume.txt` et `-appels.txt` ;
- hors du dépôt : la copie corrigée, `../copie-corrigee-g03` (§ 1).

Conception : [étape 0](etape0-conception.md), § 5 et § 8. Résultats de G03 :
[étape 2](etape2-s1-estimations.md) (S1), [étape 3](etape3-statistiques.md) (S2 à S4),
[étape 4](etape4-endurance.md) (S5), [étape 5](etape5-profil.md) (S6).

## 1. La copie corrigée

C'est la copie faite au lot 6 (étape 4) : une copie du dépôt hors du projet, sans `.git`. Elle
corrigeait déjà 4 défauts, chacun d'après le CdC :
- `src/domain/geo.ts`, longueur d'une trace (EF-PAI-01) ;
- `src/domain/regles.ts`, commission (EF-PAI-05) ;
- `src/services/services.ts`, `lireCourse` (EF-CYC-02) ;
- `src/app/chauffeurs/[id]/Commentaires.tsx` (EF-NOT-03).

Le lot 7 y ajoute 2 corrections, marquées comme les autres par un commentaire « CORRECTION » suivi
de l'exigence :

| Fichier | Exigence (CdC) | Dans G03 (code lu, sans servir d'oracle) | Correction |
|---|---|---|---|
| `src/services/services.ts`, `statistiques()` | EF-ADM-03 : « un nombre de lectures en base indépendant du nombre de courses » | un `depot.chauffeur()` par course payée, dans la boucle | les chauffeurs sont lus une fois (`depot.chauffeurs()`), puis cherchés par identifiant ; le nom renvoyé reste le même |
| `src/infra/cache.ts`, `CacheEstimations.ecrire` | § 1.2 : « 1 000 entrées au plus, durée de vie 5 minutes » | la limite `max` n'est jamais utilisée | au-delà de 1 000 entrées, l'entrée la moins récemment utilisée est retirée : `lire` place déjà l'entrée lue en fin de file |

- Contrôle : `diff -rq` entre le `src/` de la copie et celui du dépôt ne liste que 5 fichiers, ceux
  des 6 corrections (2 dans `services.ts`).
- Image `bendskin-lot7-app:corrigee` (`sha256:86a03c4e0439…`, 245 Mo), construite le 09/12 par le
  même Dockerfile, en 27 s :

  ```sh
  APP_CONTEXTE=<chemin de la copie corrigée> APP_VERSION=corrigee \
    docker compose -f tests/perf/docker-compose.yml build app
  ```

  - `next build` a contrôlé le code et les types sans erreur (« Linting and checking validity of
    types »).
  - Le Dockerfile désigne `node:22-alpine` sans empreinte (étape 1). L'image a bien le même Node
    v22.23.5 que l'image `g03`, qui n'est pas touchée.
- La copie se lance en plaçant `APP_VERSION=corrigee` devant les commandes `up` de l'étape 1 (§ 1).

## 2. Déroulement (09/12/2026)

Chaque scénario se lance comme sur G03 (étapes 2 à 5), sur l'image `corrigee`. Les scripts reçoivent
l'étiquette `corrigee`, qui nomme leurs résultats. Depuis la racine du dépôt, avec
`F=tests/perf/docker-compose.yml` :

```sh
# MongoDB, avec les 10 001 courses payées de l'étape 3 : S4, S3, puis les totaux
MONGODB_URI=mongodb://mongo:27017 APP_VERSION=corrigee docker compose -f $F up -d mongo app
tests/perf/ANO-EF-ADM-03-lectures-statistiques.sh 2 \
  > tests/perf/resultats/ANO-EF-ADM-03-lectures-statistiques-corrigee-10001-courses.txt 2>&1
docker compose -f $F run --rm k6 run --quiet --summary-export=resultats/ANO-ENF-PERF-02-statistiques-corrigee.json \
  ANO-ENF-PERF-02-statistiques.k6.js > tests/perf/resultats/ANO-ENF-PERF-02-statistiques-corrigee.txt 2>&1
docker compose -f $F run --rm k6 run --quiet --summary-export=resultats/totaux-statistiques-corrigee.json \
  totaux-statistiques.k6.js > tests/perf/resultats/totaux-statistiques-corrigee.txt 2>&1
# S6 : serveur recréé avec le profileur
MONGODB_URI=mongodb://mongo:27017 APP_VERSION=corrigee \
NODE_OPTIONS_PERF='--cpu-prof --cpu-prof-dir=/app/profils --cpu-prof-name=statistiques.cpuprofile' \
  docker compose -f $F up -d --force-recreate app
tests/perf/profil-statistiques.sh corrigee > tests/perf/resultats/profil-statistiques-corrigee-bilan.txt 2>&1
# En mémoire : S1, S2, puis S5, chacun sur un serveur recréé
MONGODB_URI= APP_VERSION=corrigee docker compose -f $F up -d --force-recreate app
docker compose -f $F run --rm k6 run --quiet --summary-export=resultats/estimation-corrigee.json \
  estimation.k6.js > tests/perf/resultats/estimation-corrigee.txt 2>&1
MONGODB_URI= APP_VERSION=corrigee docker compose -f $F up -d --force-recreate app
docker compose -f $F run --rm k6 run --quiet --summary-export=resultats/preparer-courses-corrigee.json \
  preparer-courses.k6.js > tests/perf/resultats/preparer-courses-corrigee.txt 2>&1
MONGODB_URI= APP_VERSION=corrigee docker compose -f $F up -d --force-recreate app
tests/perf/ANO-ENF-PERF-03-endurance.sh corrigee \
  > tests/perf/resultats/ANO-ENF-PERF-03-endurance-corrigee-bilan.txt 2>&1
docker compose -f $F down
```

| Heure | Étape | Données |
|---|---|---|
| 0 h 55 min 47 s | démarrage de MongoDB et de l'application, sans autre client | MongoDB : 10 001 courses payées (volume de l'étape 3) |
| 0 h 55 min 56 s | S4 | MongoDB |
| 0 h 56 min 04 s | S3, puis le test des totaux | MongoDB |
| 0 h 56 min 27 s à 0 h 56 min 59 s | S6, sur un serveur recréé avec le profileur : 5 appels vers 0 h 56 min 48 s, puis arrêt du serveur (code 0) | MongoDB |
| 0 h 57 min 41 s à 0 h 58 min 42 s | S1 | en mémoire |
| 0 h 58 min 57 s à 0 h 59 min 45 s | S2 corrigé | en mémoire |
| 1 h 00 min 21 s à 1 h 30 min 23 s | S5, puis critère A3 ; état de la machine hôte relevé toutes les 30 s | en mémoire |
| 1 h 31 | arrêt complet (`down`) ; le volume garde les courses | — |

MongoDB est resté démarré, sans client, après S6 (§ 6).

## 3. Résultats

| Exigence | Test | Attendu | G03 | Copie corrigée | Sur la copie |
|---|---|---|---|---|---|
| ENF-PERF-01 | S1 | p95 < 300 ms ; échecs < 1 % | p95 13,85 ms ; 0 échec sur 152 192 | p95 10,99 ms ; 0 échec sur 192 499 | tenue |
| ENF-PERF-02 | S3 (`ANO-`) | p95 < 500 ms | **p95 de 2,30 à 3,69 s** (3 passages) | p95 194 ms | tenue |
| EF-ADM-02 | totaux | totaux exacts | 6 contrôles sur 6 | 6 sur 6 | tenue |
| EF-ADM-03 | S4 (`ANO-`) | autant de lectures qu'avec 1 course payée, soit 2 | **10 002** | 2 | tenue |
| ENF-PERF-03 | S5 (`ANO-`), critère A3 | rapport ≤ 1,10 | **1,320, puis 1,951** | 1,005 | tenue |
| — | S2, préparation | statuts et états du cycle de F5 | 60 001 contrôles sur 60 001 | 60 001 sur 60 001 | réussie |

**Aucun faux positif.**
- Les 3 tests `ANO-` échouent sur G03 et passent sur la copie.
- Les tests conformes (S1, les totaux) et la préparation (S2) réussissent sur les deux versions.
- Sur la copie, chaque test se termine avec le code 0.

### S3 et S4

- S3, durée des 50 appels sur la copie : minimum 121,92 ms, médiane 140,87 ms, p90 168,34 ms, p95
  194,38 ms, p99 206,72 ms, maximum 208,97 ms.
  - Le plus lent a duré 209 ms ; sur G03, le plus rapide des 150 appels avait duré 1,44 s.
  - La médiane de G03, de 1,61 à 1,64 s, fait plus de 11 fois celle de la copie.
- S4, lectures pour un seul appel :

  | Version | `courses` | `chauffeurs` | Lectures |
  |---|---|---|---|
  | G03 | find 1, getMore 10 | find 10 001 | 10 002 |
  | copie corrigée | find 1, getMore 10 | find 1 | 2 |

  - Les 10 getMore sont la suite du curseur de l'unique lecture des courses : ils ne comptent pas
    (A5).
  - Ni commande ni écriture, dans les deux versions.
  - Avec 10 001 courses payées, la copie fait 2 lectures, autant que G03 avec une seule. Cette
    référence vient de G03 (§ 6).

### S5

VmRSS, médiane par période de 5 min, en kB (nombre de relevés entre parenthèses) :

| Version | Premier relevé | 0-5 min | 5-10 | 10-15 | 15-20 | 20-25 | 25-30 |
|---|---|---|---|---|---|---|---|
| G03, second passage | 104 564 | 194 740 (30) | **274 130** (30) | 340 808 (29) | 401 196 (30) | 471 800 (29) | **534 856** (30) |
| copie corrigée | 102 324 | 177 618 (30) | **180 074** (30) | 180 912 (29) | 181 006 (30) | 181 228 (29) | **180 904** (30) |

- **Sur la copie, la mémoire se stabilise.**
  - VmRSS monte surtout pendant la première minute : de 102 324 kB au premier relevé à 175 428 kB
    à 1 min.
  - Elle gagne encore 5 388 kB jusqu'à 10 min (180 816 kB).
  - Ensuite, jusqu'à la fin de la charge, elle reste entre 180 732 et 181 804 kB. Après la charge :
    181 336 kB.
- **Sur G03, elle croissait** d'environ 13 Mo par minute, sans palier, jusqu'à 564 148 kB après la
  charge.
- Les instantanés de l'étape 4 désignaient le cache : il retenait 101,1 % de la croissance du tas.
  Borné, il ne fait plus grossir la mémoire.
- Pas d'instantané, comme l'annonçait l'étape 4 (§ 6) : les entrées du cache ne sont pas comptées.
  La limite du § 1.2 se vérifie par la stabilité de la mémoire (étape 0, § 1).

La charge, d'après k6 :

| Élément | Prévu (A2) | G03, second passage | Copie corrigée |
|---|---|---|---|
| Requêtes | 360 000, soit 200 par seconde | 359 394, soit 199,7 par seconde | 359 978, soit 199,99 par seconde |
| Itérations abandonnées | 0 | 607 (0,17 %) | 23 (0,006 %) |
| Requêtes en échec | — | 0 | 0 |
| Durée : médiane ; p95 ; p99 ; maximum | — | 1,48 ms ; 2,43 ms ; 7,11 ms ; 2,26 s | 1,37 ms ; 2,29 ms ; 5,62 ms ; 211 ms |
| Requêtes aux deux contrôles réussis (statut 200, forme d'EF-TAR-09) | — | 359 394 sur 359 394 | 359 978 sur 359 978 |

- k6 signale une fois qu'il manque d'utilisateurs virtuels : 1 s après le début sur la copie, 19 s
  sur G03.
- k6 compte 2 contrôles par requête : 719 956 réussis sur 719 956 pour la copie, 718 788 sur 718 788
  pour G03. Le tableau compte les requêtes, comme l'étape 4.

La machine hôte, pendant la charge :

| Élément | G03, second passage (61 relevés) | Copie corrigée (60 relevés) |
|---|---|---|
| Mémoire d'échange utilisée | 5,7 à 6,9 Go | 6,3 à 6,6 Go |
| Charge sur 1 min, au plus | 9,9 | 8,4 |
| Pages échangées, lues ou écrites | 13,7 Go | 4,6 Go |

Aucun effet visible sur la mesure : aucun échec, un p99 de 5,62 ms.

### S6

Le profil de l'étape 5, refait sur la copie :

| Élément | G03 (étape 5) | Copie corrigée |
|---|---|---|
| 5 appels, durées mesurées par curl | 2,18 ; 1,59 ; 1,55 ; 1,59 ; 1,53 s | 0,34 ; 0,18 ; 0,15 ; 0,24 ; 0,15 s |
| Période des appels, d'après le résumé | 26,03 à 34,54 s : 8,52 s, dont 5 317 ms d'activité | 22,28 à 23,46 s : 1,18 s, dont 980 ms d'activité |
| Attente (`(idle)`) | 2 865 ms (33,6 %) | 187 ms (15,9 %) |
| Pilote MongoDB | 2 415 ms (28,4 %) | 423 ms (35,9 %) |
| Code de l'application | 300 ms (3,5 %) | 215 ms (18,2 %) |
| Ramasse-miettes | 320 ms (3,8 %) | 188 ms (15,9 %) |
| En tête du temps propre, parmi les fonctions | `writeBuffer` 785 ms, `deserializeObject` 426 ms, `runMicrotasks` 260 ms | `deserializeObject` 207 ms, `sansId` 190 ms, `toUTF8` 53 ms |
| Boucle des lectures de chauffeurs (`detailler-appels.mjs`) | 1,33 à 1,70 s par appel | aucune : pas un échantillon de `DepotMongo.chauffeur` |
| Calcul de la lecture des courses (`detailler-appels.mjs`) | 132 ms par appel | 124 ms par appel |

- **La boucle des lectures de chauffeurs a disparu**, et avec elle l'essentiel de l'attente et du
  pilote : 187 ms d'attente au lieu de 2 865, 423 ms de pilote au lieu de 2 415.
- **Il reste la lecture des 10 001 courses**, faite à chaque appel : le décodage par `toArray`
  (425 ms en temps inclusif sur les 5 appels), puis la copie par `sansId` (190 ms).
  - Les parts de l'application et du ramasse-miettes augmentent parce que le total a fondu.
  - Leurs durées, elles, baissent : 215 ms contre 300 pour l'application, 188 ms contre 320 pour le
    ramasse-miettes.
- **Ce calcul coûte à peu près autant dans les deux versions** : 132 ms par appel sur G03, 124 ms sur
  la copie, pour le même code. L'écart entre les deux versions tient donc à la boucle des lectures de
  chauffeurs, comme l'étape 5 le concluait.
- **L'ordre de grandeur de l'étape 5 se confirme**, à quelques dizaines de millisecondes près.
  - Elle estimait qu'une fois les chauffeurs lus une seule fois, il resterait au plus 0,2 s par
    appel.
  - Sur la copie, S3 mesure une médiane de 141 ms et un maximum de 209 ms. Sous le profileur, les
    appels 2 à 5 durent de 0,15 à 0,24 s.
- La durée d'un appel dépend encore du nombre de courses, puisque chaque appel les lit toutes. C'est
  le nombre de lectures qui n'en dépend plus (EF-ADM-03). ENF-PERF-02 ne fixe son seuil qu'à 10 000
  courses.
- La première ligne de `profil-statistiques-corrigee-appels.txt` rappelle les paramètres de l'outil
  (5 appels, 10 001 lectures attendues par appel). La deuxième constate l'absence de la boucle.

## 4. S1 : observations, hors du verdict

- 192 499 estimations en 1 min, soit 3 203 par seconde, contre 152 192 (2 532 par seconde) sur G03.
- Durées : médiane 5,33 ms, p99 14,01 ms, maximum 264 ms. Sur G03 : 6,21 ms, 27,86 ms et 3,4 s.
- Loi de Little : 3 202,7 itérations par seconde × 6,23 ms, durée moyenne d'une itération, donnent
  19,95. Les 20 utilisateurs virtuels ont été occupés toute la minute, comme sur G03.
- VmRSS après la mesure : 106 104 kB, contre 363 516 kB sur G03 (étape 2, § 5). Le cache borné ne
  garde plus chaque estimation.
- Ce ne sont que des observations. S1 ne fixe qu'un seuil, et la machine n'était pas dans le même
  état lors des deux mesures (§ 6 et § 8).

## 5. S2 : mesures regroupées par action

- **Le défaut (étape 3, § 3).** L'adresse de chaque action contient l'identifiant de sa course. k6
  regroupait les mesures par adresse, et signalait jusqu'à 400 118 séries de mesures.
- **La correction.**
  - Chaque action reçoit l'étiquette `name` `${BASE}/api/courses/{id}/<action>`.
  - L'option `systemTags` reprend les étiquettes par défaut de k6, sauf `url`.
  - Le reste du script ne change pas : mêmes requêtes, mêmes contrôles.
- **Vérification, sur la copie en mémoire :**
  - 10 000 courses payées en 47 s, soit 211 par seconde ; 86 par seconde pour G03, sur MongoDB ;
  - 60 008 requêtes, aucune en échec ; 60 001 contrôles réussis sur 60 001 ; code de sortie 0 ;
  - aucune alerte sur les séries de mesures. k6 n'en signale qu'au-delà de 100 000 : il y en a donc
    moins.
- Les résultats de G03 (`preparer-courses-g03.*`) restent ceux du script d'origine (étape 3).

## 6. Écarts à la fiche de l'étape 0

- **Tests rejoués en plus de ceux du § 8** (S1, S3, S4, S5) :
  - `totaux-statistiques.k6.js`, qui porte depuis l'étape 3 les contrôles d'EF-ADM-02 tirés de S3 ;
  - S2, pour vérifier sa correction.

  S6, rejoué lui aussi, était prévu au § 5.
- **S4 : une seule mesure, à 10 001 courses.**
  - Le § 5 prévoit deux mesures, à 1 et à 10 001 courses payées.
  - Sur la copie, la référence, 2 lectures à 1 course payée, est celle de G03 (étape 3). Elle est
    passée au script (`… .sh 2`).
  - Mesurer la copie avec 1 course aurait demandé une autre base que le volume des 10 001 courses.
- **S2 en mémoire**, et non sur MongoDB.
  - Il exige une base qui ne contient que `crs-demo-1`, et refuse de tourner deux fois sur la même
    base.
  - Or le volume garde les 10 001 courses de l'étape 3, qui servent à S3, S4 et S6 sur les deux
    versions.
- **Données de G03 sur MongoDB.**
  - S3, S4, S6 et les totaux lisent les courses enregistrées par G03, avec sa commission de 78 FCFA
    par course (ANO-EF-PAI-05, étape 3). Ces tests ne font que lire.
  - Les totaux comparent les commissions à la liste des courses renvoyée par l'API, et non au taux
    du CdC : ils n'en dépendent pas.
- **MongoDB démarré pendant S1, S2 et S5.**
  - Sur la copie, MongoDB est resté démarré après S6, sans client. Sur G03, aucun autre conteneur ne
    tournait pendant S1 (étape 2), et MongoDB était arrêté pendant S5 (étape 4).
  - Les verdicts n'en dépendent pas. A3 ne mesure que la mémoire du processus du serveur. S1 tient
    ses seuils malgré ce conteneur en plus, qui ne pouvait que le ralentir.
- **S1 sans `docker stats`.** Ce relevé (étape 0, § 3) repère un k6 saturé, dont les durées seraient
  gonflées. Or S1 tient ses seuils sur la copie : des durées gonflées n'y changeraient rien.
- **État de la machine hôte relevé toutes les 30 s pendant S5**, comme au second passage de G03
  (étape 4, § 4).

## 7. Comparer les profils dans Chrome DevTools (facultatif)

1. Comme à l'étape 5 (§ 6, points 1 et 2), charger
   `tests/perf/resultats/profil-statistiques-corrigee.cpuprofile` dans l'onglet **Performance**.
2. La vue d'ensemble couvre 33,63 s. Le bloc des 5 appels va de 22,3 à 23,5 s : le sélectionner.
3. Onglet **Bottom-Up**, trié par **Self Time**.
   - En tête, parmi les fonctions : `deserializeObject` et `sansId`, avec les durées du § 3 à
     quelques millisecondes près.
   - `writeBuffer`, en tête sur G03, est absent des premières lignes.
4. Dans le flame chart, sur un appel : `toArray` → `deserializeObject`, puis `courses` → `sansId`,
   et aucune pile de `chauffeur`.
5. Capture facultative, à verser dans `docs/lot7/` : `etape6-bottom-up.png`, la vue du point 3, à
   comparer avec `etape5-bottom-up.png`.

## 8. Limites

- Un seul passage par scénario sur la copie.
- La copie corrige 6 défauts à la fois. D'après le `diff` (§ 1), chaque test `ANO-` ne rencontre
  qu'une correction sur son chemin :
  - S3 et S4 : `statistiques()` ;
  - S5 : le cache. Les estimations passent aussi par `distance` et `tarif`, inchangés. La correction
    d'EF-PAI-01 porte sur la longueur d'une trace (`longueurTrace`), pas sur `distance`.
- Seul S2 passe par deux corrections du lot 6 : la longueur de la trace à « terminer » (EF-PAI-01)
  et la commission au paiement (EF-PAI-05). Ses contrôles n'en dépendent pas : sa trace d'un seul
  segment donne 2 400 m dans les deux versions, et la commission n'est pas contrôlée.
- Les valeurs valent pour cet environnement (étape 0, § 3).
  - Au lancement de S4 : 6,0 Go de mémoire d'échange utilisés, 29 % de mémoire libre et une charge
    de 2,5.
  - Au lancement de S5 : 6,5 Go, 27 % et 3,9.
- La correction de S2 n'est vérifiée que par l'absence d'alerte : sous 100 000 séries, k6 n'en
  affiche pas le nombre.

## 9. Durées

- Corrections et construction de l'image (27 s) : de 0 h 53 à 0 h 55.
- Sur MongoDB : S4, S3, les totaux et S6, de 0 h 55 min 47 s à 0 h 57.
- En mémoire : S1 (1 min), S2 (48 s), puis S5 (30 min de charge, 31 min en tout), de
  0 h 57 min 39 s à 1 h 31.
- En tout, de 0 h 53 à 1 h 31, soit environ 38 min.
