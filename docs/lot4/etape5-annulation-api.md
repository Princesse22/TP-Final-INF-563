# Lot 4 — Étape 5 : API, annulation d'une course (F6)

Auteur : André (G03). Référence unique : cahier des charges v1.0, § 2.6 (table de décision R1 à R5).

Fichier : `tests/api/annulation.api.test.ts` — 13 tests (11 conformes, 2 `ANO-`). Réutilise
`tests/helpers/courses.ts` (étape 4).

## 1. Table de décision du CdC

| Règle | Annulée par | État | Délai depuis l'acceptation | Frais passager | Effet chauffeur |
|---|---|---|---|---|---|
| R1 | passager | DEMANDEE | sans objet | 0 | aucun |
| R2 | passager | ACCEPTEE | < 120 s | 0 | redevient disponible |
| R3 | passager | ACCEPTEE | ≥ 120 s | 200 | redevient disponible |
| R4 | passager | ARRIVEE | quelconque | 300 | redevient disponible |
| R5 | chauffeur | ACCEPTEE ou ARRIVEE | quelconque | 0 | +1 avertissement ; suspendu à 3 ; sinon redevient disponible |

## 2. Modèle de test et observation

- DE : course amenée dans un état (acceptation à T0 = 2026-11-23T09:00:00Z), qui annule, à
  T0 + délai (horloge de test `X-Test-Now`).
- g : `POST /api/courses/:id/annuler`.
- RA : { statut 200, état ANNULEE, `fraisAnnulation`, chf-1 disponible }.
- N : égalité de l'objet ; Tol = 0 (FCFA entiers).

Observation **par l'API seulement** (règle de l'énoncé) : le profil public
`GET /api/chauffeurs/:id` expose `disponible`, pas le nombre d'avertissements. Donc :
- « redevient disponible » ⇒ `disponible: true` après l'annulation ;
- « suspendu à 3 avertissements » ⇒ `disponible: false` **et** plus attribuable.

Précondition des cas avec chauffeur : avant l'annulation, chf-1 doit être `disponible: false`
(EF-ATT-04) ; sinon « redevient disponible » ne prouverait rien.

Non vérifié : `annuleePar`. Le champ existe dans les données mais le CdC ne le nomme pas (il nomme
`fraisAnnulation`) : le vérifier serait tester le code, pas la spécification.

## 3. Cas unitaires

| Id | Règle | Qui | État | Délai | Frais attendus | Résultat G03 |
|---|---|---|---|---|---|---|
| A1 | R1 | passager | DEMANDEE | — | 0 | PASS |
| A2 | R2 | passager | ACCEPTEE | +0 s | 0 | PASS |
| A3 | R2 | passager | ACCEPTEE | +119 s | 0 | PASS |
| A4 | R3 | passager | ACCEPTEE | +120 s | 200 | PASS |
| A5 | R3 | passager | ACCEPTEE | +121 s | 200 | PASS |
| A6 | R4 | passager | ARRIVEE | +0 s | 300 | **0 — ANO-F6-R4** |
| A7 | R4 | passager | ARRIVEE | +600 s | 300 | **200 — ANO-F6-R4** |
| A8 | R5 | chauffeur | ACCEPTEE | +10 s | 0 | PASS |
| A9 | R5 | chauffeur | ACCEPTEE | +300 s | 0 (pas 200) | PASS |
| A10 | R5 | chauffeur | ARRIVEE | +600 s | 0 (pas 300) | PASS |

A3, A4, A5 : valeurs limites à 3 valeurs autour de 120 s (« < 120 » gratuit, « ≥ 120 » payant).
A9, A10 : départagent les règles (un code qui ignorerait l'auteur de l'annulation facturerait).

## 4. Séquences (R5, avertissements et suspension)

| Id | Scénario | Attendu | Résultat G03 |
|---|---|---|---|
| S1 | chf-1 annule 3 fois en ACCEPTEE | disponible après 1 et 2 ; non disponible après 3 ; attribution suivante 409, course DEMANDEE (EF-ATT-03) | PASS |
| S2 | 2 annulations en ACCEPTEE + 1 en ARRIVEE | suspendu (les deux états comptent) | PASS |
| S3 | le passager annule 3 fois | chf-1 reste disponible et est de nouveau attribué | PASS |

Justification du 409 de S1 (calculé, pas supposé) : depuis le départ (4,0511 ; 9,7679), chf-2 a
une moyenne de 3,27 et 11 courses, chf-3 est à 7 562 m, chf-4 à 3 741 m : aucun n'est éligible.

## 5. Défaut révélé

**ANO-F6-R4 — l'annulation par le passager en ARRIVEE n'applique pas les frais de 300 FCFA.**
- Étapes : course de pas-1 attribuée à chf-1 (T0), chf-1 « arrive » (T0), pas-1 annule à T0 (A6)
  puis, sur une autre course, à T0 + 600 s (A7).
- Attendu : `fraisAnnulation` = 300 dans les deux cas (R4, délai quelconque).
- Obtenu : 0 à +0 s, 200 à +600 s, c'est-à-dire les frais de R2 / R3.
- Lecture : l'état ARRIVEE est traité comme ACCEPTEE pour le calcul des frais. Les deux cas, placés
  de part et d'autre de 120 s, rendent cette confusion visible.
- Technique : table de décision + valeurs limites.
- Sévérité : moyenne (argent : manque à gagner de 100 à 300 FCFA par annulation tardive ; pas de
  débit automatique dans cette version).

## 6. Durée

≈ 15 s (chaque séquence crée et fait vivre 3 ou 4 courses).
