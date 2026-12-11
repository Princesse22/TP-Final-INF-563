# ANO-A08 : annulation par le passager en ARRIVEE : frais de 300 FCFA non appliqués

| Rubrique | Contenu |
|---|---|
| Identifiant et titre | ANO-A08 : annulation par le passager en ARRIVEE : frais de 300 FCFA non appliqués |
| Exigence violée | F6, règle R4 |
| Environnement | Version G03 du kit, branche `andre/lots-3-4-9`, commit `9511a93` ; mode mémoire (`TEST_MODE=1`) ; fuseau du serveur de test : UTC (`TZ=UTC`, vitest.config.ts) ; Node 22, Vitest 3.2.7. Constatée les 5 et 7 décembre 2026. |
| Préconditions | Course attribuée à T0 (09:00Z), chauffeur arrivé à T0. |
| Étapes de reproduction | 1. Le passager annule à T0 (`X-Test-Now` = T0).<br>2. Sur une autre course, le passager annule à T0 + 600 s.<br>3. En unitaire : `decisionAnnulation('passager', 'ARRIVEE', 0)` et `(…, 600)`. |
| Résultat attendu | `fraisAnnulation` = 300 dans les deux cas (R4 : délai quelconque). |
| Résultat obtenu | 0 à +0 s, 200 à +600 s (frais de R2 / R3). |
| Oracle et tolérance | { statut, état, fraisAnnulation, chauffeur disponible } (Tol = 0). |
| Tests qui le démontrent | `tests/api/annulation.api.test.ts` › `ANO-F6-R4 A6`, `A7`<br>`tests/unit/regles.test.ts` › `ANO-F6-R4 R4a`, `R4b` |
| Sévérité / priorité | **Majeure / Moyenne**. Manque à gagner de 100 à 300 FCFA par annulation tardive ; incitation à annuler au dernier moment. |
| Technique qui l'a révélé | Table de décision R1 à R5, cas placés de part et d'autre de 120 s. |
| Hypothèse de cause | `src/domain/regles.ts`, `decisionAnnulation` traite ARRIVEE comme ACCEPTEE. |
| Auteur, statut | André (G03) ; ouverte |

Reproduire : `npm run test:ano` (job séparé), ou le fichier de test cité avec `npx vitest run <fichier>`.
