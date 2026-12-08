# Lot 7 — Étape 0 : conception des tests de performance

Auteur : Jovanny (G03). Référence unique : cahier des charges v1.0, § 1.2 (cache des estimations),
EF-ADM-02, EF-ADM-03, ENF-PERF-01 à 03, § 4.1, § 5.

Demande de l'énoncé (lot 7, séance 12) : « Écrivez des scénarios k6 avec seuils pour les exigences
ENF-PERF-01 et 02 ; pour la seconde, lancez l'application avec MongoDB et créez d'abord 10 000
courses en base. Lancez un test d'endurance de 30 minutes en surveillant la mémoire (ENF-PERF-03).
Profilez enfin un point d'accès lent avec node --cpu-prof ou Chrome DevTools, et expliquez à partir
du flame graph d'où vient la lenteur. »

Le lot 4 (André, `docs/lot4/etape7-routes-restantes-api.md`) renvoie aussi au lot 7 deux points :
- « le cache des estimations (1 000 entrées, 5 min), qui relève de la performance » ;
- « « totaux exacts quel que soit l'ordre de grandeur » et EF-ADM-03 (lectures en base) : lot 7,
  avec 10 000 courses ».

Décidé le 08/12 :
- tout tourne dans Docker : MongoDB, k6 et l'application elle-même ;
- les 10 000 courses sont créées par l'API, comme le dit l'énoncé ;
- ENF-PERF-04 est traité au lot 8.

Fiche à valider avant tout script, comme l'étape 0 du lot 6.

## 1. Exigences visées

| Id | Exigence (CdC) | Indicateur mesuré (SLI) | Objectif (SLO) |
|---|---|---|---|
| ENF-PERF-01 | `POST /api/estimations` : « latence p95 < 300 ms et taux d'erreur < 1 % sous 20 utilisateurs virtuels pendant 1 minute » | p95 de la durée des requêtes ; part des requêtes en échec | p95 < 300 ms ; moins de 1 % |
| ENF-PERF-02 | `GET /api/admin/stats` : « p95 < 500 ms avec 10 000 courses payées en base » | p95 de la durée des requêtes | p95 < 500 ms |
| ENF-PERF-03 | « La mémoire du serveur reste stable (pas de croissance continue) lors d'un test d'endurance de 30 minutes à charge constante » | mémoire résidente du processus du serveur | critère chiffré au § 7 (A3) |
| EF-ADM-02 | « Les totaux sont exacts quel que soit leur ordre de grandeur » | nbCourses, chiffreAffaires, commissions, parChauffeur | égalité exacte |
| EF-ADM-03 | « Le calcul des statistiques effectue un nombre de lectures en base indépendant du nombre de courses » | lectures comptées par MongoDB pour un appel | même nombre à 1 et à 10 001 courses payées |

Le paramètre « Cache des estimations : 1 000 entrées au plus, durée de vie 5 minutes » (§ 1.2) se
vérifie avec l'ENF-PERF-03 : avec des trajets tous différents, un cache conforme ne garde jamais plus
de 1 000 entrées, donc la mémoire se stabilise.

## 2. Principes

- **Seuils k6 = objectifs du CdC** (séance 12, diapo 289) : chaque objectif devient un seuil, et k6
  se termine en erreur si un seuil n'est pas tenu, ce que le pipeline du lot 10 pourra exploiter.
  Le CdC fixe des objectifs, pas d'engagement contractuel : pas de SLA (séance 12).
- **Le serveur de production** : l'image que construit le Dockerfile du dépôt (`next build`, puis
  `node server.js`, sortie standalone). Jamais `next dev`, qui compile à la demande.
- **Requêtes fixées d'avance** : chaque trajet est calculé à partir du numéro de l'itération, sans
  `Math.random()`. Deux exécutions envoient donc les mêmes requêtes (l'aléa rend un test instable,
  séance 9, diapo 204).
- **Trajets tous différents** : le cache ne répond jamais. C'est le cas le plus lent, et celui qui
  remplit le cache.
- **Horloge fixée** : en-tête `X-Test-Now` = T0 (23/11/2026, 10 h 00 à Douala), comme aux lots 4 et
  6 (séance 9, diapo 205). Les montants ne dépendent pas de l'heure de la mesure.
