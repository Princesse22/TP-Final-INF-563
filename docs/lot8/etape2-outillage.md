# Lot 8 — Étape 2 : outillage Docker, ESLint et Vitest

Auteur : Jovanny (G03). Référence unique : cahier des charges v1.0, § 1.2, § 4.1, ENF-HOR-01,
ENF-SEC-02, ENF-SEC-04.

Fichiers :
- `tests/securite/docker-compose.yml` — l'environnement du lot 8 : MongoDB, l'application, les
  outils ;
- `tests/securite/outils/package.json` et `package-lock.json` — ESLint et typescript-eslint, aux
  versions fixées ;
- `tests/securite/outils/eslint.config.mjs` — la configuration de l'analyse statique ;
- `vitest.config.ts` — repris de la branche d'André (A3).

Conception : [étape 0](etape0-conception.md) ; menaces : [étape 1](etape1-stride.md).

## 1. Environnement Docker

Projet Docker `bendskin-lot8`. Le `docker-compose.yml` fourni n'est pas modifié. Tout ce que crée le
lot 8 dans Docker porte le nom `bendskin-lot8…` ; rien d'autre n'y est touché.

| Service | Choix | Raison |
|---|---|---|
| `mongo` | `mongo:7.0`, la même empreinte qu'au lot 7 ; conteneur `bendskin-lot8-mongo`, volume `bendskin-lot8-donnees` ; non publié | étape 6 : T4 rejoué contre MongoDB (étape 0, § 6) ; une base à part, sans les courses du lot 7 |
| `app` | `bendskin-lot7-app:g03`, l'image du lot 7, sans nouvelle construction ; conteneur `bendskin-lot8-app` ; publiée sur 127.0.0.1:3300 seulement | même code et même Node (v22.23.5) qu'aux mesures du lot 7 ; un port à part, celui du lot 7 étant 3200 |
| `modules`, `vitest` | `node:22-alpine`, désignée par son empreinte ; dépôt monté en lecture seule ; dépendances installées par `npm ci` dans le volume `bendskin-lot8-modules`, monté sur `node_modules` | Vitest dans Docker (§ 2) ; le `node_modules` de la machine, compilé pour macOS, n'est ni lu ni modifié |
| `eslint-modules`, `eslint` | même image ; ESLint installé par `npm ci` dans le volume `bendskin-lot8-eslint`, d'après `tests/securite/outils/package-lock.json` | choix A2 : le `package.json` du dépôt ne change pas (§ 4) |
| `npm-audit` | même image ; `npm audit --package-lock-only` | sur `package-lock.json` seulement (étape 0, § 3) |
| `semgrep` | `semgrep/semgrep`, désignée par son empreinte ; `SEMGREP_SEND_METRICS=off`, `SEMGREP_ENABLE_VERSION_CHECK=0` | aucune métrique envoyée (étape 0, § 3), ni vérification de version |
| `trivy` | `aquasec/trivy`, désignée par son empreinte ; base de vulnérabilités dans le volume `bendskin-lot8-trivy` | la base, téléchargée une fois, sert à chaque analyse |
| `zap` | `zaproxy/zap-stable`, désignée par son empreinte | cible : `http://app:3000`, sur le réseau du projet, et aucune autre (étape 0, § 2) |

Les outils, au profil `outil`, ne démarrent qu'à la demande (`run --rm`). Leurs sorties vont dans
`tests/securite/resultats/` (étape 0, § 6).

| Variable de l'application | Valeur | Raison |
|---|---|---|
| `MONGODB_URI` | vide par défaut (données en mémoire) ; `mongodb://mongo:27017` pour MongoDB | ZAP en mémoire (A8) ; T4 contre MongoDB à l'étape 6 |
| `TEST_MODE` | vide par défaut : serveur de production ; `1` sur demande | ZAP et le contrôle du § 4.1 visent la production, sans points d'accès de test (A8) |
| `TZ` | `UTC` | ENF-HOR-01, comme aux lots 6 et 7 |
| `JWT_SECRET` | le secret de test de `vitest.config.ts` | le secret doit venir de l'environnement (§ 1.2, ENF-SEC-02) |
| `PASSERELLE_TIMEOUT_MS` | `5000` | comme au lot 7 : la valeur du compose fourni, le maximum du CdC (§ 1.2) |

`DEPOT` désigne la copie à analyser : le dépôt par défaut, la copie corrigée à l'étape 7.

## 2. Vitest dans Docker (écart à l'étape 0, § 3)

L'étape 0 prévoyait Vitest « avec le Node 22 de la machine ». Il n'y démarre pas :
- le Node de la machine est la v22.6.0. Vitest 3.2.7 charge Vite 7.3.8, qui exige Node
  `^20.19.0 || >=22.12.0` : erreur `ERR_REQUIRE_ESM` au chargement de `vitest.config.ts` ;
- l'option `--configLoader runner` échoue aussi (`__dirname is not defined` : la configuration se
  sert de `__dirname` pour l'alias `@`) ;
- le Node de la machine reste tel quel : aucune autre version n'y est installée.

