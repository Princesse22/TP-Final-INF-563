# ANO-A02 : un numéro de téléphone à 8 chiffres après +237 est accepté

| Rubrique | Contenu |
|---|---|
| Identifiant et titre | ANO-A02 : un numéro de téléphone à 8 chiffres après +237 est accepté |
| Exigence violée | EF-CHF-02 (et EF-AUT-01) |
| Environnement | Version G03 du kit, branche `andre/lots-3-4-9`, commit `9511a93` ; mode mémoire (`TEST_MODE=1`) ; fuseau du serveur de test : UTC (`TZ=UTC`, vitest.config.ts) ; Node 22, Vitest 3.2.7. Constatée les 5 et 7 décembre 2026. |
| Préconditions | Aucune. |
| Étapes de reproduction | 1. `validerChauffeur` avec `telephone` = `+23769912345` (8 chiffres), tous les autres champs valides.<br>2. `validerPassager` avec `telephone` = `+23767712345`. |
| Résultat attendu | Champ `telephone` signalé : le CdC exige « +237 suivi de 9 chiffres ». |
| Résultat obtenu | Aucune erreur : le numéro est accepté. |
| Oracle et tolérance | Ensemble des champs signalés (Tol = 0). |
| Tests qui le démontrent | `tests/unit/validation.test.ts` › `ANO-EF-CHF-02 CHF-02-A1`, `CHF-02-A2`<br>`tests/unit/validation.test.ts` › `ANO-EF-AUT-01 AUT-01-A2` |
| Sévérité / priorité | **Majeure / Moyenne**. Un numéro incomplet est enregistré : le paiement par mobile money (EF-PAI-03) et le contact du chauffeur échouent ou visent un autre abonné. |
| Technique qui l'a révélé | Valeurs limites sur le nombre de chiffres (8 | 9 | 10). |
| Hypothèse de cause | `src/domain/validation.ts`, expression du téléphone `\d{7,8}` après le premier chiffre au lieu de `\d{8}`. |
| Auteur, statut | André (G03) ; ouverte |

Reproduire : `npm run test:ano` (job séparé), ou le fichier de test cité avec `npx vitest run <fichier>`.
