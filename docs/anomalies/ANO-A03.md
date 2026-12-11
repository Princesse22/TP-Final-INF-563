# ANO-A03 : l'âge minimal de 21 ans est calculé sur l'année seule

| Rubrique | Contenu |
|---|---|
| Identifiant et titre | ANO-A03 : l'âge minimal de 21 ans est calculé sur l'année seule |
| Exigence violée | EF-CHF-06 (et ENF-HOR-01) |
| Environnement | Version G03 du kit, branche `andre/lots-3-4-9`, commit `9511a93` ; mode mémoire (`TEST_MODE=1`) ; fuseau du serveur de test : UTC (`TZ=UTC`, vitest.config.ts) ; Node 22, Vitest 3.2.7. Constatée les 5 et 7 décembre 2026. |
| Préconditions | Date d'inscription contrôlée par l'horloge de test. |
| Étapes de reproduction | 1. `validerChauffeur` avec `dateNaissance` = `2005-11-24`, date d'inscription `2026-11-23T09:00:00Z` (23/11/2026 à Douala).<br>2. `POST /api/chauffeurs` avec la même date de naissance et l'en-tête `X-Test-Now: 2026-11-23T22:59:59Z` (23:59:59 à Douala). |
| Résultat attendu | Refus (`dateNaissance`, 400) : le candidat a 20 ans. C'est l'exemple même du CdC. |
| Résultat obtenu | Accepté (aucune erreur, 201). |
| Oracle et tolérance | Ensemble des champs signalés ; statut et champs de `erreurs` (Tol = 0). |
| Tests qui le démontrent | `tests/unit/validation.test.ts` › `ANO-EF-CHF-06 CHF-06-A1` à `A3`<br>`tests/api/chauffeurs-admin.api.test.ts` › `ANO-EF-CHF-06 à 23:59:59 Douala le 23/11/2026 → 400` |
| Sévérité / priorité | **Majeure / Haute**. Exigence réglementaire : des chauffeurs de 20 ans (né en fin d'année) sont inscrits et transportent des passagers. |
| Technique qui l'a révélé | Valeurs limites autour du 21ᵉ anniversaire (veille, jour J, lendemain) et autour de minuit à Douala. |
| Hypothèse de cause | `src/domain/temps.ts`, `ageRevolu` renvoie la différence des années sans comparer mois et jour. |
| Auteur, statut | André (G03) ; ouverte |

Reproduire : `npm run test:ano` (job séparé), ou le fichier de test cité avec `npx vitest run <fichier>`.