Décision du 09/12 : Vitest tourne dans Docker, sous `node:22-alpine` (Node v22.23.5, npm 10.9.9),
l'image de base de l'application. Relevé : `vitest/3.2.7 linux-arm64 node-v22.23.5`. Les tests ne
dépendent pas de Docker : ils tournent sous tout Node qu'accepte Vite 7.

### Validation actuelle sur la branche principale

Le blocage décrit ci-dessus concernait Node 22.6.0. La branche principale fixe maintenant Node
22.13.0 dans `.nvmrc` et dans la CI. Avec cette version, `npm ci`, `npm run typecheck`,
`npm run test:couverture:conforme`, `npm run build` et `npm run test:e2e:conforme` ont tous réussi
le 12/12/2026. Pour utiliser localement la même version avec nvm : `nvm install && nvm use`.

## 3. `vitest.config.ts` repris d'André (A3)

- Copié de `origin/andre/lots-3-4-9` (commit `9511a93` du 08/12) par `git show`, sans retouche : le
  fichier est identique au sien.
- Seule différence avec celui de `jovanny` : la liste `include`, qui ajoute `tests/integration`,
  `tests/contrat` et `tests/securite`.
- Vitest, dans Docker, avant et après le changement :

| Configuration | Fichiers de test | Tests | Code de sortie |
|---|---|---|---|
| avant : celle de `jovanny` | 2 réussis sur 2 | 4 réussis sur 4 | 0 |
| après : celle d'André | 2 réussis sur 2 | 4 réussis sur 4 | 0 |

Les mêmes fichiers dans les deux cas : `tests/unit/tarif.test.ts` et
`tests/api/estimation.api.test.ts`, 2 tests chacun. C'est le résultat attendu : sur `jovanny`,
`tests/integration` et `tests/contrat` n'existent pas, et `tests/securite` n'a pas encore de test.

## 4. ESLint et typescript-eslint (A2)

| Paquet | Version | Remarque |
|---|---|---|
| `eslint` | 10.16.0 | exige Node `^20.19.0 \|\| ^22.13.0 \|\| >=24` : la v22.23.5 convient |
| `@eslint/js` | 10.0.1 | règles recommandées d'ESLint |
| `typescript-eslint` | 8.75.0 | accepte ESLint `^8.57.0 \|\| ^9.0.0 \|\| ^10.0.0` et TypeScript `>=4.8.4 <6.1.0` |
| `typescript` | 5.9.3 | la version du dépôt |

- Versions fixées dans `package.json`, sans `^`. `package-lock.json` est créé par `npm install` dans
  le conteneur le 09/12 (97 paquets). `eslint-modules` réinstalle ensuite à l'identique, par
  `npm ci` : vérifié, 97 paquets, ESLint v10.16.0.
- Configuration (`eslint.config.mjs`) :
  - fichiers `**/*.{ts,tsx}` ;
  - règles recommandées d'ESLint et de typescript-eslint, sans information de type ;
  - plus `no-eval`, `no-implied-eval` et `no-new-func`, en erreur (étape 0, § 6) ;
  - ignorés : `node_modules`, `.next`, `coverage`, `reports`.
- Contrôle par `--print-config`, le fichier de configuration étant hors du dépôt (`/outils`) :
  - `src/infra/auth.ts`, `src/app/chauffeurs/[id]/Commentaires.tsx` et `src/domain/tarif.ts`
    reçoivent la configuration : 72 règles actives, analyseur `typescript-eslint/parser@8.75.0`,
    `no-eval`, `no-implied-eval` et `no-new-func` au niveau 2 (erreur) ;
  - un fichier sous `node_modules/` ou `.next/` donne `undefined` : il est ignoré.
- Sur la machine, `tests/securite/outils/node_modules` n'est qu'un dossier vide, le point de montage
  du volume, ignoré par Git.

## 5. Semgrep, Trivy et ZAP

Images téléchargées le 09/12, désignées par leur empreinte dans le compose :

| Image | Empreinte | Version | Construite le | Taille |
|---|---|---|---|---|
| `semgrep/semgrep` | `sha256:0c8dfa7aa1ca…` | Semgrep 1.187.0 | 24/11/2026 | 1,18 Go |
| `aquasec/trivy` | `sha256:6c905f47039c…` | Trivy 0.77.0 | 01/12/2026 | 194 Mo |
| `zaproxy/zap-stable` | `sha256:d0fa70b1d435…` | ZAP 2.17.1 | 29/11/2026 | 2,21 Go |

- Chacune était l'étiquette `latest` ce jour-là, en version arm64.
- Versions relevées dans les conteneurs : `semgrep --version`, `trivy --version`, et
  `zap.sh -cmd -version` dans un conteneur coupé du réseau.
- Base de vulnérabilités de Trivy, dans le volume `bendskin-lot8-trivy` :
  - téléchargée par `trivy image --download-db-only`, depuis `mirror.gcr.io/aquasec/trivy-db:2`,
    le 09/12 à 14:39 UTC ;
  - schéma 2, construite le 09/12/2026 à 13:20 UTC ; prochaine mise à jour annoncée le 10/12 à
    13:20 UTC.
