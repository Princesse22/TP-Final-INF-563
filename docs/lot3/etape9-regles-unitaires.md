# Lot 3 — Étape 9 : règles métier en unitaire (src/domain/regles.ts)

Auteur : André (G03). Référence unique : cahier des charges v1.0, § 1.2, § 2.5 à 2.8.

Fichier : `tests/unit/regles.test.ts` — 79 tests (72 conformes, 7 `ANO-`).

But : tester au plus près du code les règles déjà testées par l'API (lot 4), et couvrir les
fonctions de `regles.ts` qui n'avaient aucun test unitaire, avant le test de mutation (Stryker).

## 1. Cas

| Fonction | Cas | Source |
|---|---|---|
| `transitionAutorisee(action, état)` | 6 actions × 8 états = 48 cas, permis selon la table F5 | § 2.5 |
| `etatCible(action)` | attribuer → ACCEPTEE, arriver → ARRIVEE, démarrer → EN_COURS, terminer → TERMINEE, annuler → ANNULEE | § 2.5 |
| `decisionAnnulation(qui, état, s)` | R1 ; R2 à 0 et 119 s ; R3 à 120 et 121 s ; R4 à 0 et 600 s ; R5 en ACCEPTEE à 10 et 300 s, en ARRIVEE à 600 s | § 2.6 |
| `doitEtreSuspendu(n)` | 0 et 2 → non ; 3 → oui | R5 |
| `commission(m)` | 500 → 75, 525 → 79, 550 → 83, 600 → 90, 625 → 94, 675 → 101, 750 → 113, 800 → 120 | § 1.2, § 2.7 |
| `noteMoyenne(c)` | [] → aucune ; [5, 3] → 4 ; [4, 4, 4, 3] → 3,75 ; [5, 4, 5] → 14/3 ; notes de chf-1 → 55/12 | EF-NOT-02 |

Choix :
- `etatCible('payer')` non testé : PAIEMENT_EN_COURS ou PAYEE, le CdC ne tranche pas pour la fonction.
- `doitEtreSuspendu(4)` non testé : « suspendu à 3 » ne dit rien au-delà.
- `noteMoyenne` : premiers flottants du lot 3, tolérance relative 10⁻¹² ; liste vide : `null` ou
  `undefined` acceptés (représentation non fixée par le CdC).
- Commissions : 675 → 101 vérifie l'arrondi vers le bas (101,25) ; 550 et 750 la moitié exacte.

## 2. Méthode d'étiquetage

Les étiquettes avaient d'abord été écrites par anticipation (défauts connus par l'API). Elles ont
été retirées, le fichier exécuté sans étiquette, puis remises : les 7 échecs observés sont
exactement les 7 cas anticipés.

## 3. Résultats

- G03 : 72 conformes PASS, 7 `ANO-` FAIL.
- Référence réécrite depuis le CdC (hors dépôt) : 79 / 79 PASS. Aucun faux positif.

| Étiquette | Cas | Attendu | G03 | Déjà vu à l'API |
|---|---|---|---|---|
| ANO-EF-CYC-01 | `transitionAutorisee('demarrer', 'ANNULEE')` | false | true | cycle.api, ANNULEE × démarrer |
| ANO-F6-R4 | `decisionAnnulation('passager', 'ARRIVEE', 0)` | 300 | 0 | annulation.api A6 |
| ANO-F6-R4 | `decisionAnnulation('passager', 'ARRIVEE', 600)` | 300 | 200 | annulation.api A7 |
| ANO-EF-PAI-05 | `commission(525)` / 550 / 625 / 750 | 79 / 83 / 94 / 113 | 78 / 82 / 93 / 112 | paiement-notation.api P4a, P4c |

Apport pour les rapports d'anomalie : la cause est localisée dans `src/domain/regles.ts`
(table des transitions, décision d'annulation, calcul de la commission), et non dans les routes.
Pour la commission, les 4 cas à partie décimale sont tous arrondis vers le bas : troncature.
