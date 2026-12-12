# Lot 5 — Vérification des calculs (BendSkin Go, groupe G03)

Séances 2 (flottants), 3 (problème de l'oracle) et 6 (solutions manufacturées, analyse dimensionnelle, injection de fautes). Risques couverts (lot 1) : R1, R2, R4, R5, R10.

| Étape | Fichier | Technique |
|---|---|---|
| 1 | `tests/unit/lot5-distance-proprietes.test.ts` (+ `tests/helpers/alea.ts`) | Oracles par propriétés |
| 2 | `tests/unit/lot5-distance-differentiel.test.ts` | Test différentiel |
| 3 | `tests/unit/lot5-trace.test.ts` | Solution manufacturée, relation métamorphique |
| 4 | `tests/unit/lot5-unites.test.ts` | Analyse dimensionnelle |
| 5 | `tests/api/lot5-paiement-pannes.test.ts` (+ `tests/helpers/parcours.ts`) | Injection de fautes, invariant comptable |
| 6 | `tests/api/lot5-paiement-concurrence.test.ts` | Test concurrent |

Exécuter les cas conformes :

```sh
npm run test:conforme -- \
  tests/unit/lot5-unites.test.ts \
  tests/unit/lot5-distance-proprietes.test.ts \
  tests/unit/lot5-distance-differentiel.test.ts \
  tests/unit/lot5-trace.test.ts \
  tests/api/lot5-paiement-pannes.test.ts \
  tests/api/lot5-paiement-concurrence.test.ts
```

Les cas `ANO-` passent séparément par `npm run test:ano` et peuvent échouer sur G03 : le workflow les isole dans le job non bloquant.

## 1. Distance GPS (EF-TAR-01) : propriétés

Pour deux points quelconques, la distance exacte est inconnue : c'est le **problème de l'oracle** (séance 3). On vérifie donc trois propriétés que toute distance respecte, sur 2 000 points tirés au hasard avec une **graine fixe** (même graine, mêmes points : test reproductible).

| Propriété | Données |
|---|---|
| d(A, A) = 0 (exigé explicitement par EF-TAR-01) | 2 000 points du globe |
| Symétrie : d(A, B) = d(B, A) | 2 000 couples |
| Inégalité triangulaire : d(A, B) ≤ d(A, C) + d(C, B) | 2 000 triplets |

**Limite de cet oracle :** une formule fausse mais cohérente (par exemple toutes les distances multipliées par 2) respecte les trois propriétés. D'où l'étape 2.

**Tolérance :** les calculs en flottants font des erreurs d'arrondi de l'ordre de 10⁻¹⁶ en relatif (séance 2). On accepte 10⁻⁶ m + 10⁻⁹ × d : des millions de fois l'erreur d'arrondi, donc aucune implémentation correcte n'est rejetée, mais bien moins qu'une erreur de formule. La comparaison s'écrit `!(écart <= tolérance)` pour détecter aussi `NaN`.

## 2. Distance GPS : test différentiel

On écrit nous-mêmes la formule de **haversine** imposée par EF-TAR-01, et on compare l'application à notre calcul.

- **Contrôle préalable de notre formule** sur une valeur connue : 1° de latitude = R × π / 180 ≈ 111 194,93 m. Sans ce contrôle, une erreur de notre part ferait accuser l'application à tort.
- **Longues distances** : 2 000 couples sur le globe.
- **Courtes distances** (1 à 100 m, à Douala) : 2 000 couples. Ce sont les segments d'une trace GPS, et c'est là qu'une formule instable perd sa précision (élimination catastrophique, séance 2).

## 3. Distance facturée (EF-PAI-01) : traces de longueur connue

**Solution manufacturée** (séance 6) : on choisit la longueur, puis on fabrique la trace. Le long d'un méridien, un segment mesure exactement R × Δφ.

| Trace | Attendu | Ce que ça vérifie |
|---|---|---|
| 1 segment de 2 600,2 m | 2 600 | Arrondi au plus proche |
| 1 segment de 2 600,6 m | 2 601 | Arrondi au plus proche, pas troncature |
| 10 segments de 100,4 m | 1 004 | Aucun arrondi intermédiaire (sinon 1 000) |
| Trace parcourue à l'envers | Même longueur | Relation métamorphique |

## 4. Unités

| Grandeur | Conversion vérifiée |
|---|---|
| Attente | Secondes → minutes facturées : 0, 180, 181, 240, 241, 3 600 s → 0, 0, 1, 1, 2, 57 min (EF-TAR-04 : franchise de 180 s, puis minute entamée) |
| Rayon d'attribution | 3 km = 3 000 m : chauffeur à 2 999 m éligible, à 3 001 m non (EF-ATT-01) |
| Coordonnées | Degrés → radians → mètres : 1° = 111 194,93 m |
| Argent | Quatre tarifs vérifient le minimum de 500 et les multiples de 25 FCFA ; 525 FCFA devrait donner 79 FCFA de commission (défaut ANO-EF-PAI-05) |

## 5. Pannes de la passerelle (EF-PAI-06) : injection de fautes

Les pannes sont provoquées par `POST /api/test/passerelle`. L'oracle n'est pas « pas d'erreur », mais un **état cohérent** : état de la course, comptabilité (`GET /api/admin/stats`), débits réellement acceptés par l'opérateur (`GET /api/test/passerelle`), et invariant **EF-PAI-07 : Σ débits = Σ crédits chauffeurs + Σ commissions**.

| Faute injectée | Attendu |
|---|---|
| Refus | 502, course TERMINEE, `dernierPaiement = ECHEC`, comptabilité inchangée, aucun débit ; un nouvel essai réussit |
| Délai dépassé | 504, course TERMINEE, `dernierPaiement = DELAI`, comptabilité inchangée |
| Lenteur sous le délai | 200, course PAYEE, un seul débit |
| Opérateur inconnu (`WAVE`) | 400, course inchangée (cas déjà couvert dans `tests/api/paiement-notation.api.test.ts`) |
| Aucune (paiement de 600 FCFA) | +600 débités, +90 de commission, +510 au chauffeur, invariant respecté |

*En test, le délai maximal de la passerelle vaut 200 ms (`vitest.config.ts`) au lieu de 5 s, pour des tests rapides. Après un délai dépassé, la passerelle simulée enregistre quand même un débit tardif ; ce comportement du système externe simulé n'est pas testé, pour éviter un faux positif.*

## 6. Paiements simultanés (EF-PAI-03, risque R1)

Cinq demandes de paiement sont envoyées en même temps (`Promise.all`), avec un opérateur qui répond en 50 ms. **Attendu : un 200, quatre 409, un seul débit chez l'opérateur, +600 FCFA en comptabilité.** Un second test vérifie qu'une course déjà payée ne peut pas l'être de nouveau (409, aucun nouveau débit).

## 7. Résultats sur la version G03

| Test | Résultat | Exigence | Observation |
|---|---|---|---|
| **ANO-EF-TAR-01** d(A, A) = 0 | Échec (exécuté) | EF-TAR-01 | 436 points sur 2 000 ne donnent pas 0 (jusqu'à 0,134 m) |
| Symétrie, inégalité triangulaire |  Succès (exécuté) | EF-TAR-01 | |
| Contrôle de notre haversine, longues distances |  Succès (exécuté) | EF-TAR-01 | |
| **ANO-EF-TAR-01** courtes distances | Échec (exécuté) | EF-TAR-01 | 1 972 couples sur 2 000 hors tolérance, écart maximal 3,4 mm : la formule utilisée n'est pas haversine |
| **ANO-EF-PAI-01** 2 600,6 m → 2 601 | Échec : 2 600 | EF-PAI-01 | Troncature au lieu d'arrondi |
| **ANO-EF-PAI-01** 10 × 100,4 m → 1 004 | Échec : 1 000 | EF-PAI-01 | Arrondi à chaque segment |
| **ANO-EF-TAR-04** secondes → minutes | Échec : 180 s → 177 min, 181 s → 178 min, 240 s → 237 min, 241 s → 238 min, 3 600 s → 3 597 min | EF-TAR-04 | Secondes traitées comme des minutes, franchise réduite à 3 |
| Rayon, degrés et montants de course | Succès | EF-ATT-01, EF-TAR-01 à 07 | 2 999 m éligible, 3 001 m non éligible ; 1° de latitude et tarifs FCFA vérifiés |
| **ANO-EF-PAI-05** commission de 525 FCFA | Échec : 78 au lieu de 79 | EF-PAI-05 | Même défaut que ANO-A10 |
| Refus, délai dépassé, lenteur, nouvel essai | Succès (3 tests, 4 comportements) | EF-PAI-06, EF-PAI-07 | Après refus/délai, état TERMINEE et comptabilité inchangée ; après reprise/succès, un débit et écritures équilibrées |
| Paiement répété après succès | Succès | EF-PAI-03 | Deuxième appel séquentiel : 409, aucun nouveau débit |
| **ANO-EF-PAI-03** cinq paiements simultanés | Échec : cinq 200 et cinq débits au lieu d'un 200, quatre 409 et un débit | EF-PAI-03 | La comptabilité n'enregistre qu'une seule course malgré les cinq débits opérateur ; défaut d'atomicité |

Les deux tests ANO-EF-TAR-01 partagent la cause de l'instabilité de la loi des cosinus aux petits angles; ils sont regroupés dans ANO-P01. Les deux tests ANO-EF-PAI-01 confirment le défaut de troncature décrit dans ANO-A09. Les défauts de temps, commission et concurrence rejoignent respectivement ANO-A04, ANO-A10 et ANO-A12.