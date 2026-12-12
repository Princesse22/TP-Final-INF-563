# Rapport de test final — BendSkin Go, groupe G03

Groupe G03 : André, Princesse, Kevin (Jovanny). Version testée : kit `bendskin-go-G03`, `src/`
identique au commit initial `4c20dcf`. Référence unique : cahier des charges v1.0 (CdC).
Rapport arrêté le 12/12/2026.

Documents liés : plan de test et matrice des risques (`tests/docs/lot1-*.md`), conception
(`tests/docs/lot2-conception.md`), fiches par lot (`docs/lot3/` à `docs/lot10/`,
`tests/docs/lot5-verification-calculs.md`), rapports d'anomalie (`docs/anomalies/`), matrice de
traçabilité (`docs/matrice-tracabilite.md`), journal de l'IA (`docs/journal-ia.md`). Le détail des
lots 3, 4 et 9 est dans `docs/rapport-final/contribution-andre.md`.

## 1. Ce qui a été testé

| Lot | Membre | Objet | Techniques principales |
|---|---|---|---|
| 1 | Princesse | 21 risques produit cotés (probabilité × impact), plan de test court (ISO/IEC/IEEE 29119-3) | analyse de risques |
| 2 | Princesse | Conception de F1, F3, F4, F5, F6 | classes d'équivalence, valeurs limites, tables de décision, diagramme d'états (56 couples état × action) |
| 3 | André | `src/domain` : validation, tarif, éligibilité, règles métier | tests paramétrés, MC/DC (6 cas pour 5 conditions), couverture de branches, mutation (Stryker) |
| 4 | André | Les 16 routes de l'API, un parcours contre MongoDB, contrat Pact | tests d'API (statuts, contenu, droits), intégration, contrat consommateur et fournisseur |
| 5 | Princesse | Distance GPS, distance facturée, unités, pannes et concurrence du paiement | propriétés sur 2 000 points, test différentiel, solution manufacturée, analyse dimensionnelle, injection de fautes |
| 6 | Kevin | 5 parcours de bout en bout, trois rôles | Playwright, page objects, saisies hostiles |
| 7 | Kevin | ENF-PERF-01 à 03, EF-ADM-03 | k6 avec seuils, 10 001 courses payées dans MongoDB, endurance de 30 min, instantanés mémoire, profil CPU (flame graph) |
| 8 | Kevin | Sécurité et loi n° 2024/017 | DFD et STRIDE, ESLint, Semgrep, npm audit, Trivy, ZAP (passif et actif), tests T1 à T5, fuzzing (T6) |
| 9 | André | Cycle de vie et paiement concurrent | TLA+ (2 sûretés, 1 vivacité), TLC sur 3 configurations, traces transformées en tests |
| 10 | Kevin | Pipeline GitHub Actions | types, tests, couverture, mutation, analyses statiques et des dépendances, build, e2e ; job `ANO-` séparé et non bloquant |
| 11 | tous | Rapports d'anomalie, matrice de traçabilité, ce rapport | annexes A et B |

Principes communs : chaque oracle vient du CdC, jamais du code ; un test qui révèle un défaut porte le
préfixe `ANO-` et reste en échec ; `src/` n'est jamais modifié ; chaque test `ANO-` a été confronté à
une version corrigée hors du dépôt pour écarter les faux positifs.

## 2. Métriques

| Mesure | Valeur | Source |
|---|---|---|
| Tests Vitest (`tests/` hors e2e et perf) | **555** : 486 réussis, **67 `ANO-` en échec**, 2 ignorés (intégration et vérification Pact fournisseur, sans serveur), **0 test conforme en échec** | exécution du 12/12, Docker, Node 22.23.5, Vitest 4.1.12 |
| Mêmes tests avec les versions d'origine du kit (Vitest 3.2.7, `mongodb` 6.22) | résultats identiques ; les tests Pact sont ignorés si Pact n'est pas installé | 12/12, `docs/lot8/etape3-analyses.md` |
| Tests de bout en bout | 14 : 10 conformes, 4 `ANO-` | `docs/lot6/etape3-parcours.md` |
| Scénarios de performance | S1 à S6 ; 3 tests `ANO-` | `docs/lot7/` |
| Tests de sécurité | T1 à T6, 10 cas : 3 `ANO-` en échec | `docs/lot8/etape4-tests-securite.md` |
| Couverture (v8, `src/domain` et `src/services`, tests conformes) | 95,94 % instructions, 91,23 % branches, 100 % fonctions, 97,84 % lignes | `docs/lot10/etape0-pipeline.md` |
| Score de mutation (Stryker, `src/domain`, tests unitaires sans `ANO-`) | **87,38 %** (353 tués, 47 survivants, 4 non couverts) ; seuil bloquant 80 % | 12/12, Docker |
| TLC | modèle conforme : 40 états, aucune erreur ; 2 variantes : violations en 3 et 11 états | `docs/lot9/etape10-tla.md` |
| Faux positifs constatés | 0 sur les copies corrigées (lots 3 et 4 : référence réécrite depuis le CdC ; lots 6, 7 et 8 : copie corrigée) | fiches des lots |
| Défauts distincts | **19** : 9 critiques, 8 majeurs, 2 mineurs | `docs/anomalies/README.md` |

