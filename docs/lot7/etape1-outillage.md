# Lot 7 — Étape 1 : outillage Docker et k6

Auteur : Jovanny (G03). Référence unique : cahier des charges v1.0, § 1.2, § 4.1, § 5, EF-AUT-02,
EF-TAR-01, EF-TAR-08, ENF-HOR-01, ENF-SEC-02.

Fichiers :
- `tests/perf/docker-compose.yml` — l'environnement du lot 7 : MongoDB, l'application, k6 ;
- `tests/perf/outils/donnees.js` — module commun aux scénarios k6 : données du CdC, connexion,
  trajets.

Conception : [étape 0](etape0-conception.md).

## 1. Environnement Docker

Projet Docker `bendskin-lot7`. Le `docker-compose.yml` fourni n'est pas modifié (étape 0, § 9).

| Service | Choix | Raison |
|---|---|---|
| `mongo` | `mongo:7.0`, désignée par son empreinte ; conteneur `bendskin-lot7-mongo`, volume `bendskin-lot7-donnees` ; non publié | l'image du compose fourni ; les courses restent en base d'une mesure à l'autre ; le port 27017 est déjà pris sur cette machine |
| `app` | `bendskin-lot7-app:g03`, construite par le Dockerfile du dépôt (`next build`, puis `node server.js`) ; conteneur `bendskin-lot7-app` ; publiée sur 127.0.0.1:3200 seulement | le serveur de production ; les points d'accès de test restent hors du réseau local |
| `k6` | `grafana/k6`, désignée par son empreinte ; profil `outil`, lancé à la demande ; `tests/perf/` monté sur `/scripts` | rien d'installé sur la machine ; k6 vise `http://app:3000` par le réseau du projet |

| Variable de l'application | Valeur | Raison |
|---|---|---|
| `MONGODB_URI` | vide par défaut (données en mémoire) ; `mongodb://mongo:27017` pour MongoDB | S1 et S5 en mémoire ; S2, S3, S4 et S6 sur MongoDB (étape 0, § 3) |
| `TEST_MODE` | `1` | en-tête `X-Test-Now` (CdC § 4.1) |
| `TZ` | `UTC` | ENF-HOR-01, comme au lot 6 |
| `JWT_SECRET` | secret de test, celui de `vitest.config.ts` et du lot 6 | le secret vient de l'environnement (§ 1.2, ENF-SEC-02) |
| `PASSERELLE_TIMEOUT_MS` | `5000` | valeur du compose fourni et de `.env.example`, le maximum du CdC (§ 1.2) |
| `NODE_OPTIONS` | celle de `NODE_OPTIONS_PERF`, vide par défaut | profilage (S6), instantanés de la mémoire (S5) |

`APP_CONTEXTE` et `APP_VERSION` construisent une autre copie du dépôt sous sa propre étiquette : la
copie corrigée de l'étape 6 aura son image, sans remplacer celle de G03.

Images, téléchargées ou construites le 08/12 :
- `mongo:7.0@sha256:41e8195b2791…` : MongoDB 7.0.48, mongosh 2.14.3 ;
- `grafana/k6@sha256:3d8e5c7f1d53…` : k6 v2.4.0, l'étiquette `latest` ce jour-là ;
- `bendskin-lot7-app:g03` : Node v22.23.5, sur `node:22-alpine@sha256:4e5e4d771c83…` ; identifiant
  `sha256:11f28c0d1b52…`, 244,5 Mo.

Le Dockerfile désigne `node:22-alpine` sans empreinte, et il n'est pas modifié : une nouvelle
construction pourrait prendre une autre version de Node 22. L'image `g03` est donc construite une
fois et gardée pour toutes les mesures ; la version de Node accompagne chaque résultat.

Commandes, depuis la racine du dépôt, avec `F=tests/perf/docker-compose.yml` :

| Commande | Effet |
|---|---|
| `docker compose -f $F build app` | construit l'image de l'application |
| `docker compose -f $F up -d app` | lance l'application, données en mémoire |
| `MONGODB_URI=mongodb://mongo:27017 docker compose -f $F up -d mongo app` | lance l'application sur MongoDB |
| `docker compose -f $F run --rm k6 run <scénario>.k6.js` | lance un scénario k6 |
| `docker compose -f $F down` | retire les conteneurs et le réseau ; le volume garde les données. Jamais `-v`, qui supprimerait le volume, donc les 10 000 courses |

