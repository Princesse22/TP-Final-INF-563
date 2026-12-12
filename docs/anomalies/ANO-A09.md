# ANO-A09 : la distance facturée est tronquée segment par segment

| Rubrique | Contenu |
|---|---|
| Identifiant et titre | ANO-A09 : la distance facturée est tronquée segment par segment |
| Exigence violée | EF-PAI-01 |
| Environnement | Version G03 du kit, branche `andre/lots-3-4-9`, commit `9511a93` ; mode mémoire (`TEST_MODE=1`) ; fuseau du serveur de test : UTC (`TZ=UTC`, vitest.config.ts) ; Node 22, Vitest 3.2.7. Constatée les 5 et 7 décembre 2026. |
| Préconditions | Course démarrée à 10:00 (Douala), sans attente. |
| Étapes de reproduction | 1. `POST /api/courses/:id/terminer` avec une trace de 4 points sur un méridien, segments de 1 000,4 m.<br>2. Même chose avec un seul segment de 2 600,7 m. |
| Résultat attendu | 3 001 m (arrondi de 3 001,2) et 675 FCFA ; 2 601 m. |
| Résultat obtenu | 3 000 m et 600 FCFA ; 2 600 m. |
| Oracle et tolérance | Solution manufacturée : sur un méridien, la haversine vaut exactement R·Δφ (erreur des flottants < 10⁻⁶ m) ; égalité de `distanceM` et `montant` (Tol = 0). |
| Tests qui le démontrent | `tests/api/paiement-notation.api.test.ts` › `ANO-EF-PAI-01 F2`, `F2b`<br>`tests/unit/lot5-trace.test.ts` › `ANO-EF-PAI-01` |
| Sévérité / priorité | **Majeure / Moyenne**. Sous-facturation d'une tranche (75 FCFA) dès que la troncature fait passer sous une marche ; perte pour le chauffeur et la plateforme. |
| Technique qui l'a révélé | Solution manufacturée (traces de longueur connue), longueurs choisies pour isoler l'arrondi. |
| Hypothèse de cause | `src/domain/geo.ts`, `longueurTrace` : `Math.floor` sur chaque segment avant l'addition. À rapprocher des tests du lot 5 (Princesse) : un seul rapport. |
| Auteur, statut | André (G03) ; ouverte |

Reproduire : `npm run test:ano` (job séparé), ou le fichier de test cité avec `npx vitest run <fichier>`.
