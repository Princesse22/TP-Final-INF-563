# ANO-A10 : la commission de 15 % est tronquée au lieu d'être arrondie

| Rubrique | Contenu |
|---|---|
| Identifiant et titre | ANO-A10 : la commission de 15 % est tronquée au lieu d'être arrondie |
| Exigence violée | EF-PAI-05 (règle d'arrondi § 1.2) |
| Environnement | Version G03 du kit, branche `andre/lots-3-4-9`, commit `9511a93` ; mode mémoire (`TEST_MODE=1`) ; fuseau du serveur de test : UTC (`TZ=UTC`, vitest.config.ts) ; Node 22, Vitest 3.2.7. Constatée les 5 et 7 décembre 2026. |
| Préconditions | Course terminée, passerelle en mode `ok`. |
| Étapes de reproduction | 1. Payer une course de 525 FCFA, puis une de 750 FCFA ; lire `GET /api/admin/stats` avant et après.<br>2. En unitaire : `commission(525)`, `(550)`, `(625)`, `(750)`. |
| Résultat attendu | 525 → 79 (78,75 ; exemple du CdC) ; 550 → 83 ; 625 → 94 ; 750 → 113 (moitié exacte au supérieur). |
| Résultat obtenu | 78, 82, 93, 112. |
| Oracle et tolérance | Deltas des statistiques du back-office (EF-ADM-02) et valeur de la fonction (Tol = 0). |
| Tests qui le démontrent | `tests/api/paiement-notation.api.test.ts` › `ANO-EF-PAI-05 P4a`, `P4c`<br>`tests/unit/regles.test.ts` › `ANO-EF-PAI-05` 525, 550, 625, 750<br>`tests/unit/lot5-unites.test.ts` › `ANO-EF-PAI-05` |
| Sévérité / priorité | **Mineure / Moyenne**. 1 FCFA par course mal réparti entre plateforme et chauffeur, répété sur chaque course à commission non entière ; l'invariant global Σ débits = Σ crédits + Σ commissions reste vrai. |
| Technique qui l'a révélé | Valeurs limites de l'arrondi (parties décimales 0,75 et 0,5). |
| Hypothèse de cause | `src/domain/regles.ts`, `commission` utilise un arrondi vers le bas. |
| Auteur, statut | André (G03) ; ouverte |

Reproduire : `npm run test:ano` (job séparé), ou le fichier de test cité avec `npx vitest run <fichier>`.