- **Un test, une cause** : chaque scénario vise une exigence. La cause d'un seuil manqué se prouve
  par une mesure (lectures comptées, flame graph, instantanés de la mémoire), pas par la lecture du
  code.
- **Étiquette `ANO-<exigence>`** : posée seulement après un échec observé sur G03, dans le nom du
  fichier et du scénario.
- **Pas de faux positif** : un seuil manqué sur G03 doit être tenu par la copie corrigée (§ 8).

## 3. Environnement

Tout tourne dans Docker, décrit par `tests/perf/docker-compose.yml`, propre au lot 7. Ce fichier
reprend l'image de MongoDB et le Dockerfile du `docker-compose.yml` fourni, qui n'est pas modifié.

| Élément | Choix | Raison |
|---|---|---|
| Application | image construite par le Dockerfile du dépôt (Node 22, `next build`), lancée comme en production (`node server.js`) | le serveur tel qu'il serait livré ; pour le profilage et les instantanés de la mémoire, les options de Node passent par `NODE_OPTIONS` |
| MongoDB | image officielle `mongo:7.0`, celle de `docker-compose.yml` ; volume propre au lot 7 | « lancez l'application avec MongoDB » ; les 10 000 courses restent en base d'une mesure à l'autre |
| k6 | image officielle `grafana/k6` | téléchargements dans Docker, rien d'installé sur la machine |
| Réseau | les trois dans un réseau Docker propre au lot 7 ; seule l'application est publiée, sur 127.0.0.1:3200 | k6 vise l'application par ce réseau ; rien n'est exposé au réseau local |
| Données | en mémoire pour S1 et S5 ; MongoDB pour S2, S3, S4 et S6 | l'énoncé ne demande MongoDB que pour l'ENF-PERF-02 ; une estimation n'écrit rien en base |
| `TEST_MODE=1` | comme `docker-compose.yml` et le lot 6 | en-tête `X-Test-Now` (CdC § 4.1). `POST /api/test/reset` n'est jamais appelé : il viderait la base |
| `TZ=UTC` | comme au lot 6 | ENF-HOR-01 : l'heure de Douala quel que soit le fuseau du serveur |

Images téléchargées le 08/12 ; le fichier les désigne par leur empreinte, pour rejouer exactement la
même version :
- `mongo:7.0` : MongoDB 7.0.48, mongosh 2.14.3, arm64, `sha256:41e8195b2791…` ;
- `grafana/k6:latest` : k6 v2.4.0, arm64, `sha256:3d8e5c7f1d53…`.

Machine : Apple M2, 8 cœurs, 8 Go, macOS 27.0.1 ; moteur Docker 29.9.3 de Docker Desktop, dont la
machine virtuelle dispose de 8 processeurs et de 3,8 Go.

Limites, à rappeler avec chaque résultat :
- k6, l'application et MongoDB partagent la machine virtuelle de Docker, elle-même sur la machine de
  travail. Les valeurs valent pour cet environnement, pas pour un serveur de production ; aucun
  autre travail lourd pendant les mesures.
- Pendant S1, l'usage du processeur par k6 est surveillé (`docker stats`). Si k6 sature, ses durées
  sont gonflées et le résultat est signalé comme douteux.

À vérifier à l'étape 1 : la construction de l'image, l'accès de k6 à l'application par le réseau
Docker, nos scripts sous k6 v2, et les options de Node acceptées dans `NODE_OPTIONS`.

## 4. Modèle de test (séance 3, diapo 59)

- DE : la charge (utilisateurs virtuels ou débit, durée), les requêtes fixées d'avance, les données
  en base (démonstration seule, ou démonstration et 10 000 courses).
- g : le serveur de production sous charge, dans son conteneur, avec MongoDB pour S2 à S4 et S6.
- RA : les indicateurs de k6 (durées, échecs), la mémoire du processus du serveur, les lectures
  comptées par MongoDB.
- N : comparaison stricte au seuil du CdC (« < ») ; égalité exacte, Tol = 0 (diapo 49), pour les
  totaux et le nombre de lectures.

