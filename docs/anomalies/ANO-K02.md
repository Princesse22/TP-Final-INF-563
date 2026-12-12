# ANO-K02 : les statistiques lisent la base une fois par course payée et dépassent 500 ms

| Rubrique | Contenu |
|---|---|
| Identifiant et titre | ANO-K02 : le calcul des statistiques lit un chauffeur par course payée ; avec 10 000 courses payées, `GET /api/admin/stats` met plus de 1,4 s |
| Exigence violée | EF-ADM-03 (« nombre de lectures en base indépendant du nombre de courses »), ENF-PERF-02 (« p95 < 500 ms avec 10 000 courses payées en base ») |
| Environnement | Version G03 du kit, `src/` identique au commit `4c20dcf`. Application et MongoDB 7.0 dans Docker (`tests/perf/docker-compose.yml`), base de 10 001 courses payées créées par l'API (S2) ; k6 (`grafana/k6`, image épinglée). Mesures des 08 et 09/12/2026, commits `1f396ac` (S3, S4) et `0f34167` (profil S6). |
| Préconditions | Base MongoDB remplie par `tests/perf/preparer-courses.k6.js` (10 000 courses payées + crs-demo-1). |
| Étapes de reproduction | 1. S4 : relever les compteurs `top` de MongoDB avant et après un seul `GET /api/admin/stats`, sans autre trafic, avec 1 puis 10 001 courses payées.<br>2. S3 : l'administrateur appelle `GET /api/admin/stats` 50 fois de suite. |
| Résultat attendu | S4 : autant de lectures avec 10 001 courses payées qu'avec 1, soit 2. S3 : p95 < 500 ms. |
| Résultat obtenu | S4 : 2 lectures avec 1 course payée, **10 002** avec 10 001 (`chauffeurs` lu 10 001 fois). S3 : **p95 de 2,30 s, 3,69 s puis 2,44 s** sur trois passages ; l'appel le plus rapide des 150 a duré 1,44 s. Les totaux restent exacts (EF-ADM-02 tenue). |
| Oracle et tolérance | S4 : nombre de lectures, Tol = 0 (les `getMore` d'un même curseur ne comptent pas). S3 : seuil k6 `p(95)<500` sur les seuls appels aux statistiques. |
| Tests qui le démontrent | `tests/perf/ANO-EF-ADM-03-lectures-statistiques.sh` (S4) ; `tests/perf/ANO-ENF-PERF-02-statistiques.k6.js` (S3, scénario `ANO-ENF-PERF-02`). Hors Vitest : non comptés par la notation automatique. |
| Contrôle de faux positif | Copie corrigée (chauffeurs lus une seule fois) : 2 lectures et p95 de 194 ms ; les deux tests passent (`docs/lot7/etape6-copie-corrigee.md`). |
| Sévérité / priorité | **Majeure / Moyenne**. Seul le back-office est touché et ses totaux sont exacts, mais la charge sur la base et la latence croissent avec chaque course payée, sans limite. |
| Technique qui l'a révélé | Test de charge k6 avec seuil, mesure du nombre de lectures côté base sur deux tailles de données, puis profil CPU (`node --cpu-prof`, flame graph). |
| Hypothèse de cause | Mesurée par le profil (lot 7, étape 5) : `statistiques()` (`src/services/services.ts`, lignes 270 à 287) fait un `await depot.chauffeur(...)` par course payée, dans la boucle. Ces 10 001 lectures successives prennent 87 à 91 % de l'appel ; la lecture des courses ne prend que 0,18 à 0,22 s. |
| Auteur, statut | Jovanny (G03) ; ouverte |

Reproduire (MongoDB, après S2) : voir l'en-tête de chaque script ; par exemple
`docker compose -f tests/perf/docker-compose.yml run --rm k6 run --quiet ANO-ENF-PERF-02-statistiques.k6.js`.
Détail : `docs/lot7/etape3-statistiques.md`, `docs/lot7/etape5-profil.md`.