- Contrôle : `docker compose --profile outil config --images` liste six images, chacune présente
  sous la référence exacte du compose (`docker image inspect`). Aucun lancement ne téléchargera
  d'image.

## 6. Incidents

- **Image non prévue.** Le 09/12, pour relever l'espace libre de la machine virtuelle de Docker
  (24,4 Go), `docker run --rm alpine:3 df -h /` a téléchargé l'image `alpine:3`, qui n'était pas
  prévue.
  - Repéré dans `docker events` (« pull alpine:3 »), signalé, puis supprimé
    (`docker image rm alpine:3`) ; suppression vérifiée.
  - Depuis, une image n'est lancée que si elle est déjà présente, ou prévue dans cette fiche.
- **Téléchargement bloqué.** Le premier téléchargement des images, lancé à 08:47 (heure de la
  machine), s'est figé sur Semgrep vers 9 h, lors de la coupure réseau qui a aussi fait échouer le
  premier `npm ci`.
  - `docker pull` n'échoue pas dans ce cas : il attend. Le blocage n'a été repéré qu'à 15:27.
  - Arrêté, puis relancé image par image. `docker pull` tourne dans un pseudo-terminal (`script`),
    pour écrire sa progression dans un journal ; il est arrêté si ce journal ne bouge plus pendant
    10 minutes.
  - Trivy, sa base, Semgrep et ZAP sont ensuite arrivés en moins de 4 minutes chacun (§ 9).

## 7. Commandes

Depuis la racine du dépôt, avec `F=tests/securite/docker-compose.yml` :

| Commande | Effet |
|---|---|
| `docker compose -f $F run --rm modules` | installe les dépendances du projet dans leur volume (`npm ci`) ; à refaire si `package-lock.json` change |
| `docker compose -f $F run --rm vitest` | `vitest run` : tous les tests de la liste `include` |
| `docker compose -f $F run --rm vitest run tests/securite` | les seuls tests du lot 8 |
| `docker compose -f $F run --rm eslint-modules` | installe ESLint dans son volume (`npm ci`) |
| `docker compose -f $F run --rm eslint src` | analyse statique du code de l'application |
| `docker compose -f $F run --rm npm-audit` | analyse des dépendances ; `--omit=dev` pour celles livrées seulement |
| `docker compose -f $F run --rm semgrep scan --metrics=off --config <règles> …` | analyse statique (étape 3) |
| `docker compose -f $F run --rm trivy fs …` | dépendances, secrets et configuration du dépôt (étape 3) |
| `docker compose -f $F run --rm trivy image --download-db-only` | met à jour la base de Trivy dans son volume |
| `docker compose -f $F up -d app` | serveur de production, données en mémoire |
| `docker compose -f $F run --rm zap zap-baseline.py -t http://app:3000 …` | analyse dynamique (étape 6), l'application lancée |
| `docker compose -f $F down` | retire les conteneurs et le réseau. Jamais `-v` : les volumes gardent les dépendances et la base de Trivy |

## 8. Reste à vérifier

- Étape 3 :
  - premier passage complet d'ESLint sur `src` ;
  - Semgrep télécharge ses jeux de règles au moment de l'analyse : leurs noms et la date sont à
    consigner ;
  - le conteneur de Trivy n'a pas accès à Docker : pour analyser l'image de l'application, il faudra
    choisir entre une archive (`docker save`, puis `trivy image --input`) et le socket de Docker ;
  - Trivy met sa base à jour de lui-même passé la date annoncée (10/12, 13:20 UTC) :
    `--skip-db-update` gardera la même base pour G03 et pour la copie corrigée (étape 7) ;
  - `npm ci` signale `glob@10.5.0` comme obsolète, avec « widely publicized security
    vulnerabilities ». Il vient de `@vitest/coverage-v8`, par `test-exclude@7.0.2` : une dépendance
    de développement. npm audit et Trivy trancheront.
- Étape 6 : ZAP tourne sous l'utilisateur `zap` ; il doit pouvoir écrire ses rapports dans
  `tests/securite/resultats/`, par le dossier monté.
- Étape 7 : le volume `node_modules` doit se monter sur la copie corrigée, elle aussi montée en
  lecture seule.

## 9. Durées

- `npm ci` : 12 min (303 paquets), au second essai. Le premier a échoué au bout de 7 min
  (`EIDLETIMEOUT`, délai d'inactivité du registre npm), lors de la coupure réseau de 9 h ; le
  second a eu droit à 10 tentatives (`--fetch-retries=10`).
- ESLint : 4 min (97 paquets) par `npm install` ; 4 s par `npm ci`, la connexion revenue.
- Images, à la relance (§ 6) : Trivy 1 min, sa base 2 min 30 s, Semgrep 1 min 30 s, ZAP
  3 min 30 s. À 30 s près : la surveillance vérifie toutes les 30 s.
- Vitest : moins d'une seconde par passage (745 ms avant, 897 ms après).
