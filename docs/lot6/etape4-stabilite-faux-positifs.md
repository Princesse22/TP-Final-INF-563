# Lot 6 — Étape 4 : stabilité et contrôle des faux positifs

Auteur : Jovanny (G03). Référence unique : cahier des charges v1.0, EF-CYC-02, EF-PAI-01, EF-PAI-05,
EF-NOT-03 ; énoncé, § 10 (version corrigée, versions à un seul défaut).

Fichiers : aucun fichier de test ni de l'application modifié. Les versions corrigées sont des copies
du dépôt, faites hors du projet ; le `src/` du dépôt n'a jamais été touché.

Parcours vérifiés : [étape 3](etape3-parcours.md), 14 tests (10 conformes, 4 `ANO-`).

## 1. Stabilité (séance 9, diapo 204 ; séance 12, diapo 284)

Trois exécutions de suite des 14 tests, dans le dépôt, avec la vraie configuration : compilation,
serveur démarré par Playwright, un worker, aucune relance.

| Exécution | Conformes | `ANO-` | Valeurs obtenues (P2c ; P2d ; P4b ; P5c) | Durée totale |
|---|---|---|---|---|
| 1 | 10 PASS | 4 FAIL | 200 ; 2 300 m ; alerte « XSS » ; 168 | 84 s |
| 2 | 10 PASS | 4 FAIL | identiques | 49 s |
| 3 | 10 PASS | 4 FAIL | identiques | 61 s |

- Aucun échec hors des 4 tests `ANO-`, aucune variation de verdict ni de valeur. Avec les deux
  passages de l'étape 3, cela fait cinq passages identiques.
- Les durées varient d'une exécution à l'autre. Le test le plus long, P2d à la première exécution,
  a pris 17,7 s, sous la limite de 30 s. Sur G03, P2d et P5c attendent 5 s leur assertion avant
  d'échouer.

## 2. Faux positifs : version corrigée

Copie du dépôt hors du projet, sans `.git`. Une correction par défaut visé, d'après le CdC, dans le
`src/` de la copie seulement :

| Défaut | Fichier | Correction |
|---|---|---|
| EF-PAI-01 | `src/domain/geo.ts` | somme des segments sans arrondi intermédiaire, arrondie au mètre à la fin |
| EF-PAI-05 | `src/domain/regles.ts` | commission arrondie, moitié au supérieur : ⌊(15 × montant + 50) / 100⌋ |
| EF-CYC-02 | `src/services/services.ts` | lecture réservée au passager de la course, au chauffeur assigné et à l'administrateur ; 403 sinon |
| EF-NOT-03 | `src/app/chauffeurs/[id]/Commentaires.tsx` | commentaire rendu comme du texte, sans insertion de HTML |

Résultat : **14 tests sur 14 passent**. Les 4 tests `ANO-` passent dès que leur défaut est corrigé,
et les 10 tests conformes passent toujours. P4b y exerce ses trois vérifications (aucune boîte de
dialogue, aucune balise, texte affiché tel quel) ; sur G03, seule la première était atteinte.

Limite : la copie ne corrige que ces 4 défauts, les autres défauts de G03 y restent. Le contrôle
montre que chaque test `ANO-` échoue à cause de son défaut ; il ne prouve pas qu'une version
entièrement conforme passerait toute la suite.

## 3. Un test, une cause : versions à un seul défaut

C'est le critère de l'énoncé (§ 10) : un défaut est trouvé si un test échoue sur la version qui le
contient tout en passant sur la version corrigée. Chaque version ci-dessous est la copie corrigée
dans laquelle le fichier de G03 d'un seul défaut est remis ; un `diff` vérifie qu'un seul fichier
diffère de la copie corrigée, et qu'il est identique à celui de G03.

| Version | P2c | P2d | P4b | P5c | 10 conformes |
|---|---|---|---|---|---|
| G03 (les 4 défauts) | FAIL | FAIL | FAIL | FAIL | PASS |
| corrigée (aucun des 4) | PASS | PASS | PASS | PASS | PASS |
| seul EF-CYC-02 | **FAIL (200)** | PASS | PASS | PASS | PASS |
| seul EF-PAI-01 | PASS | **FAIL (2 300 m)** | PASS | PASS | PASS |
| seul EF-NOT-03 | PASS | PASS | **FAIL (« XSS »)** | PASS | PASS |
| seul EF-PAI-05 | PASS | PASS | PASS | **FAIL (168)** | PASS |

Chaque défaut fait échouer un seul test, le sien, avec la valeur observée sur G03, et aucun test
conforme ne dépend de ces 4 défauts.

Note : la notation automatique (énoncé, § 10) ne lance que les tests Vitest, pas les tests e2e. Pour
EF-CYC-02, EF-PAI-01 et EF-PAI-05, les tests d'API du lot 4 (André) révèlent déjà le défaut.
ANO-EF-NOT-03 n'est révélé, pour l'instant, que par P4b : au lot 8, il faudra chercher comment le
révéler par un test Vitest, dans le cadre que fixent les règles de l'énoncé (« les fonctions
exportées de src/domain, les routes de l'API et tests/helpers »).

## 4. Environnement

- Un serveur laissé ouvert par l'extension Playwright de VS Code occupait le port 3100. Comme la
  configuration n'en réutilise jamais un (`reuseExistingServer: false`), Playwright refuse alors de
  démarrer : on ne teste jamais une compilation périmée. Il faut arrêter ce serveur avant de lancer
  les scripts.
- Les versions corrigées tournent sur 127.0.0.1:3101 : serveur lancé à la main avec l'environnement
  de la configuration (`TEST_MODE=1`, `TZ=UTC`, `MONGODB_URI` vide, `JWT_SECRET` de test), tests
  lancés avec `BASE_URL=http://127.0.0.1:3101` (étape 1).
- Pour refaire le contrôle : copier le dépôt hors du projet sans `.git` (`node_modules` peut être
  cloné, `cp -c` sur APFS), appliquer les corrections dans la copie, compiler sous Node 22, lancer le
  serveur, puis les tests.

## 5. Observation hors périmètre (à transmettre au lot 3)

`distance()` (`src/domain/geo.ts`) calcule avec la loi des cosinus (`acos`) et non avec la formule de
haversine qu'exige EF-TAR-01. Sur nos trajets, l'écart est négligeable (moins d'un millimètre par
segment de 115 m). C'est une lecture du code, pas un résultat de test : à confronter au CdC par un
test au lot 3 (symétrie, distance nulle entre deux points identiques).

## 6. Durée

- Stabilité : 84 s, 49 s et 61 s.
- Version corrigée : compilation 22 s, tests 14 s.
- Versions à un seul défaut : de 31 à 44 s chacune, compilation comprise.
