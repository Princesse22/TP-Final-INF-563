# Lot 3 — Étape 8 : test de mutation (Stryker) et analyse des survivants

Auteur : André (G03). Objectif du lot 3 : score de mutation ≥ 80 % sur `src/domain`, et pour
chaque survivant un test qui le tue ou une justification.

## 1. Configuration

- `stryker.config.mjs` : mute `src/domain/**/*.ts`, lance Vitest avec `vitest.stryker.config.ts`.
- `vitest.stryker.config.ts` : tests **unitaires seulement** (les tests d'API seraient relancés
  pour chaque mutant : des heures) et **sans les tests `ANO-`** (`testNamePattern`), car la passe
  initiale de Stryker exige que tous les tests passent.
- Lancement : `$env:TZ = "UTC"; npm run test:mutation` (PowerShell). Voir § 4 : sans TZ=UTC,
  Stryker s'est exécuté à l'heure de la machine (Douala), contrairement à Vitest.

## 2. Premier passage (8 décembre, 58 s)

| Fichier | Score total | Score couvert | Tués | Survivants | Non couverts |
|---|---|---|---|---|---|
| **Tous** | **82,43 %** | 86,05 % | 333 | 54 | 17 |
| constantes.ts | 0 % | 0 % | 0 | 3 | 0 |
| geo.ts | 73,02 % | 83,64 % | 46 | 9 | 8 |
| regles.ts | 89,38 % | 92,66 % | 101 | 8 | 4 |
| tarif.ts | 71,74 % | 78,57 % | 33 | 9 | 4 |
| temps.ts | 62,75 % | 62,75 % | 32 | 19 | 0 |
| validation.ts | 94,53 % | 95,28 % | 121 | 6 | 1 |

Objectif ≥ 80 % atteint dès le premier passage.

## 3. Tests ajoutés pour tuer des survivants (tous déduits du CdC)

9 tests ajoutés (C6 tue deux mutants). Chaque ajout a été vérifié : la mutation appliquée à une copie de G03 fait échouer le test.

| Mutant survivant | Test ajouté | Exigence |
|---|---|---|
| `tarif.ts` estNuit : `h >= 22` → `h > 22` | C6 : 22:30 UTC (23:30 Douala) → nuit | EF-TAR-06 |
| `tarif.ts` estNuit : `h >= 22 \|\| …` → `false \|\| …` | C6 (et C3 si TZ=UTC) | EF-TAR-06 |
| `tarif.ts` estNuit : `h < 6` → `h <= 6` | C7 : 06:30 UTC (07:30 Douala) → jour | EF-TAR-06 |
| `validation.ts` : `typeof tel === 'string' && …` → `true && …` | CHF-02-I11 : `['+237699123456']` refusé | EF-CHF-02 |
| `validation.ts` : `typeof permis === 'string' && …` → `true && …` | CHF-04-I10 : `['LT1234567']` refusé | EF-CHF-04 |
| `validation.ts` : `^` retiré de l'expression du téléphone | CHF-02-I12 : `x+237699123456` refusé | EF-CHF-02 |
| `validation.ts` : `^` retiré de l'expression du permis | CHF-04-I11 : `xLT1234567` refusé | EF-CHF-04 |
| `temps.ts` parseDateIso : `typeof s !== 'string' \|\| …` → `false \|\| …` | CHF-06-F11 : `['1990-05-15']` refusé | EF-CHF-06 |
| `geo.ts` distance : `* cos(Δλ)` → `/ cos(Δλ)` | L-P3 : chauffeur à 1 000 m **à l'est** → éligible | EF-ATT-01 |
| `regles.ts` choix : `a.id < b.id ? -1 : …` → `true ? -1 : …` | C4b : égalité de distance, ordre inverse → `chf-a` | EF-ATT-02 |

Leçon : toutes les positions de test étaient sur un même méridien (Δλ = 0, cos Δλ = 1), ce qui
rendait invisible toute erreur sur la longitude ; et aucune valeur non chaîne « qui ressemble à
une valeur valide » (tableau) n'était testée. La solution manufacturée avait un angle mort.

## 4. Survivants justifiés

### a. Faux survivants : mutants statiques non activés (≈ 14)

Valeurs calculées une seule fois au chargement du module ; Stryker indique « Ran all tests for
this mutant ». Preuve qu'ils n'ont pas été réellement activés : `FUSEAU = ""` ou une option de
format vide (`year: ""`) font lever `RangeError` à Intl (vérifié), ce qui ferait échouer tous les
tests de dates — or Stryker les dit survivants.
Concernés : `constantes.ts` (FUSEAU, CACHE_TTL_MS × 2) ; `temps.ts` (les 7 options de
`Intl.DateTimeFormat`) ; `validation.ts` (expressions du téléphone et du permis, désormais tuées
par CHF-02-I12 et CHF-04-I11 lors de la vérification manuelle) ; `regles.ts` (table des
transitions : `demarrer … ""`, `payer … vers ""`).
Limite de l'outil, documentée ; option possible : `ignoreStatic: true` (exclut ces mutants du score).

### b. Seuls des tests `ANO-` les tuent (code défectueux)

