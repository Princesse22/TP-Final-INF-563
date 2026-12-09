# Lot 1 — Plan de test (modèle ISO/IEC/IEEE 29119-3, version courte)

Projet : BendSkin Go, version du groupe G03. Référence unique : *Cahier des charges BendSkin Go, version 1.0*.
Registre des risques : `docs/lot1-matrice-risques.md`.

## 1. Contexte et périmètre

**Objet de test** : l'application BendSkin Go (Next.js 15, TypeScript), son API REST, ses pages web, son dépôt en mémoire et son dépôt MongoDB, et la passerelle Mobile Money simulée.

**Objectif** : révéler, démontrer par des tests automatisés et documenter les écarts entre l'application et le cahier des charges. Nous ne corrigeons pas le code (`src/` n'est pas modifié).

| Dans le périmètre | Hors périmètre |
|---|---|
| Toutes les exigences EF-… (F1 à F9) et ENF-… du cahier des charges | La vraie passerelle Orange Money ou MTN MoMo (seule la simulation est testée) |
| Les fonctions exportées de `src/domain`, les routes de l'API, les pages web | L'hébergement de production, le réseau mobile réel |
| Performance, sécurité, conformité à la loi n°2024/017 | L'ergonomie et l'accessibilité des pages (pas d'exigence écrite) |
| | Le comportement du chauffeur sur la route (vitesse, code de la route, arrêt suspect) : aucune exigence, relève de la validation (voir la matrice, section 6) |

**Hypothèses** : le cahier des charges fait foi. Toute ambiguïté relevée est notée dans le dossier de conception (lot 2) avec l'interprétation retenue.

## 2. Parties prenantes

| Rôle | Qui |
|---|---|
| Commanditaire, destinataire des rapports | L'enseignant (rôle de l'entreprise BendSkin Go) |
| Équipe qualité | Princesse, André, Kevin (groupe G03) |
| Relecture | Chaque pull request est relue par un autre membre avant fusion |

## 3. Stratégie de test

### 3.1 Niveaux de test

| Niveau | Ce qu'on teste | Outil | Dossier |
|---|---|---|---|
| Unitaire | Règles pures de `src/domain` : tarif, distance, validation, états, annulation, commission | Vitest (`test.each`, `vi.fn`, `vi.spyOn`) | `tests/unit/` |
| API (intégration en processus) | Chaque route : statuts, contenu, droits d'accès, effets de bord ; dépôt en mémoire | Vitest + `tests/helpers/api.ts` | `tests/api/` |
| Intégration réelle | Un parcours complet contre le serveur lancé avec MongoDB 7 | Vitest + `fetch`, MongoDB par Docker | `tests/integration/` |
| Contrat | Attentes d'une future application mobile sur `POST /api/estimations` et `GET /api/courses/:id` | Pact JS | `tests/contrat/` |
| Bout en bout | Parcours utilisateur dans un navigateur, trois rôles | Playwright, page objects | `tests/e2e/` |
| Performance | Latence, taux d'erreur, mémoire | k6, `node --cpu-prof` | `tests/perf/` |
| Sécurité | Contrôle d'accès, injection, jetons, fuzzing, journaux | Vitest, ESLint, Semgrep, npm audit, Trivy, OWASP ZAP | `tests/securite/` |
| Formel | Cycle de vie d'une course et paiement concurrent | TLA+, TLC | `formel/` |

### 3.2 Technique retenue pour chaque risque

L'effort suit la criticité (registre des risques, section 4).

| Risque | Criticité | Techniques | Lot |
|---|---|---|---|
| R1 Double débit | 9 | Test de paiements concurrents, invariant comptable, modèle TLA+ | 5, 9 |
| R2 Montant faux | 9 | Classes d'équivalence, valeurs limites à 3 valeurs, oracle exact (tolérance 0) | 2, 3 |
| R3 Majoration de nuit / fuseau | 9 | Valeurs limites sur l'heure de Douala, horloge contrôlée (`X-Test-Now`), serveur en UTC | 2, 3, 4 |
| R4 Distance GPS | 6 | Propriétés (d(A,A) = 0, symétrie, inégalité triangulaire), référence différentielle, solutions manufacturées | 5 |
| R5 Commission, comptabilité | 6 | Valeurs limites sur l'arrondi, invariant de conservation | 3, 5 |
| R6 Contrôle d'accès | 6 | Tests d'API par rôle (401, 403), STRIDE | 4, 8 |
| R7 Jetons | 6 | Tests de jetons forgés et expirés, revue du secret | 8 |
| R8 XSS | 6 | Charges malveillantes dans les avis, test E2E de la page publique, ZAP | 6, 8 |
| R9 Données personnelles | 6 | Inspection du journal (`GET /api/test/journal`) | 8 |
| R10 Panne de la passerelle | 9 | Injection de fautes : refus, lenteur, délai dépassé | 5 |
| R11 Transitions interdites | 6 | Diagramme d'états, toutes les transitions permises et interdites | 2, 4, 9 |
| R12 Inscription chauffeur | 9 | Classes d'équivalence par type, valeurs limites sur les dates | 2, 3 |
| R13 Annulation | 4 | Table de décision | 2, 3 |
| R14 Attribution | 4 | Table de décision, MC/DC | 2, 3 |
| R15 Performance, mémoire | 4 | k6 avec seuils, endurance de 30 min, profilage | 7 |
| R16 Dépendances | 4 | npm audit, Trivy | 8, 10 |
| R17 Notation | 2 | Classes et limites | 3, 4 |
| R18 Validation lente | 2 | Fuzzing avec mesure du temps (50 ms) | 8 |
| R19 Recherche back-office | 1 | Classes d'équivalence | 4 |
| R20 Identité du chauffeur | 6 | Tests d'API : chauffeur attribué = chauffeur affiché ; téléphone unique | 4, 6 |
| R21 Chauffeur occupé réattribué | 6 | Tests d'API : disponibilité après attribution, attributions simultanées ; MC/DC | 3, 4 |

