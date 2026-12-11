# ANO-A07 : n'importe quel utilisateur connecté peut lire la course d'un autre

| Rubrique | Contenu |
|---|---|
| Identifiant et titre | ANO-A07 : n'importe quel utilisateur connecté peut lire la course d'un autre |
| Exigence violée | EF-CYC-02, ENF-SEC-01 |
| Environnement | Version G03 du kit, branche `andre/lots-3-4-9`, commit `9511a93` ; mode mémoire (`TEST_MODE=1`) ; fuseau du serveur de test : UTC (`TZ=UTC`, vitest.config.ts) ; Node 22, Vitest 3.2.7. Constatée les 5 et 7 décembre 2026. |
| Préconditions | Course ACCEPTEE de pas-1 (Aïcha Mbarga) avec chf-1. |
| Étapes de reproduction | 1. `GET /api/courses/:id` avec le jeton de pas-2 (Jean-Paul Essomba).<br>2. Même requête avec le jeton d'un chauffeur non assigné. |
| Résultat attendu | 403 (« 403 pour tout autre utilisateur »). |
| Résultat obtenu | 200 avec la course complète (positions de départ et d'arrivée, noms). |
| Oracle et tolérance | Statut HTTP exact. |
| Tests qui le démontrent | `tests/api/cycle.api.test.ts` › `ANO-EF-CYC-02 course ACCEPTEE lue par autre passager`, `… par autre chauffeur` |
| Sévérité / priorité | **Critique / Haute**. Fuite de données personnelles et de localisation (loi n° 2024/017) ; énumération possible des courses. |
| Technique qui l'a révélé | Contrôle d'accès par rôle et propriétaire (tests d'API, intrus systématiques). |
| Hypothèse de cause | Route `GET /api/courses/:id` : vérification du rôle sans vérification du propriétaire (hypothèse, code non lu). |
| Auteur, statut | André (G03) ; ouverte |

Reproduire : `npm run test:ano` (job séparé), ou le fichier de test cité avec `npx vitest run <fichier>`.
