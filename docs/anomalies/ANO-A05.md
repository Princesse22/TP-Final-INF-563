# ANO-A05 : la majoration de nuit suit l'heure du serveur et non celle de Douala

| Rubrique | Contenu |
|---|---|
| Identifiant et titre | ANO-A05 : la majoration de nuit suit l'heure du serveur et non celle de Douala |
| Exigence violée | EF-TAR-06, ENF-HOR-01 |
| Environnement | Version G03 du kit, branche `andre/lots-3-4-9`, commit `9511a93` ; mode mémoire (`TEST_MODE=1`) ; fuseau du serveur de test : UTC (`TZ=UTC`, vitest.config.ts) ; Node 22, Vitest 3.2.7. Constatée les 5 et 7 décembre 2026. |
| Préconditions | Serveur en UTC (configuration de test ; cas courant en hébergement). |
| Étapes de reproduction | 1. `tarif(2600, 0, 2026-11-23T21:00:00Z)` : 22:00:00 à Douala.<br>2. `tarif(2600, 0, 2026-11-23T05:00:00Z)` : 06:00:00 à Douala. |
| Résultat attendu | 21:00Z → nuit, 800 FCFA ; 05:00Z → jour, 600 FCFA (nuit = [22:00 ; 06:00[ à Douala). |
| Résultat obtenu | 21:00Z → jour, 600 ; 05:00Z → nuit, 800. |
| Oracle et tolérance | Montant et drapeau `nuit` (Tol = 0). |
| Tests qui le démontrent | `tests/unit/tarif.limites.test.ts` › `ANO-EF-TAR-06` C2, C5, D4, D5 (et `ANO-EF-TAR-04+06`) |
| Sévérité / priorité | **Majeure / Haute**. ±30 % sur toutes les courses commencées entre 21 h et 22 h ou entre 5 h et 6 h (heure de Douala). Le défaut dépend du fuseau du serveur : invisible sur un poste réglé sur Douala (observé lors du test de mutation). |
| Technique qui l'a révélé | Valeurs limites à l'heure de Douala (21:59:59 | 22:00:00, 05:59:59 | 06:00:00), serveur en UTC. |
| Hypothèse de cause | `src/domain/tarif.ts`, `estNuit` utilise l'heure locale du serveur (`getHours`) au lieu de `enDouala`. |
| Auteur, statut | André (G03) ; ouverte |

Reproduire : `npm run test:ano` (job séparé), ou le fichier de test cité avec `npx vitest run <fichier>`.