### 3.3 Règles communes à tous les tests

- **L'oracle vient du cahier des charges**, jamais du code. Chaque test cite son exigence (ex. `EF-TAR-06`).
- Chaque test documente son **modèle** (séance 3) : données d'entrée, résultat attendu, oracle, tolérance, mesure d'erreur. Les montants en FCFA sont comparés **exactement** (tolérance 0) ; les distances flottantes avec une tolérance justifiée.
- **Une seule classe invalide par cas de test** (séance 4).
- Un test qui révèle un défaut est nommé **`ANO-xx …`**, n'est **jamais désactivé** et renvoie à un rapport d'anomalie.
- Les tests sont **isolés** (`reinitialiser()` avant chaque test) et **reproductibles** (horloge fixée, serveur en UTC).

### 3.4 Critères d'entrée

- Le dépôt contient le kit G03 non modifié ; `npm ci` réussit.
- Les tests d'exemple du kit passent (`npm test`).
- Le dossier de conception (lot 2) existe pour la fonctionnalité testée.

### 3.5 Critères de sortie

- **Couverture des exigences** : chaque exigence EF-… et ENF-… est reliée à au moins un test (matrice de traçabilité, lot 11).
- **Risques de criticité ≥ 6** : couverts par au moins deux techniques différentes.
- **Score de mutation Stryker ≥ 80 %** sur `src/domain`, chaque survivant tué ou justifié comme équivalent.
- **Aucun faux positif connu** : chaque test `ANO-` a été relu par un second membre, qui a confirmé l'exigence violée dans le cahier des charges.
- **Chaque défaut démontré** a un rapport d'anomalie (annexe A).
- Le pipeline CI est vert hors job `ANO-`.

## 4. Données et environnement

| Élément | Choix |
|---|---|
| Données | Données de démonstration du cahier des charges (section 5), remises à zéro avant chaque test ; aucune donnée personnelle réelle |
| Horloge | En-tête `X-Test-Now` et paramètre `heure` ; serveur de test en `TZ=UTC` pour révéler les erreurs de fuseau |
| Passerelle | Pilotée par `POST /api/test/passerelle` (modes `ok`, `echec`, `delai`) |
| Mode mémoire | Node.js 22 : tests unitaires, d'API, de sécurité, contrat, E2E |
| Mode MongoDB | MongoDB 7 par `docker compose up --build` : intégration (lot 4) et performance (lot 7) |
| CI | GitHub Actions (Ubuntu, Node.js 22, MongoDB en conteneur de service) |

## 5. Activités et planning

| Jour | Activités |
|---|---|
| J1–J2 (3–4 déc.) | Dépôt, matrice des risques, plan de test, configuration |
| J3 (5 déc.) | Conception (lot 2) ; tests unitaires (lot 3) ; page objects (lot 6) ; squelette du pipeline |
| J4 (6 déc.) | Calculs (lot 5) ; tests d'API (lot 4) ; k6 ; STRIDE |
| J5 (7 déc.) | Pannes et concurrence ; Pact, MongoDB ; mutation ; TLA+ ; sécurité ; seuils du pipeline |
| J6 (8 déc.) | Rapports d'anomalie, matrice de traçabilité, rapport final |

## 6. Organisation

| Membre | Lots |
|---|---|
| Princesse | 1, 2, 5, matrice de traçabilité |
| André | 3, 4, 9 |
| Kevin | 6, 7, 8, 10 |
| Tous | Rapports d'anomalie de leurs tests, journal IA, rapport final |

## 7. Métriques et rapports

| Métrique | Cible |
|---|---|
| Exigences couvertes / exigences totales | 100 % |
| Couverture des branches sur `src/domain` (v8) | ≥ 80 %, commentée |
| Score de mutation sur `src/domain` (Stryker) | ≥ 80 % |
| Défauts démontrés, par sévérité | Suivi dans les rapports d'anomalie |
| Latence p95 de `POST /api/estimations` | < 300 ms (ENF-PERF-01) |
| Latence p95 de `GET /api/admin/stats` avec 10 000 courses | < 500 ms (ENF-PERF-02) |
| Vulnérabilités élevées ou critiques | 0 (ENF-SEC-04) |

## 8. Livrables

Matrice des risques et plan de test (lot 1) ; dossier de conception (lot 2) ; tests automatisés (lots 3 à 8) ; modèle TLA+ et sorties TLC (lot 9) ; pipeline (lot 10) ; rapports d'anomalie, matrice de traçabilité, rapport final (lot 11) ; journal d'usage de l'IA.