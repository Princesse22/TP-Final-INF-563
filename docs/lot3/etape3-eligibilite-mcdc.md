# Lot 3 — Étape 3 : éligibilité et choix d'un chauffeur (F4 attribution, EF-ATT-01 et 02)

Auteur : André (G03). Suite de `docs/lot3/notes-lot3-andre.md` (étapes 1 et 2). Un fichier par
étape pour que chaque pull request reste indépendante et sans conflit.

Fichier de test : `tests/unit/eligibilite.mcdc.test.ts` — 21 cas (13 pour EF-ATT-01, 8 pour
EF-ATT-02), tous conformes sur G03.

## 1. Exigence et décision

> EF-ATT-01 : éligible si et seulement si disponible et non suspendu et à 3 km au plus du point
> de départ et (note moyenne ≥ 4,0 ou moins de 10 courses effectuées).

| Lettre | Condition | Paramètre du CdC |
|---|---|---|
| D | disponible | — |
| S | non suspendu | — |
| P | distance au départ ≤ 3 km | rayon d'attribution 3 km |
| N | note moyenne ≥ 4,0 | note minimale 4,0 |
| R | moins de 10 courses | nouveau chauffeur < 10 courses |

**Éligible = D ∧ S ∧ P ∧ (N ∨ R)** — 5 conditions, 32 combinaisons.

Système sous test : `estEligible(chauffeur, depart)` (`src/domain/regles.ts`). Oracle : égalité
du booléen, N = 0 ou 1, Tol = 0.

## 2. MC/DC : jeu minimal de 6 cas (n + 1)

