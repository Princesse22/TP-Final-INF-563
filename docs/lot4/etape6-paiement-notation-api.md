# Lot 4 — Étape 6 : API, fin de course, paiement (F7) et notation (F8)

Auteur : André (G03). Référence unique : cahier des charges v1.0, § 1.2, § 2.7, § 2.8, EF-ADM-02.

Fichier : `tests/api/paiement-notation.api.test.ts` — 31 tests (26 conformes, 5 `ANO-`).

## 1. Observation

- Course : `distanceM`, `montant`, `dernierPaiement` (noms du CdC, EF-TAR-09 et EF-PAI-06).
- Argent : **deltas des statistiques du back-office** avant / après (EF-ADM-02 : `nbCourses`,
  `chiffreAffaires`, `commissions`, `parChauffeur[].revenusNets`). Plus solide qu'un champ interne.
- Débits : `GET /api/test/passerelle` (débits réellement acceptés), comptés avant / après.
- Moyenne des notes : observée par son effet sur l'éligibilité (EF-ATT-01), pas par un champ
  « note » que le CdC ne nomme pas.

Traces GPS sur un méridien (solution manufacturée, comme à l'étape 3) : longueur connue exactement.

**Un test, une cause.** Premier passage : F1, F3, F4, F5 échouaient tous sur la distance (2 599 m
pour 2 600 m : 2 599,99999999997 tronqué), ce qui masquait ce qu'ils devaient vérifier (attente,
heure de démarrage). Correction : ces cas utilisent 2 600,3 m (arrondi et troncature donnent 2 600) ;
seuls F2 et F2b visent l'arrondi de la distance.

## 2. Terminer (EF-PAI-01, 02)

| Id | Trace | Attente | Démarrage → fin (Douala) | Attendu | G03 |
|---|---|---|---|---|---|
| F1 | 2 600,3 m | 0 | 10:00 → 10:15 | 2 600 m, 600 | PASS |
| F2 | 3 × 1 000,4 m | 0 | 10:00 → 10:15 | **3 001 m, 675** | **3 000 m, 600 — ANO-EF-PAI-01** |
| F2b | 2 600,7 m | 0 | 10:00 → 10:15 | **2 601 m**, 600 | **2 600 m — ANO-EF-PAI-01** |
| F3 | 2 600,3 m | 240 s | 10:00 → 10:15 | 625 | **6 525 — ANO-EF-PAI-02** (= EF-TAR-04) |
| F4 | 2 600,3 m | 0 | **05:30 (nuit)** → 08:00 (jour) | 800 | PASS |
| F5 | 2 600,3 m | 0 | **21:00 (jour)** → 23:30 (nuit) | 600 | PASS |
| F6 | 1 point | — | — | refus 400 ou 422, EN_COURS | PASS |
| F7 | trace absente | — | — | refus 400 ou 422, EN_COURS | PASS |

F4 / F5 : heures où UTC et Douala sont du même côté de la limite jour / nuit, pour isoler la règle
« heure de démarrage » du défaut de fuseau EF-TAR-06. Résultat : règle respectée.
F6 / F7 : le CdC ne précise pas le code d'une trace invalide ; l'oracle exige un refus (400 ou 422)
et un état inchangé (ambiguïté transmise au lot 2).
Non testé (ambigu) : trace de 3 points dont un invalide (« au moins 2 points valides »).

## 3. Payer (EF-PAI-03 à 06)

| Id | Situation | Attendu | G03 |
|---|---|---|---|
| P1 | opérateur `WAVE`, `orange`, absent | 400, TERMINEE, 0 débit | PASS |
| P3 | `MTN` | 200, PAYEE | PASS |
| P2 | `ORANGE`, 600 | 200, PAYEE ; stats +1 / +600 / +90 / chf-1 +1 et +510 ; 1 débit de 600 ; chf-1 +1 course, disponible | PASS |
| P4a | 525 | commission **79** (78,75, exemple du CdC) | **78 — ANO-EF-PAI-05** |
| P4b | 600 | commission 90 | PASS |
| P4c | 750 | commission **113** (112,5 : moitié exacte au supérieur) | **112 — ANO-EF-PAI-05** |
| P4d | 800 (nuit) | commission 120 | PASS |
| P5 | passerelle en refus | 502, TERMINEE, `dernierPaiement` ECHEC, stats inchangées | PASS |
| P6 | passerelle en délai | 504, TERMINEE, `dernierPaiement` DELAI, stats inchangées | PASS |

P5 / P6 : contrat de la route seulement. Pannes en détail, invariant comptable et concurrence :
lot 5 (Princesse).

## 4. Noter (EF-NOT-01, 02)

| Situation | Attendu | G03 |
|---|---|---|
| notes 1, 5 ; commentaire de 280 caractères | 200 | PASS |
| notes 0, 6, 4,5, « 5 », absente ; commentaire de 281 | 400, puis une note valide passe encore | PASS |
| seconde notation | 409 | PASS |
| chf-1 (12 notes, total 55) + 2 notes de 1 → 57/14 ≈ 4,07 | encore attribué | PASS |
| chf-1 + 3 notes de 1 → 58/15 ≈ 3,87 | non éligible, attribution 409 | PASS |

La moyenne est testée de part et d'autre de 4,0. Robuste même si la note de la course de
démonstration était comptée en plus (62/15 ≈ 4,13 puis 63/16 ≈ 3,94).

## 5. Défauts révélés

**ANO-EF-PAI-01 — la distance facturée est tronquée, segment par segment.**
- F2 : 3 segments de 1 000,4 m → attendu 3 001 m (arrondi de 3 001,2), obtenu 3 000 m ; le montant
  passe de 675 à 600 FCFA (une tranche perdue).
- F2b : un segment de 2 600,7 m → attendu 2 601 m, obtenu 2 600 m.
- Lecture : chaque segment semble arrondi à l'entier inférieur avant l'addition (deux écarts au CdC :
  troncature au lieu d'arrondi, et arrondi intermédiaire).
- Technique : solution manufacturée (traces sur un méridien).
- Sévérité : moyenne (argent : sous-facturation d'une tranche dans certains cas).
- À coordonner avec le lot 5 (Princesse, « distance facturée ») : un seul rapport d'anomalie, qui
  cite les deux tests.

**ANO-EF-PAI-05 — la commission est tronquée au lieu d'être arrondie.**
- 525 FCFA → attendu 79 (exemple du CdC : 78,75 → 79), obtenu 78 ; 750 → attendu 113 (112,5, moitié
  exacte au supérieur), obtenu 112.
- Le chauffeur reçoit 1 FCFA de trop, la plateforme 1 FCFA de moins ; l'invariant
  Σ débits = Σ crédits + Σ commissions reste vrai (seule la répartition est fausse).
- Technique : valeurs limites de l'arrondi (parties décimales 0,75 et 0,5 ; 600 et 800 donnent des
  commissions entières et ne détectent rien).
- Sévérité : moyenne (argent, répétée sur chaque course).

**ANO-EF-PAI-02 (F3)** : même défaut que EF-TAR-04 (minutes d'attente), vu à travers l'API de fin de
course. Un seul rapport d'anomalie (EF-TAR-04) citant les deux tests.

## 6. Durée

≈ 20 s.
