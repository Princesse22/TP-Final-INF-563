# ANO-P01 : la distance d'un point à lui-même n'est pas toujours nulle

| Rubrique | Contenu |
|---|---|
| Identifiant et titre | ANO-P01 : la distance d'un point à lui-même n'est pas toujours nulle |
| Exigence violée | EF-TAR-01 |
| Environnement | Version G03, dépôt en mémoire (`TEST_MODE=1`), `TZ=UTC`, Vitest 4.1.12 |
| Préconditions | Aucune ; points générés de façon reproductible avec une graine fixe |
| Étapes de reproduction | 1. Lancer `npm run test:ano -- tests/unit/lot5-distance-proprietes.test.ts tests/unit/lot5-distance-differentiel.test.ts`.<br>2. Mesurer `distance(A, A)` sur 2 000 points du globe, puis comparer 2 000 couples de points séparés de 1 à 100 m à Douala à une formule de référence indépendante. |
| Résultat attendu | `d(A, A) = 0` pour tout point ; sur les petites distances, écart inférieur à la tolérance définie par le test différentiel. |
| Résultat obtenu | 436 distances sur 2 000 sont non nulles, jusqu'à 0,134 m. Pour les petits segments, 1 972 couples sur 2 000 dépassent la tolérance ; l'écart maximal mesuré est de 0,003364 m. |
| Oracle et tolérance | Propriété d'identité de la distance ; formule de haversine réécrite depuis le cahier des charges et vérifiée sur 1° de latitude. Tolérance différentielle : `10⁻⁶ m + 10⁻⁹ × d`. |
| Tests qui le démontrent | `tests/unit/lot5-distance-proprietes.test.ts` › `ANO-EF-TAR-01` ; `tests/unit/lot5-distance-differentiel.test.ts` › `ANO-EF-TAR-01` |
| Sévérité / priorité | **Mineure / Moyenne**. Les écarts mesurés sont faibles, mais l'identité de la distance échoue et les calculs près de zéro ne respectent pas l'oracle différentiel. |
| Technique qui l'a révélé | Test par propriétés et test différentiel sur des points reproductibles. |
| Hypothèse de cause | `src/domain/geo.ts`, `distance` utilise `acos` de la loi des cosinus. Aux petits angles, les erreurs d'arrondi sur le produit scalaire sont amplifiées par `acos`. |
| Auteur, statut | Princesse (G03) ; ouverte |
