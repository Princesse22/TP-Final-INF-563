# Rapport final — contribution d'André (lots 3, 4 et 9)

Groupe G03 (André, Princesse, Kevin). Version testée : kit `bendskin-go-G03`. Référence unique : cahier
des charges v1.0 (CdC). Détails de conception : `docs/lot3/`, `docs/lot4/`, `docs/lot9/` ; défauts :
`docs/anomalies/` ; usage de l'IA : `docs/journal-ia.md`.

## 1. Ce qui a été testé

| Lot | Objet | Techniques | Fichiers |
|---|---|---|---|
| 3 | Validation de l'inscription (F1, EF-AUT-01) | classes d'équivalence par type, valeurs limites à 3 valeurs, une seule classe invalide par cas | `tests/unit/validation.test.ts` |
| 3 | Tarif (F3, EF-TAR-03 à 07) | valeurs limites des marches, oracle indépendant en entiers, observation du détail contre le masquage par le minimum | `tests/unit/tarif.limites.test.ts` |
| 3 | Éligibilité et choix du chauffeur (F4) | **MC/DC** (6 cas pour 5 conditions), valeurs limites, solution manufacturée (positions sur un méridien) | `tests/unit/eligibilite.mcdc.test.ts` |
| 3 | Règles métier (F5 à F8) : transitions, annulation R1 à R5, commission, moyenne | tables de décision, valeurs limites de l'arrondi, tolérance relative 10⁻¹² sur les flottants | `tests/unit/regles.test.ts` |
| 3 | Qualité des tests unitaires | couverture de branches commentée, test de mutation (Stryker) avec analyse des survivants | `docs/lot3/etape8`, `etape13` |
| 4 | Les 16 points d'accès de l'API | statuts, contenu, droits d'accès ; matrice état × action (64 cases) ; injection de latence ; doublure d'horloge | `tests/api/*.api.test.ts`, `tests/helpers/courses.ts` |
| 4 | Assemblage réel | parcours complet par HTTP contre le serveur lancé avec MongoDB 7 (Docker) | `tests/integration/parcours.mongo.test.ts` |
| 4 | Contrat avec une future application mobile | Pact : 4 interactions côté consommateur, vérifiées côté fournisseur sur le serveur Docker | `tests/contrat/`, `pacts/` |
| 9 | Cycle de vie et paiement concurrent | TLA+ (3 propriétés), TLC sur 3 configurations, traces transformées en tests | `formel/`, `tests/api/tla-traces.api.test.ts` |

Principes suivis : chaque oracle est tiré du CdC, jamais du code ; un test qui révèle un défaut porte
le préfixe `ANO-` (job séparé) ; chaque résultat attendu a été confronté à une version de référence
réécrite depuis le CdC, hors dépôt, pour écarter les faux positifs ; un cas ambigu du CdC n'est pas
testé (liste transmise à la conception, lot 2).

## 2. Métriques

