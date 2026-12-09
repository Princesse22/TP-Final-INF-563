# Lot 8 — Étape 1 : diagramme de flux de données et analyse STRIDE

Auteur : Jovanny (G03). Référence unique : cahier des charges v1.0 (CdC). Méthode : séance 13
(diagramme de flux de données, STRIDE, OWASP Top 10:2025). Conception : `etape0-conception.md`, § 4.

Demande de l'énoncé : « Faites une analyse STRIDE à partir du diagramme de flux de données de
l'application. »

- **Le CdC reste le seul oracle.** Une menace n'est un défaut que si elle enfreint une exigence du
  CdC, et seul un test le démontre. Les autres menaces sont des observations, sans verdict ; elles
  iront au rapport final, parmi les risques qui restent (lot 11).
- **Le code n'a servi qu'à situer les menaces.** Fichiers lus le 09/12 : `src/services/services.ts`,
  `src/api/http.ts`, `src/api/donneesDemo.ts`, `src/infra/` (`auth`, `journal`, `contexte`,
  `passerelle`, `depotMemoire`, `depotMongo`), `src/domain/` (`modeles`, `geo`, `validation`),
  `src/app/` (`layout.tsx`, `client.ts`, `connexion/page.tsx`, `chauffeurs/[id]/`),
  `next.config.mjs`, `Dockerfile`, `docker-compose.yml`.

## 1. Diagramme de flux de données

```mermaid
flowchart LR
  subgraph NAV["Navigateurs : zone non fiable"]
    E1["E1 Visiteur"]
    E2["E2 Passager"]
    E3["E3 Chauffeur"]
    E4["E4 Administrateur"]
    D5[("D5 localStorage : jeton, rôle")]
  end
  subgraph TST["Mode test : TEST_MODE=1 seulement"]
    E6["E6 Testeur"]
  end
  subgraph SRV["Serveur Next.js : conteneur de l'application"]
    P1("P1 Pages")
    P2("P2 Comptes et jetons")
    P3("P3 Estimation")
    P4("P4 Courses, paiement, notation")
    P5("P5 Back-office")
    P6("P6 Profil public")
    P7("P7 Points d'accès de test")
    D2[("D2 Journal")]
    D3[("D3 Cache des estimations")]
    D4[("D4 Secret des jetons")]
  end
  subgraph BDD["Base : conteneur MongoDB, ou mémoire du serveur"]
    D1[("D1 Utilisateurs, chauffeurs, courses, écritures")]
  end
  subgraph OPE["Opérateurs Mobile Money"]
    E5["E5 Passerelle, simulée dans cette version"]
  end

  E1 & E2 & E3 & E4 <-->|F1| P1
  E1 <-->|F2| P3
  E1 -->|F3| P2
  E2 & E3 & E4 <-->|F4| P2
  E2 & E3 & E4 <-->|F5| D5
  E2 <-->|F6| P4
  E3 <-->|F7| P4
  E4 <-->|F8| P5
  E1 <-->|F9| P6
  P1 & P2 & P4 & P5 & P6 <-->|F10| D1
  P3 <-->|F11| D3
  P2 & P4 -->|F12| D2
  P4 <-->|F13| E5
  D4 -->|F14| P2
  E6 <-->|F15| P7
  P7 <-->|F16| D1 & D2 & E5
  P4 & P5 -->|F17| P2

  style NAV stroke-dasharray: 5 5
  style TST stroke-dasharray: 5 5
  style SRV stroke-dasharray: 5 5
  style BDD stroke-dasharray: 5 5
  style OPE stroke-dasharray: 5 5
```

Légende : rectangle, entité externe ; rectangle arrondi, processus ; cylindre, stockage ; cadre en
pointillés, frontière de confiance. Les flux F1 à F17 sont détaillés au § 1.2.

### 1.1 Éléments