## 5. Scénarios

### S1 — ENF-PERF-01 : estimations sous 20 utilisateurs (`tests/perf/estimation.k6.js`)

| Élément | Choix |
|---|---|
| Charge | exactement 20 utilisateurs virtuels pendant 1 min (exécuteur `constant-vus`), sans pause, sans montée ni descente |
| Requêtes | `POST /api/estimations`, trajets tous différents dans le carré lat [4,00 ; 4,10], lon [9,65 ; 9,80] ; attente 0 s |
| Seuils | p(95) de `http_req_duration` < 300 ; `http_req_failed` < 0,01 ; sur les seules requêtes du scénario |
| Contrôle | statut 200 et réponse { distanceM, montant, detail } (EF-TAR-09), compté à part des seuils |
| Relevé | débit, p95 et p99. Cohérence par la loi de Little (séance 12) : avec 20 utilisateurs sans pause, débit ≈ 20 / durée moyenne |
| Données | en mémoire |

Le plus long trajet du carré mesure 20,0 km, soit 25,0 km estimés : toutes les requêtes restent sous
les 30 000 m et doivent répondre 200 (EF-TAR-08).

Échauffement : aucun. Le serveur est démarré, puis interrogé une fois avant la mesure. Sur plusieurs
milliers de requêtes, les premières, plus lentes, ne déplacent pas le p95.

S1 remplace l'exemple fourni, comme P1 a remplacé l'exemple de bout en bout au lot 6. L'exemple :
- compte dans ses seuils 30 s de montée et 15 s de descente, pendant lesquelles moins de 20
  utilisateurs sont actifs, alors que l'exigence fixe 20 utilisateurs pendant 1 min ;
- tire les trajets avec `Math.random()` : chaque exécution envoie d'autres requêtes ;
- ne contrôle que le statut.

### S2 — Préparation : 10 000 courses payées (`tests/perf/preparer-courses.k6.js`)

| Élément | Choix |
|---|---|
| Quoi | ce que dit l'énoncé : « créez d'abord 10 000 courses en base » ; toutes payées, puisque l'ENF-PERF-02 parle de « 10 000 courses payées » |
| Comment | par l'API seulement, avec le cycle de F5 : créer et attribuer (passager) ; arriver, démarrer, terminer (chauffeur) ; payer par MTN (passager) |
| Charge | un utilisateur virtuel, 10 000 itérations l'une après l'autre : chaque course demande un chauffeur disponible, et il ne le redevient qu'après le paiement (EF-ATT-04, EF-PAI-05) |
| Acteurs | Aïcha et Jean-Paul en alternance ; départ au point de Paul Ngô (chf-1) une fois sur deux, au point de Brice Tchoumi (chf-4) l'autre fois : chacun est le seul chauffeur éligible à 3 km de son point (EF-ATT-01, 02) |
| Trace | 2 points sur le méridien du départ, à 2 400,3 m l'un de l'autre (la longueur de P5c au lot 6) : 2 400 m, 525 FCFA de jour ; attente 0 s |
| Contrôle | chaque étape doit renvoyer le statut et l'état attendus ; au premier écart, le script s'arrête ; à la fin, 10 001 courses payées (avec crs-demo-1) |

Distances depuis le point de chf-1 : chf-4 à 3,7 km, chf-2 à 6,5 km, chf-3 à 7,6 km. Depuis le point
de chf-4 : chf-2 à 3,5 km, chf-1 à 3,7 km, chf-3 à 5,2 km.

### S3 — ENF-PERF-02 : statistiques avec 10 000 courses payées (`tests/perf/statistiques.k6.js`)

| Élément | Choix |
|---|---|
| Charge | un administrateur, 50 appels l'un après l'autre (exécuteur `per-vu-iterations`) |
| Requête | `GET /api/admin/stats`, avec le jeton de l'administrateur obtenu une seule fois |
| Seuil | p(95) de `http_req_duration` < 500, sur les seuls appels aux statistiques |
| Contrôles (EF-ADM-02) | nbCourses = 10 001 ; chiffreAffaires = 600 + 10 000 × 525 = 5 250 600 FCFA ; commissions, et revenusNets de chaque chauffeur = sommes exactes calculées sur la liste des courses PAYEE (`GET /api/admin/courses?statut=PAYEE`) ; chf-1 : 5 001 courses, chf-4 : 5 000 |
| Données | MongoDB, après S2 |

