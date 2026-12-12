# ANO-A04 : les minutes d'attente sont comptées en secondes (surfacturation)

| Rubrique | Contenu |
|---|---|
| Identifiant et titre | ANO-A04 : les minutes d'attente sont comptées en secondes (surfacturation) |
| Exigence violée | EF-TAR-04 (et EF-PAI-02) |
| Environnement | Version G03 du kit, branche `andre/lots-3-4-9`, commit `9511a93` ; mode mémoire (`TEST_MODE=1`) ; fuseau du serveur de test : UTC (`TZ=UTC`, vitest.config.ts) ; Node 22, Vitest 3.2.7. Constatée les 5 et 7 décembre 2026. |
| Préconditions | Aucune. |
| Étapes de reproduction | 1. `tarif(2600, 180, 2026-11-23T09:00:00Z)`.<br>2. `tarif(2900, 240, …)` (exemple du CdC).<br>3. Par l'API : course terminée avec `{ trace: 2 600,3 m, attenteSec: 240 }`. |
| Résultat attendu | 180 s → 0 minute, 600 FCFA ; 240 s → 1 minute, 625 FCFA (exemple du CdC). |
| Résultat obtenu | 180 s → 177 minutes, 5 025 FCFA ; 240 s → 237 minutes, 6 525 FCFA (fin de course : 6 525 au lieu de 625). |
| Oracle et tolérance | Montant et détail { tranches, minutesAttente, nuit } recalculés par un oracle indépendant en entiers ; N = |montant − attendu|, Tol = 0. |
| Tests qui le démontrent | `tests/unit/tarif.limites.test.ts` › `ANO-EF-TAR-04` B1 à B5, D1, D2, E1 (et `ANO-EF-TAR-04+06` D6 à D8, E2)<br>`tests/api/paiement-notation.api.test.ts` › `ANO-EF-PAI-02 F3`<br>`tests/unit/lot5-unites.test.ts` › `ANO-EF-TAR-04` |
| Sévérité / priorité | **Critique / Haute**. Toute course avec attente est surfacturée d'environ dix fois (6 525 au lieu de 625 FCFA pour 4 minutes) : perte de confiance, litiges, remboursements. |
| Technique qui l'a révélé | Valeurs limites (180 | 181 s, 240 | 241 s) et observation du détail du tarif. |
| Hypothèse de cause | `src/domain/tarif.ts`, `minutesAttente` : `attenteSec − ATTENTE_GRATUITE_S / 60` (secondes moins minutes) au lieu de ⌈(attenteSec − 180) / 60⌉. Erreur d'unités (cf. analyse dimensionnelle). |
| Auteur, statut | André (G03) ; ouverte |

Reproduire : `npm run test:ano` (job séparé), ou le fichier de test cité avec `npx vitest run <fichier>`.