| Mutants | Raison |
|---|---|
| `tarif.ts` minutesAttente (4 survivants, 2 non couverts) et `sousTotal … − 25 × minutes` | Seuls les cas avec attente > 180 s exercent ce code, et ils sont tous `ANO-EF-TAR-04` (exclus). |
| `regles.ts` table : `demarrer: ['ARRIVEE', ""]` | Ce mutant **corrige** le défaut EF-CYC-01 : seul le test `ANO-EF-CYC-01` le distingue. |
| `temps.ts` enDouala : `-p.month`, `-p.day`, `-p.hour`, `-p.minute` | Ces champs ne sont utilisés par aucun code conforme : `ageRevolu` ignore mois et jour (défaut EF-CHF-06), `estNuit` n'utilise pas `enDouala` (défaut EF-TAR-06). Dans une version corrigée, les tests `ANO-` correspondants les tueraient. |
| `tarif.ts` estNuit, en exécution à l'heure de Douala | Voir § 1 : relancer avec TZ=UTC. |

### c. Mutants équivalents (comportement observable identique)

| Mutant | Pourquoi équivalent |
|---|---|
| `tarif.ts` : `distanceM <= 1000` → `< 1000` | Pour 1 000 m, ⌈0 / 500⌉ = 0 : même résultat. |
| `regles.ts` : `note !== null && note >= 4` → `true && note >= 4` | En JavaScript, `null >= 4` vaut `false`. |
| `regles.ts` : `a.id < b.id` → `a.id <= b.id` | Les identifiants sont uniques : jamais égaux. |
| `regles.ts` : `a.id > b.id ? 1 : 0` → `true ? 1 : 0`, `false ? 1 : 0`, `>=`, `<=` | Identifiants uniques ; et le tri de V8 (insertion binaire) ne distingue que résultat négatif / non négatif. Vérifié : aucun test boîte noire ne les distingue. |
| `temps.ts` parseDateIso : `^` ou `$` retiré | `x1990-05-15` ou `1990-05-15x` passent l'expression mais donnent NaN au découpage, donc `null` : rejet identique (vérifié). |
| `temps.ts` parseDateIso : contrôle de l'année retiré, `\|\|` → `&&` entre contrôles | Les trois contrôles année / mois / jour sont redondants : tout débordement (31 avril, 29 février, mois 0 ou 13, jour 0) change au moins deux composantes (vérifié par les cas CHF-06-F1 à F5). |
| `geo.ts` pointValide : contrôles `typeof` retirés, `&&` → `\|\|` | `Number.isFinite` refuse déjà les non-nombres, et `validerChauffeur` contrôle ensuite la plage : rejet identique. |
| `validation.ts` : `plaque.length > 12` (3 mutants) | Inatteignable : une plaque au bon format fait au plus 10 caractères (observation de l'étape 1). |

### d. Hors périmètre unitaire, ou non spécifié

| Mutants | Justification |
|---|---|
| `geo.ts` longueurTrace (8 non couverts) | Testée par l'API (paiement F1, F2, F2b) et par le lot 5 (Princesse, distance facturée). Tests d'API exclus de Stryker (durée). |
| `tarif.ts` HorsZoneError (2 non couverts, `if (false) throw`) | Le CdC ne fixe le comportement au-delà de 30 km qu'à l'API (422, testé : `auth-estimation.api.test.ts`). |
| `regles.ts` : `payer … vers ""` | `etatCible('payer')` non testé : PAIEMENT_EN_COURS ou PAYEE, non tranché. |
| `regles.ts` : `<= 3000` → `< 3000` | Pile 3 000 m : verdict dépendant des arrondis (étape 3, § 5). |
| `regles.ts` decisionAnnulation : `if (etat === 'DEMANDEE')` → `if (false)` | **Masqué par le défaut R4** : dans G03, DEMANDEE tombe dans la branche ACCEPTEE / ARRIVEE et donne 0 FCFA, comme R1. Dans une version corrigée (R4 à 300), le test R1 le tuerait. |

## 5. Second passage (8 décembre, TZ=UTC, 9 tests ajoutés, 57 s)

| Fichier | Score total | Score couvert | Tués | Survivants | Non couverts | Évolution (total) |
|---|---|---|---|---|---|---|
| **Tous** | **85,15 %** | 87,98 % | 344 | 47 | 13 | +2,72 points |
| constantes.ts | 0 % | 0 % | 0 | 3 | 0 | = (statiques, § 4a) |
| geo.ts | 74,60 % | 85,45 % | 47 | 8 | 8 | +1,58 (L-P3) |
| regles.ts | 90,27 % | 90,27 % | 102 | 11 | 0 | +0,89 (C4b couvre le départage) |
| tarif.ts | 78,26 % | 85,71 % | 36 | 6 | 4 | +6,52 (C6, C7) |
| temps.ts | 66,67 % | 66,67 % | 34 | 17 | 0 | +3,92 (CHF-06-F11) |
| validation.ts | 97,66 % | 98,43 % | 125 | 2 | 1 | +3,13 (types, préfixes) |

Lecture :
- `regles.ts` : les 4 mutants « non couverts » du départage sont désormais exécutés grâce à C4b ;
  ceux qui survivent sont les équivalents du § 4c (identifiants uniques, tri de V8).
- `validation.ts` : les 2 survivants restants sont les expressions régulières du téléphone et du
  permis, mutants statiques (§ 4a) ; la vérification manuelle montre que CHF-02-I12 et CHF-04-I11
  les tuent quand la mutation est réellement appliquée.
- `temps.ts` reste le fichier le plus bas : 7 mutants statiques (options d'Intl), 4 champs
  inutilisés à cause des défauts EF-CHF-06 / EF-TAR-06, et les équivalences de parseDateIso.
- Tous les survivants restants appartiennent à une catégorie du § 4.

Conclusion : objectif du lot 3 atteint (85,15 % ≥ 80 %), chaque survivant est soit tué, soit
justifié et classé. Rapport HTML : `reports/mutation/mutation.html` (généré, non versionné).