| Mesure | Valeur |
|---|---|
| Tests écrits (unitaires / API / intégration / contrat) | 271 / 235 / 1 / 5 = **512** |
| dont conformes (passent sur G03) | **459** |
| dont `ANO-` (révèlent un défaut, échouent sur G03) | **53** (35 unitaires, 18 API) |
| Faux positifs constatés | 0 (référence réécrite depuis le CdC pour les tests unitaires ; contre-épreuves pour les `ANO-` d'API, ex. appels sérialisés pour ANO-A12) |
| Couverture de branches (v8), `src/domain` / `src/services` / total | **97,16 %** / 89,63 % / **92,59 %** |
| Couverture des instructions, `src/domain` | 100 % |
| Score de mutation (Stryker), `src/domain`, tests unitaires sans `ANO-` | 82,43 % puis **85,15 %** après 9 tests ajoutés (objectif ≥ 80 %) |
| MC/DC sur EF-ATT-01 | 6 cas (n + 1) ; mutation manuelle : 9 mutants sur 10 tués, le survivant justifié |
| TLC | modèle conforme : 40 états, aucune erreur ; 2 variantes : violations trouvées en 3 et 11 états |
| Défauts distincts trouvés | **12** (5 critiques, 6 majeurs, 1 mineur) |

Lecture : la couverture dit quelles branches sont exécutées, la mutation dit si une erreur y serait
vue. Les branches non couvertes et les mutants survivants restants ont été classés un par un
(inatteignables, équivalents, défensifs, concurrence, non spécifiés, ou seulement tuables par un test
`ANO-` parce que le code est défectueux).

## 3. Défauts trouvés

| Rapport | Exigence | Défaut | Sévérité / priorité | Technique |
|---|---|---|---|---|
| ANO-A12 | EF-PAI-03 | **deux paiements simultanés débitent deux fois la course** | Critique / Haute | TLA+ (variante non atomique), trace transformée en test concurrent |
| ANO-A04 | EF-TAR-04 | minutes d'attente comptées en secondes : 6 525 FCFA au lieu de 625 | Critique / Haute | valeurs limites, détail du tarif |
| ANO-A06 | EF-CYC-01 | une course annulée peut démarrer | Critique / Haute | matrice état × action, TLA+ |
| ANO-A07 | EF-CYC-02 | tout utilisateur connecté lit la course d'un autre | Critique / Haute | contrôle d'accès systématique |
| ANO-A11 | EF-AUT-04 | le jeton n'expire jamais | Critique / Haute | doublure d'horloge |
| ANO-A01 | EF-CHF-01 | noms accentués refusés (exemples mêmes du CdC) | Majeure / Haute | classes par type |
| ANO-A03 | EF-CHF-06 | âge de 21 ans calculé sur l'année seule | Majeure / Haute | valeurs limites, minuit à Douala |
| ANO-A05 | EF-TAR-06 | majoration de nuit à l'heure du serveur, pas de Douala | Majeure / Haute | valeurs limites, serveur en UTC |
| ANO-A02 | EF-CHF-02 | téléphone à 8 chiffres accepté | Majeure / Moyenne | valeurs limites |
| ANO-A08 | F6, R4 | annulation en ARRIVEE : 300 FCFA non facturés | Majeure / Moyenne | table de décision |
| ANO-A09 | EF-PAI-01 | distance facturée tronquée segment par segment | Majeure / Moyenne | solution manufacturée |
| ANO-A10 | EF-PAI-05 | commission tronquée au lieu d'arrondie | Mineure / Moyenne | valeurs limites de l'arrondi |

Observations transmises au lot 8 (sécurité) : mots de passe et téléphones en clair dans le journal
applicatif (ENF-CONF-01) ; secret des jetons écrit en dur (ENF-SEC-02).

Le défaut le plus grave (ANO-A12) n'avait pas été vu par les tests séquentiels : le test
« PAIEMENT_EN_COURS × payer » passait, car la seconde demande arrivait après le changement d'état.
C'est la variante non atomique du modèle TLA+ qui a fourni l'entrelacement exact (deux lectures avant
toute écriture), rejoué ensuite sur l'API.

## 4. Risques qui restent

1. **Concurrence au-delà du paiement.** Les branches « course modifiée entre-temps » de `démarrer` et
   `annuler` (`services.ts`) ne sont pas couvertes ; vu ANO-A12, d'autres courses critiques entre
   actions simultanées sont plausibles (relève aussi du lot 5).
2. **Défauts masqués.** Une correction peut en révéler d'autres : par exemple, la règle R1 n'est
   vérifiable qu'une fois R4 corrigée (mutant masqué, étape 8) ; les tests `ANO-` devront être
   rejoués après chaque correction.
3. **Dépendance au fuseau du serveur.** ANO-A05 est invisible sur une machine réglée sur Douala (constaté
   pendant le test de mutation) : en production, le résultat dépend de l'hébergement.
4. **Cas ambigus du CdC non testés** (risque d'oracle inventé) : nom en NFD, espace insécable,
   apostrophe typographique, 29 février, distance limite de 30 km (brute ou estimée), « pile 3 000 m »,
   état d'arrivée de `payer`, code d'une trace invalide, comportement d'une fin de course de plus de 30 km.
5. **Tests dépendant du temps** (PAIEMENT_EN_COURS, paiements simultanés) : marges élargies (latence
   100 ms pour un délai de 200 ms, interrogation de l'état) mais sensibles à une machine très chargée.

## 5. Limites de la campagne

- **Assemblage réel minimal** : un seul parcours nominal contre MongoDB ; les défauts connus n'ont pas
  été rejoués contre MongoDB, et la plupart des tests d'API tournent en mémoire (outil du kit).
- **Contrat Pact limité aux deux routes exigées** : il vérifie la forme des réponses, pas les valeurs
  ni les droits d'accès au-delà de ses 4 interactions.
- **Modèle TLA+ abstrait** : une course, deux demandes, pas d'acteurs ni de montants. Il prouve la
  règle de conception, pas le code ; ce sont les tests issus des traces qui vérifient le code.
- **Stryker sur les tests unitaires seulement** (les tests d'API, trop lents par mutant, sont exclus) ;
  une partie des survivants sont des mutants statiques que l'outil n'active pas.
- **Méthode** : une partie des vérifications initiales a été faite avec un exécuteur de remplacement
  (sans Vitest), puis confirmée par Vitest ; le journal IA a d'abord été reconstitué, puis tenu au fil
  des étapes à partir du 9 décembre. Plusieurs erreurs de l'outil d'IA ont été repérées et corrigées
  (voir `docs/journal-ia.md`).

## Annexe — lignes de la matrice de traçabilité (modèle de l'annexe B)

| Exigence | Risque | Technique | Tests | Résultat | Anomalie |
|---|---|---|---|---|---|
| EF-CHF-01 | inscription impossible | classes par type | validation.test.ts › EF-CHF-01 ; chauffeurs-admin.api › ANO-EF-CHF-01 | Échec | ANO-A01 |
| EF-CHF-02 | numéro de paiement faux | valeurs limites | validation.test.ts › EF-CHF-02 | Échec | ANO-A02 |
| EF-CHF-03 à 05, 07, 08 | données invalides acceptées | classes et limites | validation.test.ts | Succès | aucune |
| EF-CHF-06 | chauffeur trop jeune | valeurs limites, heure de Douala | validation.test.ts › EF-CHF-06 ; chauffeurs-admin.api | Échec | ANO-A03 |
| EF-CHF-09 à 11 | erreurs mal signalées, doublons | API | validation.test.ts › EF-CHF-09 ; chauffeurs-admin.api | Succès | aucune |
| EF-AUT-01 à 03 | accès non autorisé | API, intrus systématiques | auth-estimation.api ; cycle.api › EF-AUT-03 | Échec (nom accentué) | ANO-A01 |
| EF-AUT-04 | jeton volé réutilisable | doublure d'horloge | auth-estimation.api › EF-AUT-04 | Échec | ANO-A11 |
| EF-TAR-02, 08, 09 | estimation fausse | solution manufacturée, API | auth-estimation.api › EF-TAR-02, 08, 09 | Succès | aucune |
| EF-TAR-03, 05, 07 | montant faux | valeurs limites | tarif.limites › A, D, E | Succès (hors attente / nuit) | aucune |
| EF-TAR-04 | surfacturation | valeurs limites | tarif.limites › B ; paiement-notation › F3 | Échec | ANO-A04 |
| EF-TAR-06 | majoration fausse | limites à l'heure de Douala | tarif.limites › C | Échec | ANO-A05 |
| EF-ATT-01, 02 | mauvais chauffeur attribué | MC/DC, limites | eligibilite.mcdc | Succès | aucune |
| EF-ATT-03, 04 | course bloquée, chauffeur pris deux fois | API | cycle.api ; annulation.api › S1 | Succès | aucune |
| EF-CYC-01 | course annulée relancée | matrice état × action, TLA+ | cycle.api ; regles.test ; tla-traces.api | Échec | ANO-A06 |
| EF-CYC-02 | fuite de données | contrôle d'accès | cycle.api › EF-CYC-02 | Échec | ANO-A07 |
| F6 (R1 à R5) | frais d'annulation faux | table de décision, limites 120 s | annulation.api ; regles.test › F6 | Échec (R4) | ANO-A08 |
| EF-PAI-01 | distance facturée fausse | solution manufacturée | paiement-notation › F2, F2b | Échec | ANO-A09 |
| EF-PAI-03 | **double débit** | test concurrent, TLA+ | tla-traces.api › EF-PAI-03 ; cycle.api › PAIEMENT_EN_COURS | Échec | ANO-A12 |
| EF-PAI-05 | répartition fausse | limites de l'arrondi | paiement-notation › P4 ; regles.test › commission | Échec | ANO-A10 |
| EF-PAI-06 | paiement bloqué | injection de fautes, TLA+ (vivacité) | paiement-notation › EF-PAI-06 ; formel/BendSkin.cfg | Succès | aucune |
| EF-NOT-01, 02 | notation faussée | limites, effet sur l'éligibilité | paiement-notation › EF-NOT | Succès | aucune |
| EF-ADM-01, 02 | back-office faux ou ouvert | API | chauffeurs-admin.api › EF-ADM | Succès | aucune |
| Assemblage (lot 4) | pièces incompatibles | intégration MongoDB | integration/parcours.mongo | Succès | aucune |
| Contrat mobile (lot 4) | rupture du client mobile | Pact | contrat/*.pact.test.ts | Succès | aucune |