Lecture : la couverture dit quelles branches sont exécutées ; la mutation dit si une erreur y serait
vue. Les survivants ont été classés un par un au lot 3 (`docs/lot3/etape8-stryker-analyse.md`).

## 3. Défauts trouvés

| Rapport | Exigence | Défaut | Sévérité / priorité | Révélé par |
|---|---|---|---|---|
| ANO-A12 | EF-PAI-03 | deux paiements simultanés débitent deux fois la course | Critique / Haute | TLA+, test concurrent |
| ANO-A04 | EF-TAR-04 | minutes d'attente comptées en secondes (6 525 FCFA au lieu de 625) | Critique / Haute | valeurs limites |
| ANO-A06 | EF-CYC-01 | une course annulée peut démarrer | Critique / Haute | transitions d'états, TLA+ |
| ANO-A07 | EF-CYC-02, ENF-SEC-01 | tout utilisateur connecté lit la course d'un autre | Critique / Haute | contrôle d'accès, e2e |
| ANO-A11 | EF-AUT-04 | le jeton n'expire jamais | Critique / Haute | doublure d'horloge |
| ANO-K01 | EF-NOT-03, ENF-SEC-03 | XSS stockée dans les avis de la page publique du chauffeur | Critique / Haute | e2e, test d'injection |
| ANO-K03 | ENF-PERF-03 | cache des estimations non borné : mémoire croissante | Critique / Haute | endurance, instantanés |
| ANO-K04 | ENF-SEC-02 | secret des jetons écrit dans le code | Critique / Haute | STRIDE, test des jetons |
| ANO-K05 | ENF-CONF-01 | téléphone complet et mot de passe en clair dans le journal | Critique / Haute | STRIDE, valeurs témoins |
| ANO-A01 | EF-CHF-01, EF-AUT-01 | noms accentués refusés | Majeure / Haute | classes par type |
| ANO-A03 | EF-CHF-06 | âge de 21 ans calculé sur l'année seule | Majeure / Haute | valeurs limites |
| ANO-A05 | EF-TAR-06, ENF-HOR-01 | majoration de nuit à l'heure du serveur | Majeure / Haute | limites, serveur en UTC |
| ANO-A02 | EF-CHF-02 | téléphone à 8 chiffres accepté | Majeure / Moyenne | valeurs limites |
| ANO-A08 | F6, R4 | annulation en ARRIVEE : 300 FCFA non facturés | Majeure / Moyenne | table de décision ; ESLint en indique la cause |
| ANO-A09 | EF-PAI-01 | distance facturée tronquée segment par segment | Majeure / Moyenne | solution manufacturée |
| ANO-K02 | EF-ADM-03, ENF-PERF-02 | une lecture de chauffeur par course payée : statistiques à plus de 1,4 s | Majeure / Moyenne | k6, mesure en base, profil CPU |
| ANO-K06 | ENF-SEC-04 | dépendances livrées vulnérables (`mongodb` critique, `postcss` élevée) | Majeure / Moyenne | npm audit, Trivy |
| ANO-A10 | EF-PAI-05 | commission tronquée au lieu d'arrondie | Mineure / Moyenne | valeurs limites de l'arrondi |
| ANO-P01 | EF-TAR-01 | la distance d'un point à lui-même n'est pas toujours nulle (formule non haversine) | Mineure / Moyenne | propriétés, test différentiel |

Ce qui compte pour la mesure automatique : 16 de ces défauts sont démontrés par un test Vitest. ANO-K02
et ANO-K03 le sont par k6 et des scripts de mesure, ANO-K06 par les outils d'analyse des dépendances.