| Id | Élément | Contenu et remarques |
|---|---|---|
| E1 | Visiteur | non connecté : estimation, inscriptions, page publique d'un chauffeur (CdC § 1.1) |
| E2 | Passager | jeton de rôle `passager` |
| E3 | Chauffeur | jeton de rôle `chauffeur` |
| E4 | Administrateur | jeton de rôle `admin` |
| E5 | Passerelle Mobile Money | Orange Money, MTN MoMo. « Simulée dans cette version » (CdC § 1.1) : `PasserelleSimulee`, dans le processus du serveur |
| E6 | Testeur | tests automatisés ; n'existe qu'avec `TEST_MODE=1` (§ 4.1) |
| P1 | Pages | pages du menu (`/`, `/courses/nouvelle`, `/inscription-chauffeur`, `/admin`, `/connexion`) et page publique `/chauffeurs/:id`, rendue côté serveur, qui lit la base sans passer par l'API |
| P2 | Comptes et jetons | `POST /api/auth/inscription`, `POST /api/auth/connexion`, `POST /api/chauffeurs` ; émission et vérification des jetons (`src/infra/auth.ts`) |
| P3 | Estimation | `POST /api/estimations`, sans compte |
| P4 | Courses, paiement, notation | `POST /api/courses`, `GET /api/courses/:id` et les actions de F5, d'attribuer à noter |
| P5 | Back-office | `GET /api/admin/courses`, `GET /api/admin/stats` |
| P6 | Profil public | `GET /api/chauffeurs/:id`, sans compte |
| P7 | Points d'accès de test | `/api/test/reset`, `/api/test/passerelle`, `/api/test/journal`, en-tête `X-Test-Now` ; d'après le code, 404 et en-tête ignoré hors `TEST_MODE=1` |
| D1 | Base | MongoDB si `MONGODB_URI` est défini, sinon mémoire du serveur : utilisateurs, chauffeurs, courses, écritures. Au premier appel, les données de démonstration y sont chargées si la base est vide |
| D2 | Journal | 5 000 lignes en mémoire, et sortie standard (journaux du conteneur), sauf si `JOURNAL_SILENCIEUX=1` |
| D3 | Cache des estimations | mémoire ; § 1.2 : 1 000 entrées au plus, durée de vie 5 min |
| D4 | Secret des jetons | CdC : variable `JWT_SECRET` ; G03 : chaîne écrite dans `src/infra/auth.ts` |
| D5 | `localStorage` du navigateur | clés `jeton` et `role`, écrites par la page de connexion, relues par `client.ts` |

### 1.2 Flux

| Flux | Sens | Données |
|---|---|---|
| F1 | E1 à E4 ↔ P1 | pages HTML |
| F2 | E1 ↔ P3 | départ, arrivée, attente, heure → distance, montant, détail |
| F3 | E1 → P2 | passager : nom, téléphone, mot de passe ; chauffeur : en plus permis, plaque, date de naissance, année de la moto, position |
| F4 | E2 à E4 ↔ P2 | téléphone, mot de passe → jeton, rôle, identifiant |
| F5 | E2 à E4 ↔ D5 | jeton et rôle, gardés à la connexion, joints à chaque appel (en-tête `Authorization`) |
| F6 | E2 ↔ P4 | départ, arrivée ; opérateur ; note, commentaire → course |
| F7 | E3 ↔ P4 | trace GPS, attente → course |
| F8 | E4 ↔ P5 | statut, `q` → courses, statistiques |
| F9 | E1 ↔ P6 | identifiant d'un chauffeur → nom, plaque, note, nombre de courses, disponibilité, commentaires |
| F10 | P1, P2, P4, P5, P6 ↔ D1 | lectures et écritures ; données de démonstration si la base est vide |
| F11 | P3 ↔ D3 | clé : coordonnées, attente, jour ou nuit ; valeur : estimation |
| F12 | P2, P4 → D2 | connexion, inscription d'un chauffeur, paiement réussi ou refusé |
| F13 | P4 ↔ E5 | téléphone du passager, montant, opérateur → référence, refus ou délai dépassé |
| F14 | D4 → P2 | secret de signature et de vérification |
| F15 | E6 ↔ P7 | `X-Test-Now` ; remise à zéro ; mode et latence de la passerelle ; lecture des débits et du journal |
| F16 | P7 ↔ D1, D2, E5 | remise à zéro de la base ; lecture du journal ; réglage et lecture de la passerelle |
| F17 | P4, P5 → P2 | jeton reçu → session (identifiant, rôle, nom) |