Principe : pour chaque condition, une paire de cas qui ne diffèrent que par elle et donnent des
résultats opposés (paire d'indépendance). Valeurs « franches », loin des seuils, pour isoler la
logique (ET / OU) des seuils.

Chauffeur de base T1 : disponible, non suspendu, à 1 km, notes [5, 4, 5] (moyenne 4,67),
20 courses (R faux, pour que N décide seul de la parenthèse).

| Cas | D | S | P | N | R | Modification | Attendu | Paire |
|---|---|---|---|---|---|---|---|---|
| T1 | 1 | 1 | 1 | 1 | 0 | aucune | éligible | base |
| T2 | 0 | 1 | 1 | 1 | 0 | non disponible | non | D (T1) |
| T3 | 1 | 0 | 1 | 1 | 0 | suspendu | non | S (T1) |
| T4 | 1 | 1 | 0 | 1 | 0 | à 5 km | non | P (T1) |
| T5 | 1 | 1 | 1 | 0 | 0 | notes [3, 3, 3] | non | N (T1) |
| T6 | 1 | 1 | 1 | 0 | 1 | notes [3, 3, 3], 5 courses | éligible | R (T5) |

Pourquoi 6 et pas 32 : T1 sert de référence à quatre paires ; MC/DC ne demande pas toutes les
combinaisons, seulement la preuve que chaque condition agit seule.

## 3. Valeurs limites (les seuils, que MC/DC ne vérifie pas)

Chaque seuil est testé avec les autres conditions neutralisées.

| Cas | Seuil | DE | Attendu |
|---|---|---|---|
| L-R1 | moins de 10 courses | notes [3, 3, 3], 9 courses | éligible |
| L-R2 | | notes [3, 3, 3], 10 courses | non |
| L-N1 | note ≥ 4,0 | notes [5, 3] : 4,0 pile (8 / 2, exact en flottant) | éligible |
| L-N2 | | notes [4 × 9, 3] : 3,9 | non |
| L-P1 | 3 km au plus | 2 999 m | éligible |
| L-P2 | | 3 001 m | non |

Notes entières de 1 à 5 (EF-NOT-01) : 3,9 est la moyenne la plus proche de 4 par en dessous
avec 10 notes.

## 4. Cas particulier

| Cas | DE | Attendu | Pourquoi |
|---|---|---|---|
| S1 | aucune note, 0 course | éligible | « sauf nouveau chauffeur » ; cf. Hervé N'Diaye (démo). Piège : moyenne d'une liste vide (NaN ou null) |

## 5. Positions GPS : solution manufacturée

Départ (4,0511 ; 9,7679) ; chauffeurs à la même longitude. Sur un méridien, la haversine vaut
exactement R·Δφ : l'oracle se calcule sans trigonométrie, en 50 chiffres significatifs.

| Distance | Latitude | Erreur haversine (double) | Erreur loi des cosinus (double) |
|---|---|---|---|
| 1 000 m | 4.060093216059188 | 7·10⁻¹² m | 3·10⁻⁶ m |
| 2 999 m | 4.078070654961502 | 2·10⁻¹¹ m | 3·10⁻⁷ m |
| 3 001 m | 4.078088641393621 | 9·10⁻¹² m | 1·10⁻⁶ m |
| 5 000 m | 4.0960660802959366 | 3·10⁻¹¹ m | 2·10⁻⁷ m |

Justification de la marge de 1 m : l'erreur de calcul est au plus de l'ordre du micromètre,
soit un million de fois moins. Le verdict à 2 999 et 3 001 m ne dépend donc pas des arrondis.

Limite assumée : « pile 3 000 m » donne 2 999,99999999994 m en haversine double, et pourrait
dépasser 3 000 m avec une autre formule. Ce cas n'est pas testé.

## 6. Résultats

- G03 : 13 / 13 PASS. Aucun défaut sur EF-ATT-01 dans notre version.
- Référence réécrite depuis le CdC (hors dépôt) : 13 / 13 PASS. Aucun faux positif.

## 7. Les tests savent-ils échouer ? Mutation à la main

Erreurs injectées une à une dans la référence (aperçu de Stryker, J5) :

| Mutant | Résultat | Tué par |
|---|---|---|
| oubli de « disponible » | tué | T2 |
| oubli de « non suspendu » | tué | T3 |
| D ∧ S devient D ∨ S | tué | T2, T3 |
| N ∨ R devient N ∧ R | tué | T1, T6, L-R1, L-N1, L-P1, S1 |
| ≤ 3000 devient ≤ 3 (confusion km/m) | tué | T1, T6, L-R1, L-N1, L-P1, S1 |
| ≤ 3000 devient ≤ 3002 (seuil décalé) | tué | L-P2 |
| ≥ 4,0 devient > 4,0 | tué | L-N1 |
| < 10 devient ≤ 10 | tué | L-R2 |
| note exigée même pour un nouveau chauffeur | tué | S1 |
| ≤ 3000 devient < 3000 | **survit** | — |

9 / 10 tués. Le survivant ne diffère qu'à 3 000 m pile, point non testable de façon fiable
(§ 5). Ce n'est pas un mutant équivalent au sens strict, mais il est indistinguable avec des
distances calculées en flottants : à justifier ainsi dans l'analyse Stryker.

## 8. Choix du chauffeur (EF-ATT-02)

> Le chauffeur choisi est l'éligible le plus proche du départ ; à distance égale, celui dont
> l'identifiant est le plus petit (ordre lexicographique).

Système sous test : `choisirChauffeur(liste, depart)`. Oracle : égalité de l'identifiant choisi,
Tol = 0. Pour « aucun chauffeur », le CdC ne fixe le comportement qu'à l'API (409, EF-ATT-03) :
l'oracle accepte `null` ou `undefined` pour ne pas créer de faux positif.

La règle combine trois idées (filtrer, trier par distance, départager par identifiant) ; chaque
cas vise une erreur typique.

| Cas | Situation | Attendu | Erreur visée |
|---|---|---|---|
| C1 | un seul éligible | lui | nominal |
| C2 | éligibles à 2 000, 1 000, 500 m ; le plus proche en dernier | 500 m | prendre le premier de la liste |
| C3 | le plus proche (500 m) suspendu ; un éligible à 1 000 m | 1 000 m | oublier le filtre d'éligibilité |
| C4 | `chf-b` puis `chf-a` au même point | `chf-a` | pas de départage |
| C5 | `chf-9` et `chf-10` au même point | `chf-10` | ordre numérique au lieu de lexicographique |
| C6 | `chf-a` à 1 001 m, `chf-b` à 1 000 m | `chf-b` | distances arrondies (départage à tort) |
| C7 | aucun éligible | aucun | renvoyer quelqu'un quand même |
| C8 | liste vide | aucun | plantage |

Égalité de distance : les deux chauffeurs sont au même point, donc les distances sont
strictement identiques (aucun arrondi en jeu). Positions supplémentaires sur le méridien :
500 m (4.055596608029593), 1 001 m (4.060102209275247), 2 000 m (4.069086432118374).

C5 est le cas piège : en ordre lexicographique, `"chf-10"` < `"chf-9"` car `'1'` < `'9'`.

Résultats : G03 8 / 8 PASS (EF-ATT-02 conforme) ; référence 8 / 8 PASS.

Mutation à la main sur la référence :

| Mutant | Résultat | Tué par |
|---|---|---|
| premier de la liste (pas de tri) | tué | C2, C4, C5, C6 |
| éligibilité ignorée | tué | C3, C7 |
| pas de départage | tué | C4, C5 |
| départage numérique | tué | C5 |
| identifiant le plus grand | tué | C4, C5 |
| distances arrondies au km | tué | C6 |
| le plus loin | tué | C2, C6 |
| plantage sur liste vide | tué | C7, C8 |
| aucun éligible : renvoie le premier | tué | C7 |

9 / 9 tués.

## 9. Reste à faire pour F4

- EF-ATT-03 et 04 (409, course qui reste DEMANDEE, état ACCEPTEE, chauffeur indisponible, date
  d'acceptation) : tests d'API sur `POST /api/courses/:id/attribuer`.