Relevés pendant les mesures :
- mémoire résidente du serveur : `docker exec bendskin-lot7-app grep VmRSS /proc/1/status` ;
- lectures d'une collection : `docker exec bendskin-lot7-mongo mongosh --quiet --eval
  'db.adminCommand({top: 1}).totals["bendskin.courses"].queries.count'`.

Tout ce que crée le lot 7 dans Docker porte le nom `bendskin-lot7…` ; rien d'autre n'y est touché.

## 2. Outils communs (`tests/perf/outils/donnees.js`)

| Élément | Contenu | Raison |
|---|---|---|
| `BASE`, `T0`, `entetes(jeton)` | adresse de l'application vue de k6 ; `X-Test-Now` = T0, le 23/11/2026 à 10 h 00 à Douala ; jeton | horloge fixée, comme aux lots 4 et 6 (séance 9, diapo 205) |
| comptes | administrateur, Aïcha, Jean-Paul, Paul Ngô (chf-1), Brice Tchoumi (chf-4) | CdC § 5. La position de chf-4 est lue dans les données de démonstration : une entrée, pas un résultat attendu |
| `connecter(compte)` | connexion, renvoie le jeton ; un refus arrête le script | EF-AUT-02 ; sans jeton, un scénario ne mesurerait que des refus |
| `auNord(p, metres)` | point à `metres` au nord de `p`, sur son méridien | solution manufacturée : la haversine y vaut R·Δφ ; sert à la trace de S2 |
| `trajet(n)`, `NB_TRAJETS` | 1 500 000 trajets fixés d'avance dans le carré lat [4,00 ; 4,10], lon [9,65 ; 9,80] | mêmes requêtes à chaque exécution, sans `Math.random()` (diapo 204) ; trajets tous différents : le cache ne répond jamais |

Les trajets ont été vérifiés un par un (calcul sous Node, sans l'application) :
- 1 500 000 trajets distincts, tous dans le carré ;
- le plus long mesure 19 768 m, soit 24 710 m estimés : sous les 30 000 m d'EF-TAR-08, chaque
  requête doit répondre 200 ;
- le plus court mesure 11,1 m ;
- un seul, le n° 1 000 571, avait son arrivée à son départ. Une distance nulle relève d'EF-TAR-01,
  un cas fonctionnel, pas du lot 7 (un test, une cause). Son arrivée est donc décalée d'un pas de la
  grille (0,0001°). Aucun scénario prévu n'atteignait ce numéro : S5, le plus long, envoie 360 000
  trajets.

## 3. Contrôles

- **Image** : construite en 104 s, code de sortie 0 ; Node v22.23.5.
- **Démarrage** : l'application répond 2 s après `up -d`.
- **Depuis la machine** (127.0.0.1:3200) : P1a renvoie 2 888 m et 600 FCFA (statut 200), comme au
  lot 6.
- **Essai de fumée k6** par le réseau Docker, 2 utilisateurs × 5 itérations (script temporaire,
  supprimé ensuite) :
  - 44 contrôles réussis sur 44 : P1a ; 5 000 trajets distincts ; même numéro, même trajet ;
    1 500 000 trajets disponibles ; estimation 200 et réponse { distanceM, montant, detail } ;
    statistiques 200 ; `exec.test.abort` disponible, pour arrêter S2 au premier écart ;
  - les mesures étiquetées `{scenario:…}`, celles des seuils, ne comptent que les requêtes du
    scénario : 20 sur 22. Les 2 requêtes de la préparation (P1a, connexion de l'administrateur) en
    sont exclues. p95 du scénario : 9,37 ms ; p95 de toutes les requêtes : 13,55 ms, car le maximum,
    86,96 ms, est une requête de la préparation ;
  - k6 v2.4.0 propose `--summary-export`, `--summary-mode` et `--summary-trend-stats`, pour garder
    les résumés dans `resultats/`.
- **`NODE_OPTIONS`** : le Node v22.23.5 de l'image accepte `--cpu-prof`, `--cpu-prof-dir`,
  `--heapsnapshot-signal=SIGUSR2` et `--diagnostic-dir` (essai `node -e` dans un conteneur jetable).
- **Mémoire** : le processus 1 du conteneur est le serveur (`node server.js`, qui se renomme
  `next-server`). Au repos, après l'essai de fumée : `VmRSS` 106 768 kB, pic (`VmHWM`) 129 492 kB.
- **MongoDB** :
  - au premier appel, l'application a chargé les données de démonstration dans la base vide.
    Statistiques : 1 course, 600 FCFA, commissions 90 FCFA ; chf-1 : 1 course, 510 FCFA nets. En
    base : 1 course, 4 chauffeurs ;
  - d'après `src/api/donneesDemo.ts` (lu, non modifié), ce chargement n'a lieu que si le compte
    administrateur manque : les courses de S2 devraient rester après un redémarrage ;
  - la commande `top` répond. Depuis le démarrage de MongoDB, après la connexion de
    l'administrateur et un appel des statistiques : 1 lecture de `courses`, 1 de `chauffeurs`. Avec
    une seule course payée, ce relevé ne départage rien : S4 comparera 1 et 10 001 courses, avant
    et après un seul appel.
- **Arrêt** : `down` a retiré les conteneurs et le réseau ; le port 3200 est libre. Le volume ne
  contient que les données de démonstration : la première mesure de S4 (1 course payée) se fera
  avant S2.

## 4. Reste à vérifier

- Étape 2 : la correction de `trajet()` est postérieure à l'essai de fumée ; S1 la fera tourner
  sous k6. k6 doit aussi écrire ses résumés dans `tests/perf/resultats/` par le dossier monté.
- Étape 3 : les courses restent en base après un redémarrage.
- Étape 5 : `docker stop` (signal SIGTERM) arrête le serveur proprement et fait écrire le profil de
  `--cpu-prof`.

## 5. Durées

Construction de l'image : 104 s, une seule fois. Démarrage de l'application : ≈ 2 s. Essai de
fumée : 10 itérations en 0,2 s.