### 1.3 Frontières de confiance

| Id | Frontière | Flux | Remarques |
|---|---|---|---|
| TB1 | navigateur → serveur | F1 à F4, F6 à F9 | toute saisie est non fiable ; HTTP sans TLS dans les configurations fournies (M45) |
| TB2 | serveur → MongoDB | F10 | réseau Docker. Dans le `docker-compose.yml` fourni, MongoDB est sans authentification et publié sur toutes les interfaces (M35). Sans objet en mémoire |
| TB3 | serveur → passerelle | F13 | simulée dans le processus du serveur : c'est la frontière de la future vraie passerelle |
| TB4 | mode test → serveur | F15, F16 | n'existe qu'avec `TEST_MODE=1` (§ 4.1) |

## 2. Données personnelles (loi n°2024/017)

Le CdC traduit la loi par une seule exigence, ENF-CONF-01, qui porte sur les journaux. EF-CYC-02 et
ENF-SEC-01 protègent en plus l'accès aux courses. Le reste du tableau est relevé sans verdict (choix
A7 de l'étape 0). Le bilan de conformité viendra à l'étape 7, après T5.

| Donnée | Flux | Stockages | Constat (code lu) | Exigence |
|---|---|---|---|---|
| Téléphone | F3, F4, F13 ; F15 en mode test | D1 ; D2 ; débits de la passerelle simulée | masqué dans le journal à l'inscription d'un chauffeur ; complet à la connexion (M38) | ENF-CONF-01 |
| Mot de passe | F3, F4 | D1 (empreinte, M36) ; D2 | en clair dans le journal à la connexion (M38) ; en clair sur le réseau sans TLS (M45) | ENF-CONF-01 |
| Positions GPS | F2, F3, F6, F7 | D1 (départ, arrivée, position du chauffeur) ; D3 (clés du cache, M41) | absentes du journal ; trace non gardée ; lisibles par tout utilisateur connecté (M20) | ENF-CONF-01 ; EF-CYC-02, ENF-SEC-01 |
| Nom | F3, F4, F6, F8, F9 | D1 ; charge du jeton, lisible sans le secret | public pour un chauffeur (M30) ; présent dans chaque course | — |
| Date de naissance, permis | F3 | D1 | jamais renvoyés, d'après les services lus | — |
| Plaque | F3, F9 | D1 | publique (M30) | — |
| Notes et commentaires | F6, F9 | D1 | publics ; un commentaire libre peut contenir des données d'un tiers | EF-NOT-03 (affichage) |
| Historique des courses | F6 à F8 | D1 | sans durée de conservation (M37) | — |

## 3. Analyse STRIDE, élément par élément

- **Méthode** : STRIDE par élément (séance 13).
  - une entité externe peut être usurpée (S) ou nier ses actes (R) ;
  - un processus est exposé aux six catégories ;
  - un stockage, à l'altération (T), à la divulgation (I) et au déni de service (D), plus la
    répudiation (R) s'il s'agit d'un journal ;
  - un flux, à T, I et D.
- **États** :
  - *démontré* : un test `ANO-` d'un autre lot échoue déjà sur G03 ;
  - *conforme* : un test conforme d'un autre lot passe déjà sur G03 ;
  - *présumé* : défaut attendu à la lecture du code, à confirmer par le test indiqué ;
  - *à vérifier* : test prévu, résultat conforme attendu ;
  - *protégé (code)* : protection lue dans le code, sans test dédié ;
  - *observation* : aucune exigence du CdC, donc aucun verdict.
- **OWASP Top 10:2025** : A01 contrôle d'accès défaillant ; A02 mauvaise configuration de sécurité ;
  A03 chaîne d'approvisionnement logicielle ; A04 défaillances cryptographiques ; A05 injection ;
  A06 conception non sécurisée ; A07 défaillances d'authentification ; A08 intégrité des logiciels
  et des données ; A09 journalisation et alertes ; A10 conditions exceptionnelles mal gérées. Le
  classement est indicatif : seules les catégories principales sont citées.

### 3.1 Entités externes (S, R)

