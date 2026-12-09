# ANO-A06 : une course annulée peut être démarrée

| Rubrique | Contenu |
|---|---|
| Identifiant et titre | ANO-A06 : une course annulée peut être démarrée |
| Exigence violée | EF-CYC-01 (F5, état final ANNULEE) |
| Environnement | Version G03 du kit, branche `andre/lots-3-4-9`, commit `9511a93` ; mode mémoire (`TEST_MODE=1`) ; fuseau du serveur de test : UTC (`TZ=UTC`, vitest.config.ts) ; Node 22, Vitest 3.2.7. Constatée les 5 et 7 décembre 2026. |
| Préconditions | Course de pas-1 attribuée à chf-1, puis annulée par le passager (état ANNULEE). |
| Étapes de reproduction | 1. Le chauffeur assigné appelle `POST /api/courses/:id/demarrer` avec son jeton.<br>2. En unitaire : `transitionAutorisee('demarrer', 'ANNULEE')`. |
| Résultat attendu | 409, la course reste ANNULEE ; `false` en unitaire. ANNULEE est un état final. |
| Résultat obtenu | 200, la course passe EN_COURS ; `true`. |
| Oracle et tolérance | Couple { statut, état relu } (Tol = 0). Les 7 autres actions depuis ANNULEE sont bien refusées. |
| Tests qui le démontrent | `tests/api/cycle.api.test.ts` › `ANO-EF-CYC-01 ANNULEE × demarrer`<br>`tests/unit/regles.test.ts` › `ANO-EF-CYC-01 demarrer en ANNULEE` |
| Sévérité / priorité | **Critique / Haute**. Une course annulée (avec frais éventuels) redevient une course facturable : double facturation possible, état incohérent du chauffeur. |
| Technique qui l'a révélé | Matrice état × action (transitions interdites) ; propriété à modéliser en TLA+ (lot 9). |
| Hypothèse de cause | `src/domain/regles.ts`, table des transitions : `demarrer` autorisé depuis `['ARRIVEE', 'ANNULEE']`. |
| Auteur, statut | André (G03) ; ouverte |

Reproduire : `npm run test:ano` (job séparé), ou le fichier de test cité avec `npx vitest run <fichier>`.
