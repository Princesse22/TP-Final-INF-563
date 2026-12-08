# Lot 7 — Étape 2 : S1, ENF-PERF-01 (estimations sous 20 utilisateurs)

Auteur : Jovanny (G03). Référence unique : cahier des charges v1.0, ENF-PERF-01, EF-TAR-08,
EF-TAR-09, § 1.2, § 4.1.

Fichiers :
- `tests/perf/estimation.k6.js` — S1, qui remplace l'exemple fourni (raisons : étape 0, § 5) ;
- `tests/perf/resultats/estimation-g03.txt` — résumé de k6 ;
- `tests/perf/resultats/estimation-g03.json` — le même résumé, lisible par un programme ;
- `tests/perf/resultats/estimation-g03-docker-stats.txt` — processeur et mémoire des conteneurs du
  lot 7 pendant la mesure (heure ; conteneur ; processeur ; mémoire).

Conception : [étape 0](etape0-conception.md), § 5. Outillage : [étape 1](etape1-outillage.md).

## 1. Scénario

| Élément | Choix |
|---|---|
| Charge | scénario `estimations`, exécuteur `constant-vus` : 20 utilisateurs virtuels pendant 1 min, sans pause, sans montée ni descente |
| Requêtes | `POST /api/estimations`, attente 0 s, en-tête `X-Test-Now` = T0. L'itération n envoie `trajet(n)`, n étant son numéro dans le scénario, tous utilisateurs confondus : aucun trajet ne revient |
| Préparation | une estimation (le trajet de P1a) avant la mesure, hors des seuils ; si elle ne renvoie pas 200, le test s'arrête |
| Seuils | `http_req_duration{scenario:estimations}` : p(95) < 300 ; `http_req_failed{scenario:estimations}` : rate < 0,01 |
| Contrôles | statut 200 ; forme de la réponse (EF-TAR-09) : `distanceM`, `montant`, `detail.tranches` et `detail.minutesAttente` sont des nombres, `detail.nuit` un booléen. Comptés à part des seuils |
| Résumé | moyenne, minimum, médiane, maximum, p90, p95 et p99 |

Chaque mesure se fait sur un serveur qui vient de démarrer. Sur le même serveur, une nouvelle
exécution enverrait les mêmes trajets, que le cache garde 5 minutes (§ 1.2) : elle mesurerait le
cache.

## 2. Mesure

Le 08/12/2026, de 17 h 21 min 12 s à 17 h 22 min 14 s, depuis la racine du dépôt, avec
`F=tests/perf/docker-compose.yml` :

```sh
MONGODB_URI= docker compose -f $F up -d app
docker compose -f $F run --rm k6 run --quiet --summary-export=resultats/estimation-g03.json \
  estimation.k6.js > tests/perf/resultats/estimation-g03.txt
docker compose -f $F down
```

Pendant la mesure, toutes les 2 s environ :

```sh
docker stats --no-stream --format '{{.Name}};{{.CPUPerc}};{{.MemUsage}}' \
  $(docker ps -q --filter name=bendskin-lot7) | sed "s/^/$(date +%H:%M:%S);/"
```

- Application en mémoire (`MONGODB_URI` vide), `TEST_MODE=1`, `TZ=UTC`, `NODE_OPTIONS` vide ;
  Node v22.23.5, k6 v2.4.0.
- Aucun autre conteneur ne tournait dans Docker.
- `--quiet` retire seulement la barre de progression du résumé.

## 3. Résultats sur G03

| Indicateur (SLI) | Mesure | Objectif (SLO) | Verdict |
|---|---|---|---|
| p95 de la durée des requêtes | 13,85 ms | < 300 ms | tenu |
| part des requêtes en échec | 0,00 % (0 sur 152 192) | < 1 % | tenu |

- 152 192 requêtes en 1 min, soit 2 532 par seconde.
- Durée des requêtes : moyenne 7,66 ms, médiane 6,21 ms, p90 11,22 ms, p99 27,86 ms, maximum 3,4 s.
- Contrôles : 304 384 réussis sur 304 384. Chaque réponse est un 200 de la forme d'EF-TAR-09.
- k6 se termine avec le code 0 : les deux seuils sont tenus.

**ENF-PERF-01 est tenue par G03 dans cet environnement**, avec un p95 près de 22 fois sous
l'objectif. Pas d'étiquette ANO- : S1 reste un test conforme, que le lot 10 peut lancer comme tâche
bloquante.

## 4. Contrôles de la mesure

- **Loi de Little** (séance 12), N = X × R : 2 531,8 itérations par seconde × 7,88 ms, durée
  moyenne d'une itération, donnent 19,95. Les 20 utilisateurs virtuels ont donc été occupés toute la
  minute. Une itération dure en moyenne 0,22 ms de plus que sa requête : le travail de k6 (trajet,
  contrôles).
- **k6 n'a pas saturé.** Critère fixé avant la mesure : k6 et l'application ensemble sous 720 %,
  soit 90 % des 8 processeurs de la machine virtuelle (100 % = un processeur). Sur 29 relevés :
  - k6 : médiane 43 %, maximum 55 % ;
  - application : médiane 125 %, maximum 183 % ;
  - ensemble : maximum 222 %.
- Avec 20 utilisateurs sans pause et un k6 loin de saturer, le serveur n'attend jamais de travail.
  Ce débit, environ 2 500 estimations par seconde, est donc le débit maximal de l'application dans
  cet environnement ; S5 s'y réfère (§ 6).

## 5. Observations, hors du verdict

- **Un maximum isolé.** Une requête a duré 3,4 s et une itération 4,47 s, pour un p99 de
  27,86 ms. Cette itération a passé au moins 1,07 s hors de sa requête, du côté de k6 ou de la
  machine virtuelle. La cause n'est pas établie, car le résumé ne garde pas l'instant de chaque
  requête. Le p95 n'en dépend pas.
- **La mémoire du serveur a grossi pendant toute la minute.** VmRSS est passé de 116 308 kB après
  le démarrage à 363 516 kB après la mesure. Le conteneur est passé de 206 à 417 Mio, sans palier.
  S1 ne conclut rien sur la mémoire, qui est l'objet de S5 (ENF-PERF-03, cache du § 1.2) : une
  minute n'est pas une endurance, et le ramasse-miettes peut ne pas avoir tout repris.

## 6. Conséquences pour S5 (étape 4)

- Charge : 200 estimations par seconde, à garder sous la moitié du débit maximal de S1 (file M/M/1,
  étape 0, § 5). Le taux d'occupation vaut 200 / 2 532 ≈ 0,08, loin de 0,5 : la charge est gardée.
- À vérifier avant S5 : la limite du tas de Node dans le conteneur. S5 envoie 360 000 estimations,
  2,4 fois plus que S1. Si la mémoire croissait au même rythme par estimation qu'ici, elle prendrait
  environ 0,6 Go de plus.

## 7. Limites

- Les valeurs valent pour cet environnement (étape 0, § 3) : k6 et l'application partagent la
  machine virtuelle de Docker, sur la machine de travail.
- Une seule mesure. Avec un p95 22 fois sous l'objectif, une autre mesure a peu de chances de
  renverser le verdict.
- S1 sera rejoué sur la copie corrigée à l'étape 6.

## 8. Durée

1 min de charge ; environ 1 min 30 s en tout, avec le démarrage de l'application et de k6.