Deux résultats montrent l'intérêt de croiser les techniques. ANO-A12 n'avait pas été vu par les tests
séquentiels : c'est la variante non atomique du modèle TLA+ qui a fourni l'entrelacement, rejoué
ensuite sur l'API. La cause d'ANO-K02 a été mesurée par le profil CPU : 87 à 91 % de l'appel passent
dans 10 001 lectures successives.

## 4. Critères de sortie du plan de test

| Critère (lot 1, § 3.5) | État |
|---|---|
| Chaque exigence reliée à au moins un test | atteint : 54 sur 54 ; EF-PAI-04 seulement en partie (délai réduit à 200 ms en test) |
| Risques de criticité ≥ 6 couverts par deux techniques | atteint, sauf R9 (journal) : un test automatisé, précédé de STRIDE |
| Mutation ≥ 80 %, survivants tués ou justifiés | score atteint (87,38 %) ; survivants analysés au lot 3 à 85,15 %, pas réanalysés après la mesure du 12/12 |
| Aucun faux positif connu, chaque `ANO-` relu par un second membre | aucun faux positif sur les copies corrigées ; la relecture croisée n'est pas tracée pour tous les tests |
| Chaque défaut démontré a un rapport | atteint : 19 rapports |
| Pipeline vert hors job `ANO-` | contrôles validés localement le 12/12 (ESLint, Stryker) ; exécution complète sur GitHub Actions à confirmer |

## 5. Risques qui restent

1. **Concurrence au-delà du paiement** : les entrelacements de `démarrer` et `annuler` ne sont pas
   couverts ; vu ANO-A12, d'autres courses critiques sont plausibles.
2. **Défauts masqués** : une correction peut en révéler d'autres (la règle R1 de F6 n'est vérifiable
   qu'après correction de R4) ; les tests `ANO-` sont à rejouer après chaque correction.
3. **Dépendance au fuseau du serveur** : ANO-A05 est invisible sur une machine réglée sur Douala.
4. **Sécurité dynamique partielle** : ZAP passif et actif, sans jeton puis avec jetons (lot 8,
   étape 6), ne remonte aucune injection ni XSS ; seuls des en-têtes de durcissement non exigés
   manquent. ZAP ne rejoue pas de parcours complet : la XSS stockée (ANO-K01) et la clé de
   signature (ANO-K04) ne sont établies que par les tests T1, T3 et E2E.
5. **Conformité à la loi n° 2024/017** vérifiée seulement sur les journaux et le contrôle d'accès ;
   conservation, base légale et droits des personnes ne sont pas évalués.
6. **Dépendances** : le dépôt a mis à jour `mongodb` et `postcss` (commit `309aa52`), ce qui rend le
   pipeline vert ; l'application telle que livrée reste concernée par ANO-K06.
7. **Cas ambigus du CdC non testés**, pour ne pas inventer d'oracle : nom en NFD, espace insécable,
   29 février, « pile 3 000 m », fin de course de plus de 30 km, etc.

## 6. Limites de la campagne

- **Mesure automatique** : seuls les tests Vitest comptent ; trois défauts (K02, K03, K06) n'y
  apparaissent pas. Si l'évaluation utilisait la configuration Vitest d'origine (`tests/unit` et
  `tests/api` seulement), les tests de `tests/securite/` ne seraient pas exécutés.
- **Performance** mesurée sur une seule machine (Docker sur un portable, mémoire d'échange sollicitée) ;
  endurance limitée aux 30 min exigées ; un seul point d'accès profilé.
- **Bout en bout** sur Chromium seulement ; les captures DevTools prévues au lot 7 sont à verser.
- **Assemblage réel minimal** : un parcours nominal contre MongoDB ; la plupart des tests d'API
  tournent en mémoire.
- **Pact** limité aux deux routes exigées et à la forme des réponses.
- **Modèle TLA+ abstrait** : une course, deux demandes ; il prouve la règle de conception, pas le code.
- **Stryker** sur les tests unitaires seulement (les tests d'API sont trop lents par mutant).
- **Règle d'usage** : T3 rend un composant de `src/app` (`Commentaires`), au-delà de ce que le § 6 de
  l'énoncé autorise (exports de `src/domain`, routes, helpers). Choix assumé au lot 8 (A1), avec un
  risque de faux positif si ce composant change. T5 lit désormais le journal par la route de test du
  kit (12/12).
- **Méthode** : une partie du journal de l'IA a été reconstituée après coup ; plusieurs erreurs de
  l'outil ont été repérées et corrigées (voir `docs/journal-ia.md`).