Les commissions sont comparées à la somme des commissions enregistrées, pas aux 790 090 FCFA du CdC
(90 + 10 000 × 79). Sinon le contrôle mêlerait le défaut d'EF-PAI-05, déjà démontré aux lots 4 et 6
(« un test, une cause »).

### S4 — EF-ADM-03 : lectures en base par appel (`tests/perf/lectures-statistiques.sh`)

- Les compteurs de MongoDB par collection (commande d'administration `top`) sont relevés avant et
  après un seul `GET /api/admin/stats`, sans autre trafic.
- Deux mesures : avec les seules données de démonstration (1 course payée), puis après S2 (10 001).
- Oracle : le même nombre de lectures dans les deux cas (EF-ADM-03), Tol = 0.
- La mesure se fait du côté de la base, sans toucher au code de l'application.

### S5 — ENF-PERF-03 : endurance de 30 min (`tests/perf/endurance.k6.js`)

| Élément | Choix |
|---|---|
| Charge | débit constant de 200 estimations par seconde pendant 30 min (exécuteur `constant-arrival-rate`, 20 utilisateurs virtuels réservés) |
| Requêtes | comme S1 : 360 000 trajets tous différents, 360 fois la limite de 1 000 entrées du cache (60 000 par durée de vie de 5 min) |
| Mémoire | mémoire résidente (VmRSS) du processus du serveur, lue dans son conteneur toutes les 10 s ; instantanés de la mémoire à 1 min et juste après la fin de la charge (`node --heapsnapshot-signal`, signal envoyé par `docker kill`), comparés dans Chrome DevTools |
| Critère | § 7, A3 |
| Données | en mémoire |

Un débit fixé, plutôt que 20 utilisateurs sans pause : il reste constant même si le serveur ralentit,
alors qu'avec des utilisateurs sans pause la charge baisserait avec le serveur.

200 par seconde : dans une file M/M/1 (séance 12), le temps de réponse croît comme 1 / (1 − ρ). À un
taux d'occupation ρ ≤ 0,5, il reste au plus le double du temps de service. 200 par seconde doit donc
rester sous la moitié du débit maximal mesuré par S1 ; sinon la charge est revue. Ce test mesure la
mémoire, pas la saturation.

### S6 — Profilage (étape 5)

- Cible : le point d'accès le plus lent mesuré, probablement `GET /api/admin/stats` avec 10 001
  courses payées.
- `node --cpu-prof`, passé par `NODE_OPTIONS`, sur le serveur de production avec MongoDB : 5 appels,
  puis arrêt du conteneur, qui fait écrire le profil. À vérifier : `docker stop` (signal SIGTERM)
  arrête bien le serveur proprement.
- Lecture du flame graph dans Chrome DevTools (onglet Performance) : quelles fonctions prennent le
  temps, et quelle part revient à l'attente de la base.
- Même profil sur la copie corrigée, pour comparer.

## 6. Défauts visés

Hypothèses tirées de la lecture du code le 08/12 ; seules les mesures les confirmeront.

| Exigence | Hypothèse | Ce qui tranchera | Origine |
|---|---|---|---|
| ENF-PERF-02, EF-ADM-03 | `statistiques()` (`src/services/services.ts`) relit en base le chauffeur de chaque course payée : environ 10 000 lectures par appel à 10 000 courses | S3, S4, flame graph (S6) | renvoyé par le lot 4 |
| ENF-PERF-03, § 1.2 | le cache des estimations (`src/infra/cache.ts`) ne retire aucune entrée au-delà de 1 000, et une entrée périmée n'est retirée que si la même demande revient : la fuite par cache non borné (séance 12, diapo 295) | S5, instantanés de la mémoire | renvoyé par le lot 4 |

La notation automatique ne lance que Vitest (énoncé, § 10) : ces défauts n'y compteront que si un
test Vitest les révèle. L'application prévoit bien des compteurs, le nombre de lectures
(« instrumentation pour les tests de performance ») et la taille du cache. Mais on ne les atteint
que par `src/infra`, hors de la liste de l'énoncé (« les fonctions exportées de src/domain, les
routes de l'API et tests/helpers »). Question ouverte.

## 7. Ambiguïtés et choix, à valider

- **A1.** ENF-PERF-02 ne fixe pas la charge. Choix : un administrateur, 50 appels successifs. Le
  back-office sert à l'administrateur, et l'exigence porte sur le volume de données, pas sur la
  concurrence.
- **A2.** ENF-PERF-03 ne chiffre pas la « charge constante ». Choix : 200 estimations par seconde
  (S5).
- **A3.** « Mémoire stable (pas de croissance continue) » n'est pas chiffré. Choix :
  - les 5 premières minutes servent d'échauffement ;
  - la médiane de la mémoire résidente entre 25 et 30 min ne doit pas dépasser de plus de 10 %
    celle entre 5 et 10 min ;
  - la marge de 10 % couvre les fluctuations du ramasse-miettes, et la copie corrigée doit la
    respecter (§ 8) ;
  - les instantanés de la mémoire désignent ce qui grossit.
- **A4.** L'énoncé dit « 10 000 courses », le CdC « 10 000 courses payées ». Choix : 10 000 courses
  payées, en plus de crs-demo-1, soit 10 001 en base.
- **A5.** « Lecture en base » (EF-ADM-03) n'est pas définie. Choix : une requête de lecture (find) ;
  la suite d'un même curseur (getMore) appartient à la même lecture.
- **A6.** « Totaux exacts quel que soit l'ordre de grandeur » : nos 10 001 courses totalisent environ
  5 × 10⁶ FCFA. Au-delà de 2⁵³ (environ 9 × 10¹⁵), un nombre JavaScript perd l'exactitude, mais cet
  ordre de grandeur est hors de portée par l'API. C'est une limite à écrire dans le rapport.
- **A7.** Taux d'erreur (ENF-PERF-01) : une requête en échec est une réponse de statut ≥ 400 ou une
  absence de réponse (`http_req_failed` de k6). Le contenu des réponses est contrôlé à part.

## 8. Contrôle des faux positifs (étape 6)

- On reprend la copie corrigée du lot 6 : une copie du dépôt hors du projet, sans `.git`, avec 4
  corrections. Son image se construit avec le même Dockerfile. On y ajoute deux corrections d'après
  le CdC :
  - les statistiques font un nombre de lectures constant ;
  - le cache est borné à 1 000 entrées.
- S1, S3, S4 et S5 y sont rejoués. Chaque seuil et le critère A3 doivent y être tenus ; sinon, c'est
  le test qui est revu.

## 9. Écarté, et pourquoi

- **ENF-PERF-04** : au lot 8 (décision du 08/12).
- **Tests de pic et de rupture** (types de tests de performance, séance 12) : aucune exigence ne les
  demande. Restent la charge (S1, S3) et l'endurance (S5).
- **Le `docker-compose.yml` fourni, tel quel** : il publie MongoDB sur le port 27017, déjà occupé
  sur cette machine, et l'application sur toutes les interfaces réseau. Il exposerait donc les points
  d'accès de test au réseau local (même choix qu'au lot 6). `tests/perf/docker-compose.yml` reprend
  ses images sans ces deux publications.

## 10. Arborescence et étapes

- `tests/perf/` contient :
  - un fichier par scénario (S1 à S5) ;
  - `docker-compose.yml` : l'environnement (§ 3) ;
  - `outils/` : données du CdC, trajets, relevé de la mémoire ;
  - `resultats/` : résumés k6, relevés de mémoire et de lectures.
- Les instantanés de la mémoire, trop lourds, restent hors du dépôt ; leurs captures vont dans
  `docs/lot7/`.
- Étapes :
  1. outillage : environnement Docker, image de l'application, accès de k6 ;
  2. S1 ;
  3. S2, S3 et S4 ;
  4. S5 ;
  5. S6 ;
  6. contrôle sur la copie corrigée.
- Une fiche par étape dans `docs/lot7/`, comme au lot 6.