| Id | Élément | STRIDE | Menace | Exigence (CdC) | OWASP | Couverture | État |
|---|---|---|---|---|---|---|---|
| M01 | E2 à E4 | S | Le secret des jetons est écrit dans le code (`'bendskin'`, 8 caractères) : quiconque lit le dépôt ou l'image peut signer le jeton de n'importe quel compte, administrateur compris. | § 1.2, ENF-SEC-02 | A04, A07 | T1 ; Semgrep, Trivy | présumé |
| M02 | E2 à E4 | S | Un jeton volé sert sans limite de temps : il ne porte pas d'expiration. | EF-AUT-04 | A07 | lot 4 : ANO-EF-AUT-04 | démontré |
| M03 | E2 à E4 | S | Jeton fabriqué sans le secret : `alg: none`, autre clé, charge modifiée, signature retirée. | EF-AUT-03 | A07, A08 | T2 | à vérifier ; le code n'accepte que HS256 |
| M04 | E2 à E4 | S | Mot de passe deviné par essais répétés : aucune limite de tentatives. | — | A07 | — | observation |
| M05 | E4 | S | Sur une base vide, le premier appel charge les données de démonstration (`traiter()`, et la page `/chauffeurs/:id`), même sans `TEST_MODE`. Le compte administrateur existe alors, avec le mot de passe publié au § 5 du CdC. | — (le CdC ne dit pas si ces comptes existent en production) | A07, A02 | proposition 6.1 | observation |
| M06 | E1 | S | Inscription avec le numéro d'un tiers : rien ne vérifie que l'inscrit possède le numéro. Son titulaire ne peut plus s'inscrire (409), et les paiements visent ce numéro. | — | A07 | — | observation |
| M07 | E5 | S | Réponse de paiement forgée par une fausse passerelle. Sans objet dans cette version, où la passerelle est simulée dans le processus du serveur. | — | A08 | — | observation |
| M08 | E2, E3 | R | Frais d'annulation (R3, R4) ou avertissement (R5) contestés : la course garde qui a annulé et les frais, mais pas l'heure de l'annulation, et le journal n'en dit rien. Le délai de 120 s ne se prouve pas après coup. | — (F6 n'exige que `fraisAnnulation`) | A09 | — | observation |
| M09 | E3 | R | Montant contesté : la trace GPS reçue par `terminer` n'est pas gardée, seule sa longueur. | — | A09 | — | observation |

### 3.2 Processus (S, T, R, I, D, E)

| Id | Élément | STRIDE | Menace | Exigence (CdC) | OWASP | Couverture | État |
|---|---|---|---|---|---|---|---|
| M10 | P1 | T, E | XSS stockée : la page `/chauffeurs/:id` insère chaque commentaire par `dangerouslySetInnerHTML`. Le script s'exécute chez tout visiteur de la page, administrateur compris (§ 5.4). | EF-NOT-03, ENF-SEC-03 | A05 | lot 6 : ANO-EF-NOT-03 (e2e) ; T3 ; Semgrep ; ZAP | démontré (e2e) |
| M11 | P1 | T, I | Aucun en-tête de sécurité (politique de sécurité du contenu, interdiction d'affichage dans un cadre…) : `next.config.mjs` n'en définit pas. Une politique de contenu limiterait M10. | — | A02 | ZAP | observation |
| M12 | P1 | T | Les autres saisies affichées (nom, plaque) passent par React, qui les échappe. | ENF-SEC-03 | A05 | Semgrep : tout autre `dangerouslySetInnerHTML` | protégé (code) |
| M13 | P2, P5 | E | Le rôle et l'identité sont lus dans le jeton, sans relecture en base : avec M01, un jeton forgé de rôle `admin` ouvre le back-office. | ENF-SEC-02, EF-AUT-03 | A01, A07 | T1, T2 | présumé (par M01) |
| M14 | P2 | T | Opérateurs MongoDB à la connexion (`{"$ne": null}` à la place du téléphone). Le code refuse ce qui n'est pas une chaîne (400). | EF-AUT-02 | A05 | T4 ; étape 6 sur MongoDB | à vérifier |
| M15 | P2 | I | Énumération des comptes : une inscription avec un numéro déjà pris répond 409, comme l'exige le CdC. À la connexion, un numéro inconnu répond plus vite qu'un mauvais mot de passe (pas de calcul scrypt). | EF-CHF-10, EF-AUT-01 (choix du CdC) | A07 | — | observation |
| M16 | P2 | D | Connexions en rafale : chaque essai coûte un calcul scrypt, sans limite ni ralentissement. | — | A07 | — | observation |
| M17 | P2 | T | Deux inscriptions simultanées avec le même numéro : le code vérifie, puis insère. En mémoire, rien n'empêche deux comptes ; sur MongoDB, l'index unique fait échouer la seconde par une erreur 500 au lieu de 409. Hypothèse de lecture. | EF-CHF-10 | A06, A10 | proposition 6.3 | observation |
| M18 | P3 | D | Cache non borné : des trajets tous différents font grossir la mémoire sans fin, sur une route publique. | § 1.2, ENF-PERF-03 | A06 | lot 7 : ANO-ENF-PERF-03 | démontré |
| M19 | P2 à P5 | D | Validation trop lente sur une saisie choisie (expression régulière, chaîne énorme). | ENF-PERF-04 | A06 | T6 | à vérifier ; aucune expression à risque repérée |
| M20 | P4 | I | `GET /api/courses/:id` ne contrôle pas l'accès : tout utilisateur connecté lit la course d'autrui (positions de départ et d'arrivée, noms, montant). | EF-CYC-02, ENF-SEC-01 | A01 | lot 4 : ANO-EF-CYC-02 | démontré |
| M21 | P4 | E | Action sur la course d'autrui ou hors de son rôle : transitions, paiement, notation, annulation. | EF-AUT-03, F5, ENF-SEC-01 | A01 | lot 4 | conforme |
| M22 | P4 | T | Double débit : `payer` passe la course à PAIEMENT_EN_COURS par une écriture simple, sans la transition conditionnelle des autres actions. Deux demandes simultanées débitent toutes deux. | EF-PAI-03, EF-PAI-07 | A06 | lot 9 : ANO-EF-PAI-03, rapport ANO-A12 (§ 5.3) | démontré |
| M23 | P4 | T | Montant gonflé par le chauffeur : la distance facturée est celle de la trace qu'il envoie, sans contrôle de vraisemblance (vitesse, départ, arrivée). | — (EF-PAI-01 fait confiance à la trace) | A06 | — | observation |
| M24 | P2, P4 | T | Champs en plus : `depart`, `arrivee` (création d'une course) et `position` (inscription d'un chauffeur) sont enregistrés tels quels dès que `lat` et `lon` sont valides. Tout autre champ, de toute taille, entre en base. | — | A08 | — | observation |
| M25 | P4 | D | Chauffeurs accaparés : un passager peut créer et faire attribuer des courses en série. Chaque attribution rend un chauffeur indisponible (EF-ATT-04), sans limite par passager, et l'annulation reste gratuite avant 120 s (R2). | — | A06 | — | observation |
| M26 | P5 | E | Routes d'administration appelées sans le rôle administrateur. | EF-ADM-01, EF-ADM-02, EF-AUT-03 | A01 | lot 4 | conforme |
| M27 | P5 | T | Recherche `q` avec des métacaractères d'expressions régulières, du HTML ou des opérateurs `$`. Le code compare du texte (`includes`), sans requête MongoDB construite à partir de `q`. | EF-ADM-01 | A05 | T4 | à vérifier |
| M28 | P5 | D | Statistiques : une lecture de chauffeur par course payée. | ENF-PERF-02, EF-ADM-03 | A06 | lot 7 : ANO-ENF-PERF-02, ANO-EF-ADM-03 | démontré |
| M29 | P1, P6 | D | Chaque consultation du profil public relit toutes les courses, sans compte : le coût croît avec la base. | — | A06 | — | observation |
| M30 | P1, P6 | I | Le profil public montre le nom, la plaque, la note, le nombre de courses, la disponibilité en temps réel et la date des courses commentées. Ni téléphone, ni permis, ni date de naissance, ni position. | — (contenu non fixé par le CdC) | — | — | observation |
| M31 | P7 | S, T, I, D, E | Points d'accès de test ouverts en production : remise à zéro de la base, réglage de la passerelle, lecture du journal et des débits (téléphones complets), horloge `X-Test-Now` (fausser l'heure de démarrage, donc le tarif de nuit, ou celle d'une annulation, donc les frais). Le code les ferme hors `TEST_MODE=1` (404) et ignore alors `X-Test-Now`. | § 4.1 | A02 | étape 6 | à vérifier |
| M32 | P7 | E | Le `docker-compose.yml` fourni règle `TEST_MODE: "1"` et publie l'application sur toutes les interfaces : s'il servait tel quel en production, M31 serait ouvert. | § 4.1 | A02 | — | observation |
| M33 | P1 à P7 | E | Le `Dockerfile` ne change pas d'utilisateur : le serveur tourne en root dans son conteneur. | — | A02 | Trivy (configuration) | observation |
| M34 | P1 à P7 | T, I, D, E | Vulnérabilité connue dans une dépendance (Next.js, React, jose, pilote MongoDB) ou dans l'image `node:22-alpine`. | ENF-SEC-04 | A03 | npm audit, Trivy | à vérifier |

### 3.3 Stockages (T, I, D ; R pour le journal)

| Id | Élément | STRIDE | Menace | Exigence (CdC) | OWASP | Couverture | État |
|---|---|---|---|---|---|---|---|
| M35 | D1 | T, I, D | Dans le `docker-compose.yml` fourni, MongoDB est publié sur le port 27017 de toutes les interfaces, sans authentification : lecture, modification et effacement directs. | — | A02 | — | observation |
| M36 | D1 | I | Mots de passe gardés sous forme d'empreinte scrypt, avec un sel aléatoire de 16 octets, et comparés à temps constant. | — | A04 | — | protégé (code) |
| M37 | D1 | I | L'historique des trajets de chaque passager (départ, arrivée, horaires) est gardé sans limite de durée. | — | — | — | observation |
| M38 | D2 | I | À chaque connexion, le journal écrit le téléphone complet et le mot de passe en clair. La ligne part aussi sur la sortie standard, donc dans les journaux du conteneur. | ENF-CONF-01 | A09 | T5 | présumé |
| M39 | D2 | T | Fausses lignes injectées par des retours à la ligne : les données sont écrites en JSON, qui les échappe. | — | A09 | — | protégé (code) |
| M40 | D2 | R | Journal trop pauvre pour un audit : ni échecs de connexion, ni refus (401, 403), ni annulations, ni actions de l'administrateur ; 5 000 lignes en mémoire, perdues au redémarrage. | — | A09 | — | observation |
| M41 | D3 | I | Les coordonnées des estimations restent en mémoire dans les clés du cache au-delà des 5 min prévues : même cause que M18. | § 1.2 | A06 | lot 7 : ANO-ENF-PERF-03 | démontré |
| M42 | D4 | I | Le secret est dans le code source, donc dans le dépôt, ses copies et l'image Docker : c'est la cause de M01. | ENF-SEC-02 | A04 | T1 ; Semgrep, Trivy | présumé |
| M43 | D4 | I | Un secret d'exemple est écrit dans `docker-compose.yml` et `.env.example` ; G03 ne le lit pas. | — | A02 | Trivy (secrets) | observation |
| M44 | D5 | I | Le jeton est gardé dans `localStorage`, lisible par tout script de la page : une XSS (M10) le vole. | — | A07 | — | observation |

### 3.4 Flux (T, I, D)

| Id | Élément | STRIDE | Menace | Exigence (CdC) | OWASP | Couverture | État |
|---|---|---|---|---|---|---|---|
| M45 | F1 à F9, F13 | T, I | Les configurations fournies servent en HTTP, sans TLS : mots de passe, jetons et positions circulent en clair, et un tiers sur le réseau peut se faire passer pour le serveur. | — (déploiement hors CdC) | A04 | — | observation |
| M46 | F4 à F8 | T | Requête intersite forgée (CSRF) : le jeton part dans l'en-tête `Authorization` (`client.ts`), jamais dans un cookie ; un autre site ne peut pas le joindre à sa requête. | — | A01 | — | protégé (code) |
| M47 | F2 à F9 | D | Corps de requête volumineux : ni le code ni le CdC ne fixent de taille maximale, hors commentaire (280) et `q` (50). La limite de Next.js, s'il en a une, reste à mesurer. | — | A06 | T6 (jusqu'à 100 000 caractères) | observation |
| M48 | F13 | I | Le téléphone complet du passager part vers la passerelle : c'est nécessaire au débit. | — | — | — | observation |

## 4. Matrice éléments × STRIDE

Case vide : catégorie non applicable à ce type d'élément. ∅ : catégorie applicable, aucune menace
plausible retenue. M33 et M34 touchent tous les processus ; elles ne sont pas répétées.

| Élément | S | T | R | I | D | E |
|---|---|---|---|---|---|---|
| E1 Visiteur | M06 | | ∅ | | | |
| E2 Passager | M01 à M04 | | M08 | | | |
| E3 Chauffeur | M01 à M04 | | M08, M09 | | | |
| E4 Administrateur | M01 à M05 | | M40 | | | |
| E5 Passerelle | M07 | | ∅ | | | |
| E6 Testeur | M31 | | ∅ | | | |
| P1 Pages | M45 | M10, M11, M12 | ∅ | M30 | M29 | M10 |
| P2 Comptes et jetons | M01, M03 | M14, M17, M24 | M40 | M15, M38 | M16, M19, M47 | M13 |
| P3 Estimation | ∅ | ∅ | ∅ | M41 | M18, M19, M47 | ∅ |
| P4 Courses | M01, M03 | M22, M23, M24 | M08, M09 | M20 | M25, M47 | M21 |
| P5 Back-office | M01 | M27 | M40 | ∅ | M28 | M13, M26 |
| P6 Profil public | ∅ | ∅ | ∅ | M30 | M29 | ∅ |
| P7 Test | M31 | M31 | ∅ | M31 | M31 | M31, M32 |
| D1 Base | | M35 | | M20, M35, M36, M37 | M35 | |
| D2 Journal | | M39 | M40 | M38 | ∅ | |
| D3 Cache | | ∅ | | M41 | M18 | |
| D4 Secret | | ∅ | | M42, M43 | ∅ | |
| D5 localStorage | | M10 | | M44 | ∅ | |
| Flux F1 à F17 | | M45, M46 | | M45, M48 | M47 | |

## 5. Synthèse

L'analyse confirme les cibles de l'étape 0 (T1 à T6, ZAP, § 4.1). Elle n'y ajoute qu'une mesure,
proposée au § 6.

### 5.1 À démontrer au lot 8

| Menaces | Exigence | Moyen | Attendu sur G03 |
|---|---|---|---|
| M01, M13, M42 | § 1.2, ENF-SEC-02 | T1 ; Semgrep, Trivy | échec : `ANO-ENF-SEC-02` |
| M03 | EF-AUT-03 | T2 | réussite |
| M10 | EF-NOT-03, ENF-SEC-03 | T3 | échec : `ANO-EF-NOT-03`, déjà démontré en e2e |
| M14, M27 | EF-AUT-02, EF-ADM-01 | T4 ; étape 6 sur MongoDB | réussite |
| M38 | ENF-CONF-01 | T5 | échec : `ANO-ENF-CONF-01` |
| M19 | ENF-PERF-04 | T6 | réussite, à confirmer |
| M34 | ENF-SEC-04 | npm audit, Trivy | inconnu |
| M31 | § 4.1 | étape 6, serveur sans `TEST_MODE` | réussite |

### 5.2 Déjà démontré par d'autres lots

- Lot 4 (André) : M02 (`ANO-EF-AUT-04`), M20 (`ANO-EF-CYC-02`). Tests conformes : M21, M26.
- Lot 6 : M10 (`ANO-EF-NOT-03`, parcours e2e P4b).
- Lot 7 : M18 et M41 (`ANO-ENF-PERF-03`), M28 (`ANO-ENF-PERF-02`, `ANO-EF-ADM-03`).
- Lot 9 (André) : M22 (`ANO-EF-PAI-03`), voir § 5.3.

### 5.3 Défaut hors du lot 8

M22, le double débit (EF-PAI-03, EF-PAI-07). Il relève du lot 5 (« envoyez plusieurs demandes de
paiement en même temps pour la même course ») et du lot 9 (« une course n'est jamais débitée deux
fois »).

Présumé ici à la lecture du code, il a été démontré le même jour par le lot 9 (André, branche
`andre/lots-3-4-9`, pas encore fusionnée). Le constat date d'une fusion d'essai du 09/12 :
- TLC trouve une trace à deux débits dans la variante non atomique du modèle
  (`formel/BendSkin_NonAtomique.cfg`) ;
- rejouée sur l'API, la trace donne deux 200 et deux débits, au lieu d'un 200, d'un 409 et d'un
  seul débit : tests `ANO-EF-PAI-03 deux paiements simultanés…` de
  `tests/api/tla-traces.api.test.ts` ;
- rapport ANO-A12 (`docs/anomalies/ANO-A12.md`), qui renvoie au lot 5 pour un rapport unique.

Le lot 8 n'y ajoute rien.

### 5.4 Chaînes d'attaque

- **C1, de l'avis piégé au back-office** : M10, puis M44, puis M02. Un passager écrit un commentaire
  piégé ; l'administrateur ouvre la page du chauffeur ; le script lit son jeton dans `localStorage` ;
  ce jeton n'expire jamais. Deux exigences enfreintes : EF-NOT-03 et EF-AUT-04.
- **C2, de la lecture du code au back-office** : M42, puis M01, puis M13. La chaîne `'bendskin'`
  suffit pour signer un jeton administrateur, qui ouvre toutes les courses, avec positions et noms,
  et les statistiques. Exigence enfreinte : ENF-SEC-02.
- **C3, de la documentation au back-office** : M05. Sur une base de production neuve, le compte
  administrateur de démonstration existe, avec le mot de passe du § 5 du CdC. Observation, à
  mesurer (proposition 6.1).

### 5.5 Observations pour le rapport final

Sans verdict, faute d'exigence du CdC :
- authentification et comptes : M04, M05, M06, M15, M16, M17 ;
- données personnelles, au-delà d'ENF-CONF-01 : M30, M37, M44, M48, et les commentaires publics
  (§ 2) ;
- traçabilité : M08, M09, M40 ;
- logique métier et charge : M23, M24, M25, M29, M47 ;
- déploiement : M11, M32, M33, M35, M43, M45 ;
- passerelle réelle, à venir : M07.

## 6. Propositions, à valider

1. **Étape 6, M05** : sur le serveur de production, base vide et sans `TEST_MODE`, tenter la
   connexion de l'administrateur de démonstration. C'est une observation, sans verdict : le CdC ne
   l'interdit pas.
2. **M22** : le signaler aux responsables des lots 5 et 9, avec la lecture du code qui le fonde.
   Devenue sans objet : le lot 9 l'a démontré entre-temps (§ 5.3). Message non envoyé, décision du
   09/12.
3. **M17 : pas de test au lot 8.** Un test de deux inscriptions simultanées aurait bien un oracle
   (EF-CHF-10). Mais si la version de référence de l'enseignant garde ce comportement, le test y
   échouerait aussi : faux positif (−0,5). Question à trancher avec le groupe.

## 7. Limites

- Le diagramme vient du CdC et du code lu le 09/12. Les pages `/`, `/courses/nouvelle`,
  `/inscription-chauffeur` et `/admin` n'ont pas été lues en détail ; Semgrep (étape 3) et ZAP
  (étape 6) couvriront tout `src/` et toutes les pages.
- La passerelle est simulée dans le processus du serveur : TB3 est la frontière de la future vraie
  passerelle.
- Le CdC ne décrit pas le déploiement. M32, M33, M35, M43 et M45 viennent des fichiers fournis
  (`docker-compose.yml`, `Dockerfile`), faits pour le développement.
- « Présumé » et « protégé (code) » ne sont pas des verdicts : seuls les tests et les outils des
  étapes 3 à 7 tranchent.
- Le classement OWASP est indicatif.
