# Lot 3 — Étape 13 : couverture de branches commentée

Auteur : André (G03). Énoncé, lot 3 : « Commentez votre couverture de branches. »

## 1. Mesure

Commande : `npx vitest run --coverage --coverage.reportOnFailure=true` (v8 ; périmètre configuré dans
`vitest.config.ts` : `src/domain/**` et `src/services/**`). Les tests `ANO-` sont gardés : ils échouent
mais exécutent des branches réelles ; les exclure sous-estimerait la couverture.
`reportOnFailure` est nécessaire : sans lui, Vitest n'écrit pas le rapport quand des tests échouent.

| Fichier | Instructions | Branches | Fonctions | Lignes | Lignes non couvertes |
|---|---|---|---|---|---|
| **Total** | 97,98 % | **92,59 %** | 100 % | 97,98 % | |
| domain (total) | 100 % | **97,16 %** | 100 % | 100 % | |
| constantes.ts | 100 % | 100 % | 100 % | 100 % | |
| geo.ts | 100 % | 100 % | 100 % | 100 % | |
| modeles.ts | 0 % | 0 % | 0 % | 0 % | (types seulement) |
| regles.ts | 100 % | 93,75 % | 100 % | 100 % | 28, 61 |
| tarif.ts | 100 % | 100 % | 100 % | 100 % | |
| temps.ts | 100 % | 100 % | 100 % | 100 % | |
| validation.ts | 100 % | 96,66 % | 100 % | 100 % | 21 |
| services (total) | 96,47 % | **89,63 %** | 100 % | 96,47 % | |
| services.ts | 96,47 % | 89,63 % | 100 % | 96,47 % | 79-80, 146-147, 163-165, 183-184 |

Mesure du 9 décembre, avant l'ajout du test CHF-05-I10 (§ 3).

## 2. Commentaire, branche par branche

| Où | Branche non couverte | Classement | Justification |
|---|---|---|---|
| `validation.ts` l. 21 | `plaque.length > 12` vrai | **Manque de test** → corrigé | Atteignable et spécifié (EF-CHF-05 : 12 caractères au plus). Test ajouté : CHF-05-I10, `LT 1234 ABCDE` (13 caractères) refusée. |
| `regles.ts` l. 28 | égalité de deux identifiants dans le tri (`… : 0`) | Inatteignable | Les identifiants de chauffeurs sont uniques. Même conclusion que pour les mutants équivalents (étape 8, § 4c). |
| `regles.ts` l. 61 | `secondesDepuisAcceptation ?? 0` avec une valeur absente | Inatteignable par l'API, non spécifié | Le délai n'est absent qu'en DEMANDEE, traité deux lignes plus haut ; le CdC ne définit pas ce cas pour la fonction. |
| `services.ts` l. 79-80 | erreur autre que « hors zone » pendant l'estimation | Défensive | `tarif` ne lève que `HorsZoneError` ; branche de sécurité sans comportement spécifié. |
| `services.ts` l. 146-147 | `démarrer` : « course modifiée entre-temps » (409) | Concurrence | Exige deux actions simultanées sur la même course. Relève des tests de concurrence (lot 5) et du modèle TLA+ (lot 9) ; non couverte ici. |
| `services.ts` l. 163-165 | fin de course dont la trace dépasse 30 km (422) | Atteignable, non spécifiée | Le CdC ne fixe le 422 que pour l'estimation (EF-TAR-08), pas pour la fin de course : un test inventerait son oracle (faux positif possible). Ambiguïté transmise au lot 2. |
| `services.ts` l. 183-184 | `annuler` : « course modifiée entre-temps » (409) | Concurrence | Comme l. 146-147. |
| `modeles.ts` | 0 % | Sans objet | Fichier de types (interfaces) : aucun code exécutable ; v8 l'affiche à 0 %. |

## 3. Action

- Test ajouté : `tests/unit/validation.test.ts` › CHF-05-I10 (conforme sur G03). Vérifié par mutation
  manuelle : il tue le mutant `if (plaque.length > 12) return true`, classé « non couvert » par
  Stryker (étape 8).
- Les autres branches non couvertes sont inatteignables, défensives, liées à la concurrence ou non
  spécifiées : les couvrir exigerait d'inventer un comportement attendu.

## 4. Doublures (rappel de l'énoncé : « vi.fn, vi.spyOn quand il en faut »)

Doublure utilisée : l'horloge (`vi.useFakeTimers`, `vi.setSystemTime`) pour la date d'inscription
(CHF-HOR-1) et l'expiration du jeton (EF-AUT-04). `vi.fn` et `vi.spyOn` n'ont pas été nécessaires :
le domaine est fait de fonctions pures (entrées → sortie), et les dépendances de l'API (dépôt,
passerelle, horloge de requête) sont déjà remplaçables par les points d'accès de test du kit
(dépôt en mémoire, `/api/test/passerelle`, en-tête `X-Test-Now`).

## 5. Couverture et mutation

La couverture dit quelles branches sont exécutées ; la mutation (85,15 %, étape 8) dit si les tests
verraient une erreur dans ces branches. Les deux convergent : les branches non couvertes ici
correspondent aux mutants « non couverts » ou « équivalents » de Stryker.
