# Lot 8 — Étape 0 : conception des tests de sécurité et de conformité

Auteur : Jovanny (G03). Référence unique : cahier des charges v1.0, § 1.2 (jeton d'authentification),
§ 4, § 4.1, EF-AUT-01 à 03, EF-CHF-09, EF-TAR-08, EF-PAI-03, EF-NOT-01, EF-NOT-03, EF-ADM-01,
ENF-PERF-04, ENF-SEC-01 à 04, ENF-CONF-01.

Demande de l'énoncé (lot 8, séance 13) : « Faites une analyse STRIDE à partir du diagramme de flux de
données de l'application. Passez les outils d'analyse statique (ESLint avec typescript-eslint,
Semgrep), d'analyse des dépendances (npm audit, Trivy) et d'analyse dynamique (OWASP ZAP), et triez
ce qu'ils remontent : vrais problèmes d'un côté, faux positifs de l'autre. Automatisez des tests sur
le contrôle d'accès, l'injection de contenu et les jetons, et fuzzez les validations. Vérifiez aussi
que l'application respecte la loi n°2024/017 dans ses journaux et dans son traitement des données
personnelles. »

Ce que les autres lots renvoient au lot 8 :
- lot 4 (André, branche `andre/lots-3-4-9`, pas encore fusionnée) :
  - « jetons forgés, XSS, fuzzing » (`docs/lot4/etape4-cycle-api.md`) ;
  - le journal écrit, à chaque connexion, le téléphone complet et le mot de passe en clair, contraire
    à ENF-CONF-01 (même fiche, § 8) ;
  - le secret des jetons écrit en dur, `JWT_SECRET` ignoré (ENF-SEC-02), « sans test ici »
    (`docs/lot4/etape7-routes-restantes-api.md`) ;
- lot 6 : ANO-EF-NOT-03 n'est révélé que par le parcours e2e P4b, or la notation automatique ne lance
  que Vitest ;
- lot 7 : ENF-PERF-04, confié au lot 8 (décision du 08/12).

Déjà couvert par le lot 4, en Vitest. Le lot 8 s'y réfère sans le refaire :

| Exigence | Ce qui est testé | Fichier (branche d'André) |
|---|---|---|
| EF-AUT-02 à 04 | connexion, en-tête sans « Bearer », jeton expiré (**ANO-EF-AUT-04**) | `tests/api/auth-estimation.api.test.ts` |
| EF-AUT-03, EF-CYC-02, ENF-SEC-01 | autre passager, autre chauffeur, administrateur, sans jeton, jeton invalide, sur chaque transition et sur la lecture d'une course (**ANO-EF-CYC-02**) | `tests/api/cycle.api.test.ts` |
| EF-ADM-01, 02 | routes du back-office : passager et chauffeur 403, sans jeton 401 ; filtre et recherche | `tests/api/chauffeurs-admin.api.test.ts` |
| EF-CHF-01 à 09, EF-AUT-01 | règles de validation, dont **ANO-EF-CHF-01, 02 et 06** et **ANO-EF-AUT-01** | `tests/unit/validation.test.ts` |

Fiche validée le 09/12, avant tout script, comme l'étape 0 des lots 6 et 7. Décisions sur les choix
du § 8 :
- A1 : accepté. T3 affiche le composant des avis, et le risque est signalé dans le rapport ;
- A2 et A3 : on reprend la configuration d'André, pour que la fusion des branches et les demandes de
  fusion se fassent sans conflit.

## 1. Exigences visées

| Id | Exigence (CdC) | Vérification prévue |
|---|---|---|
| § 1.2, ENF-SEC-02 | « JWT HS256, secret fourni par la variable d'environnement JWT_SECRET (32 caractères au moins), validité 2 heures » ; « Le secret de signature des jetons n'est jamais écrit dans le code ; il provient de l'environnement » | T1 ; Semgrep, Trivy (secrets) |
| EF-AUT-03 | « Jeton absent, invalide ou expiré : 401 ; rôle ou propriétaire incorrect : 403 » | T2 : jetons forgés |
| ENF-SEC-03, EF-NOT-03 | « Aucune donnée saisie n'est réinterprétée comme du code (HTML, script) à l'affichage » ; commentaires affichés « comme du texte » | T3 ; Semgrep, ZAP |
| EF-ADM-01, EF-AUT-02 | `q` « traité comme du texte » ; « identifiants incorrects : 401 » | T4 : charges d'injection |
| ENF-CONF-01 | « les journaux ne contiennent ni numéro de téléphone complet (format masqué +2376XXXXXX89), ni mot de passe, ni position GPS » | T5 |
| ENF-PERF-04 | « Aucune validation d'entrée ne prend plus de 50 ms, quelle que soit la saisie (pas de déni de service par expression régulière) » | T6 : fuzzing des validations |
| EF-CHF-09, EF-AUT-01, EF-TAR-08, EF-PAI-03, EF-NOT-01, § 4 | une entrée invalide reçoit 400 ; le corps porte `erreur`, et `erreurs`, champ par champ, pour les inscriptions (A9) | T6 : fuzzing des routes |
| ENF-SEC-01 | « Contrôle d'accès vérifié côté serveur pour chaque ressource » | lot 4 ; T2 pour les jetons forgés ; STRIDE |
| ENF-SEC-04 | « Les dépendances ne présentent pas de vulnérabilité connue de gravité élevée ou critique » | npm audit, Trivy |
| § 4.1 | points d'accès de test : « Ils n'existent pas en production » | serveur lancé sans `TEST_MODE` (étape 6) |

## 2. Principes

- **Le CdC est le seul oracle.** Le code est lu pour viser, jamais pour décider du résultat attendu.
- **Étiquette `ANO-<exigence>`** : posée seulement après un échec observé sur G03.
- **Pas de faux positif** : chaque test `ANO-` doit passer sur la copie corrigée (§ 9).
- **Un test, une cause** : T1 ne dépend pas de l'expiration du jeton (ANO-EF-AUT-04), ni T5 du secret.
- **Dans le cadre de l'énoncé** (§ 6) : les tests n'utilisent que les exports de `src/domain`, les
  routes de l'API, appelées en processus par `tests/helpers/api.ts`, et `tests/helpers`. Seule
  exception, acceptée le 09/12 : T3 (A1).
- **Tests reproductibles** : le fuzzing tire ses entrées d'un générateur à graine fixe, affichée en cas
  d'échec (l'aléa rend un test instable, séance 9, diapo 204).
- **Outils dans Docker**, désignés par leur empreinte comme au lot 7 ; rien d'installé sur la machine.
- **Chaque alerte d'outil est triée** :
  - vrai problème, avec l'exigence du CdC qu'il enfreint ;
  - faux positif, avec la raison ;
  - observation hors CdC, sans verdict.
- **L'analyse dynamique ne vise que notre conteneur**, sur le réseau Docker du lot : aucune autre
  cible.

## 3. Environnement

| Outil | Moyen | Usage |
|---|---|---|
| ESLint et typescript-eslint | paquets npm installés dans un conteneur `node:22-alpine` seulement, hors de `package.json` ; configuration dans `tests/securite/outils/` (A2) | analyse statique du code TypeScript |
| Semgrep | image officielle `semgrep/semgrep` | analyse statique, avec les règles publiques pour TypeScript, React, les jetons JWT et les secrets ; jeux de règles et versions consignés ; sans envoi de métriques (`--metrics=off`) |
| npm audit | conteneur `node:22-alpine`, sur `package-lock.json` | analyse des dépendances |
| Trivy | image officielle `aquasec/trivy` | dépendances, secrets et configuration du dépôt (`trivy fs`) ; image de l'application, paquets Alpine compris (`trivy image`) |
| OWASP ZAP | image officielle `zaproxy/zap-stable` | analyse passive (`zap-baseline.py`), puis active (`zap-full-scan.py`) |
| Application | image `bendskin-lot7-app:g03`, celle du lot 7 | serveur de production, en mémoire ou sur MongoDB |
| Vitest | celui du dépôt, avec Node 22.13.0 (version indiquée dans `.nvmrc`) | T1 à T6 |

- Un `tests/securite/docker-compose.yml` propre au lot 8, projet `bendskin-lot8` : l'application,
  publiée sur 127.0.0.1 seulement, et les outils, lancés à la demande. Tout ce qu'il crée s'appelle
  `bendskin-lot8…`.
- À télécharger dans Docker : les images de Semgrep, de Trivy et de ZAP, `node:22-alpine` si elle
  manque, et la base de vulnérabilités de Trivy.

## 4. Analyse STRIDE (étape 1)

- Diagramme de flux de données, en Mermaid dans la fiche :
  - entités externes : visiteur, passager, chauffeur et administrateur (navigateur), passerelle
    Mobile Money ;
  - processus : pages Next.js, routes de l'API, points d'accès de test ;
  - stockages : la base (MongoDB ou mémoire), avec les utilisateurs, chauffeurs, courses et
    écritures ; le journal applicatif ; le cache des estimations ;
  - frontières de confiance : navigateur et serveur, serveur et MongoDB, serveur et passerelle.
- Les données personnelles y sont repérées (loi n°2024/017) : téléphone, mot de passe, positions GPS,
  nom, date de naissance, permis, plaque.
- STRIDE, élément par élément (séance 13). Chaque menace reçoit :
  - l'exigence du CdC qu'elle touche ;
  - sa catégorie de l'OWASP Top 10:2025 ;
  - le test qui la couvre (lot 4, lot 7 ou lot 8), ou « non couverte », avec la raison.

## 5. Tests automatisés (étapes 4 et 5, `tests/securite/`)

| Test | Exigence | Entrées | Oracle (CdC) | Attendu sur G03 (hypothèse) |
|---|---|---|---|---|
| T1 | § 1.2, ENF-SEC-02 | le jeton reçu à la connexion | il se vérifie en HS256 avec la valeur de `JWT_SECRET`, par `jose`, la bibliothèque de l'application | échec : `ANO-ENF-SEC-02` |
| T2 | EF-AUT-03 | jetons forgés : `alg: none` ; signé avec une autre clé ; charge modifiée (rôle `admin`) sans nouvelle signature ; signature retirée | 401 sur `GET /api/admin/stats` et sur `GET /api/courses/crs-demo-1` | réussite |
| T3 | ENF-SEC-03, EF-NOT-03 | charges XSS (séance 13, diapo 308), en commentaire d'une course menée jusqu'à PAYEE par l'API (`crs-demo-1` est déjà notée, et EF-NOT-01 n'admet qu'une notation par course) ; le commentaire est relu par `GET /api/chauffeurs/:id`, puis affiché par le composant des avis (`react-dom/server`) | le texte apparaît échappé ; aucun élément HTML n'est créé | échec : `ANO-EF-NOT-03` |
| T4 | EF-ADM-01, EF-AUT-02 | recherche `q` avec des métacaractères d'expressions régulières, du HTML, `$ne` ; connexion avec des objets (`{"$ne": null}`) | recherche : le texte littéral seulement ; connexion : aucun jeton (400 ou 401) | réussite |
| T5 | ENF-CONF-01 | inscription d'un passager et d'un chauffeur, connexion, course, paiement réussi puis refusé, avec des valeurs témoins uniques ; lecture de `GET /api/test/journal` | aucun téléphone complet (`+237` suivi de 9 chiffres), aucun mot de passe, aucune coordonnée témoin | échec : `ANO-ENF-CONF-01` |
| T6 | ENF-PERF-04 ; EF-CHF-09, EF-AUT-01, EF-TAR-08, EF-PAI-03, EF-NOT-01 | fuzzing : chaînes aléatoires et mutées, très longues (jusqu'à 100 000 caractères), Unicode, types inattendus, motifs connus pour provoquer des retours arrière | chaque validation de `src/domain` rend la main en moins de 50 ms ; routes : 400 là où le CdC le fixe, au format de A9. Une exception levée par une fonction, ou une erreur 500 là où le CdC ne fixe pas le statut, est une observation | réussite, à confirmer |

- Fuzzing (séance 13, diapos 309 et 310) : par génération (grammaires proches de celles du CdC) et par
  mutation (exemples valides du CdC légèrement altérés).
- Validations visées : `nomValide`, `telephoneValide`, `plaqueValide`, `permisValide`,
  `motDePasseValide`, `validerChauffeur`, `validerPassager`, `pointValide` ; et les routes
  `POST /api/chauffeurs`, `/api/auth/inscription`, `/api/auth/connexion`, `/api/estimations`, et les
  actions à corps (`terminer`, `payer`, `noter`).

## 6. Analyses par outils (étapes 3 et 6)

- **Étape 3, statique et dépendances.**
  - ESLint : règles recommandées de typescript-eslint, plus `no-eval`, `no-implied-eval` et
    `no-new-func`.
  - Semgrep : règles publiques (§ 3).
  - npm audit : toutes les dépendances, puis sans celles de développement (`--omit=dev`).
  - Trivy : le dépôt, puis l'image de l'application.
  - Les sorties brutes vont dans `tests/securite/resultats/`. Le tri se fait dans la fiche : alerte,
    outil, fichier, verdict, raison, exigence.
- **Étape 6, dynamique.**
  - ZAP, passif puis actif, sur le serveur de production lancé sans `TEST_MODE`, données en mémoire :
    d'abord sans jeton, puis avec un en-tête `Authorization` pour les routes protégées.
  - § 4.1 : sans `TEST_MODE`, les points d'accès de test doivent répondre 404, et l'en-tête
    `X-Test-Now` doit être ignoré.
  - Injection d'opérateurs MongoDB (T4) rejouée contre le serveur sur MongoDB, les tests Vitest
    utilisant le dépôt en mémoire.

## 7. Défauts visés

Hypothèses tirées de la lecture du code le 09/12 ; seules les mesures les confirmeront.

| Exigence | Hypothèse | Ce qui tranchera | Origine |
|---|---|---|---|
| § 1.2, ENF-SEC-02 | `src/infra/auth.ts` signe avec la chaîne `'bendskin'`, écrite en dur (8 caractères) ; `JWT_SECRET` n'est jamais lu | T1 ; Semgrep, Trivy | lot 4 (André) |
| ENF-CONF-01 | `connecter()` (`src/services/services.ts`, ligne 54) journalise le téléphone complet et le mot de passe | T5 | lot 4 (André) |
| ENF-SEC-03, EF-NOT-03 | `Commentaires.tsx` insère le commentaire par `dangerouslySetInnerHTML` | T3 ; Semgrep | lot 6 (P4b) |
| ENF-SEC-04 | inconnu | npm audit, Trivy | — |
| ENF-PERF-04 | aucune expression régulière à retour arrière catastrophique repérée dans `src/` | T6 | lot 7 |

## 8. Ambiguïtés et choix, à valider

- **A1. T3 affiche un composant de `src/app`**, hors de la liste de l'énoncé (§ 6 : exports de
  `src/domain`, routes de l'API, `tests/helpers`).
  - Pour : c'est le seul moyen pour Vitest de voir EF-NOT-03. L'API renvoie le commentaire en JSON,
    où rien n'est interprété. Le `vitest.config.ts` du dépôt accepte déjà des tests `.tsx` avec JSX. Le
    composant ne dépend que de ses données.
  - Risque : si la notation automatique refusait cet import, le test échouerait aussi sur la version
    corrigée. Ce serait un faux positif (−0,5 point).
  - Choix proposé : écrire T3, et le signaler dans le rapport. Sinon, EF-NOT-03 reste au seul
    parcours e2e du lot 6.
  - Décision du 09/12 : accepté.
- **A2. ESLint.** Le script `lint` existe dans `package.json`, mais ni ESLint ni typescript-eslint ne
  sont installés.
  - Choix proposé : les ajouter aux dépendances de développement, avec un `eslint.config.mjs`, en les
    installant par un conteneur. Le pipeline du lot 10 en aura besoin.
  - Conséquence : `package.json` et `package-lock.json` changent, et le groupe les partage. André a
    aussi modifié `package.json` sur sa branche (scripts `test:conforme` et `test:ano`).
  - Décision du 09/12 : reprendre la configuration d'André, pour que la fusion se fasse sans conflit.
    Sa branche n'a aucune configuration ESLint (lue le 09/12 ; dernier commit du 08/12). Pour le
    lot 8, `package.json` et `package-lock.json` ne changent donc pas : ESLint et typescript-eslint
    sont installés et lancés dans un conteneur, avec leur configuration dans `tests/securite/outils/`.
- **A3. Emplacement des tests : `tests/securite/`**, comme le prévoit le `vitest.config.ts` d'André
  (« contrôle d'accès, XSS, jetons, fuzzing (lot 8) »).
  - Sa branche n'est pas fusionnée. Sur `jovanny`, j'ajouterais sa liste `include` à l'identique,
    pour que la fusion se fasse sans conflit.
  - Décision du 09/12 : validé. Son `vitest.config.ts` est repris tel quel. Il inclut aussi
    `tests/integration` et `tests/contrat`, sans effet tant que ces dossiers n'existent pas sur
    `jovanny`.
  - Fusion d'essai du 09/12 (`git merge-tree`, sans rien modifier) : `jovanny` et sa branche
    fusionnent sans conflit. Les scripts que chacun a ajoutés à `package.json` ne se touchent pas.
  - Cette liste n'accepte que des fichiers `.test.ts` : T3 s'écrit donc sans JSX (`createElement`).
- **A4. Mesure des 50 ms (ENF-PERF-04).** Une mesure isolée peut dépasser 50 ms à cause du
  ramasse-miettes ou de la compilation à la volée. Choix : une exécution pour chauffer, puis une
  saisie n'est retenue comme trop lente que si 3 mesures successives dépassent 50 ms.
- **A5. « Caractères » n'est pas défini** (EF-CHF-01 : 2 à 50 ; EF-NOT-01 : 280 au plus) : unités
  UTF-16, points de code ou caractères perçus. Choix : aucun verdict sur les émojis et les
  caractères combinés ; ces cas restent des observations, pour ne pas risquer de faux positif.
- **A6. ENF-SEC-04 parle des « dépendances »** sans distinguer celles de développement. Choix :
  verdict sur celles livrées avec l'application (`dependencies` et l'image) ; celles de
  développement sont triées à part, pour le pipeline du lot 10.
- **A7. Données personnelles hors des journaux.** Le CdC n'en traite que par ENF-CONF-01 et le
  contrôle d'accès (EF-CYC-02, ENF-SEC-01, lot 4). Le reste (contenu du jeton, profil public, durée
  de conservation) est relevé dans le DFD comme observation, sans verdict.
- **A8. ZAP vise le serveur de production sans `TEST_MODE`**, la surface réellement exposée, données
  en mémoire. L'analyse active reste limitée à notre conteneur.
- **A9. Format des erreurs.** § 4 : « { "erreur": "message" }, complété par "erreurs": { champ:
  message } pour les erreurs de validation », sans dire lesquelles le sont. Seul EF-CHF-09, et
  EF-AUT-01 par renvoi, exige le détail champ par champ.
  - Choix : `erreur` vérifié partout ; `erreurs` seulement pour les inscriptions. Ailleurs, son
    absence est une observation, pour ne pas risquer de faux positif.
- **A10. Clé de signature (T1).** Le CdC fournit le secret par `JWT_SECRET`, « 32 caractères au
  moins », sans dire comment en tirer la clé. Choix : ses octets UTF-8, tels quels.

## 9. Contrôle des faux positifs (étape 7)

- On reprend la copie corrigée des lots 6 et 7, où EF-NOT-03 est déjà corrigé. On y ajoute deux
  corrections d'après le CdC, après accord :
  - le secret des jetons vient de `JWT_SECRET` (§ 1.2, ENF-SEC-02) ;
  - le journal ne contient ni téléphone complet ni mot de passe (ENF-CONF-01).
- T1 à T6 y sont rejoués. Chaque test `ANO-` doit y passer, et chaque test conforme passer sur les
  deux versions ; sinon, c'est le test qui est revu.
- Semgrep y est relancé : les alertes classées « vrais problèmes » doivent disparaître.

## 10. Écarté, et pourquoi

- **Contrôle d'accès route par route** : déjà fait au lot 4 (André). La STRIDE cite ses tests.
- **Limitation des tentatives de connexion, en-têtes de sécurité HTTP** : aucune exigence du CdC. Les
  alertes de ZAP à ce sujet seront des observations.
- **IAST** (séance 13) : l'énoncé ne le demande pas.
- **Comparer les validations à une implémentation de référence** : on retrouverait les défauts déjà
  démontrés au lot 3 (EF-CHF-01, 02 et 06). Le fuzzing vise la robustesse et la durée.

## 11. Arborescence et étapes

- `tests/securite/` contient :
  - `jetons.test.ts` (T1, T2), `injection.test.ts` (T3, T4), `journal.test.ts` (T5),
    `fuzzing.test.ts` (T6) ;
  - `outils/` : générateur à graine, charges d'injection ;
  - `docker-compose.yml` : l'environnement des outils (§ 3) ;
  - `resultats/` : les sorties des outils.
- Une fiche par étape dans `docs/lot8/`, comme aux lots 6 et 7.
- Étapes :
  1. DFD et STRIDE ;
  2. outillage : Docker, ESLint dans son conteneur, `vitest.config.ts` d'André ;
  3. analyses statiques et des dépendances, et leur tri ;
  4. tests Vitest T1 à T5 ;
  5. fuzzing (T6) ;
  6. analyse dynamique (ZAP, § 4.1) et son tri ;
  7. contrôle des faux positifs sur la copie corrigée, et bilan de conformité à la loi n°2024/017.
