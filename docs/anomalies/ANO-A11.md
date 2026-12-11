# ANO-A11 : le jeton d'authentification n'expire jamais

| Rubrique | Contenu |
|---|---|
| Identifiant et titre | ANO-A11 : le jeton d'authentification n'expire jamais |
| Exigence violée | EF-AUT-04 |
| Environnement | Version G03 du kit, branche `andre/lots-3-4-9`, commit `9511a93` ; mode mémoire (`TEST_MODE=1`) ; fuseau du serveur de test : UTC (`TZ=UTC`, vitest.config.ts) ; Node 22, Vitest 3.2.7. Constatée les 5 et 7 décembre 2026. |
| Préconditions | Connexion de pas-1 à 10:00 (Douala). |
| Étapes de reproduction | 1. Horloge système et en-tête `X-Test-Now` placés à 12:00:01 (Douala) ; `GET /api/courses/crs-demo-1` avec le jeton émis à 10:00. |
| Résultat attendu | 401 : le jeton expire 2 heures après son émission. |
| Résultat obtenu | 200 : le jeton est toujours accepté. |
| Oracle et tolérance | Statut HTTP exact ; témoin à 11:59:59 → 200 (conforme). |
| Tests qui le démontrent | `tests/api/auth-estimation.api.test.ts` › `ANO-EF-AUT-04 jeton émis à 10:00, utilisé à 12:00:01` |
| Sévérité / priorité | **Critique / Haute**. Un jeton volé ou divulgué donne un accès illimité dans le temps au compte (passager, chauffeur ou administrateur). |
| Technique qui l'a révélé | Doublure de l'horloge (`vi.setSystemTime`), valeurs limites autour de 2 h. |
| Hypothèse de cause | `src/infra/auth.ts` : jeton émis sans date d'expiration. Le défaut a été vu en lisant ce fichier avant le test (voir docs/lot4/etape7) ; le secret y est aussi écrit en dur (ENF-SEC-02, transmis au lot 8). |
| Auteur, statut | André (G03) ; ouverte |

Reproduire : `npm run test:ano` (job séparé), ou le fichier de test cité avec `npx vitest run <fichier>`.
