# ANO-K03 : le cache des estimations n'est pas borné, la mémoire du serveur croît sans fin

| Rubrique | Contenu |
|---|---|
| Identifiant et titre | ANO-K03 : le cache des estimations garde toutes les entrées ; la mémoire du serveur croît avec chaque estimation |
| Exigence violée | ENF-PERF-03 (« la mémoire du serveur reste stable … lors d'un test d'endurance de 30 minutes à charge constante ») ; paramètre du § 1.2 (« cache des estimations : 1 000 entrées au plus, durée de vie 5 minutes ») |
| Environnement | Version G03 du kit, `src/` identique au commit `4c20dcf`. Application en mémoire dans Docker (image `bendskin-lot7-app:g03`, `tests/perf/docker-compose.yml`), serveur qui vient de démarrer ; k6 (`grafana/k6`, image épinglée). Passages des 08 et 09/12/2026, commits `5e33546` et `fb24f2f`. |
| Préconditions | Serveur redémarré, sans autre trafic. |
| Étapes de reproduction | 1. 200 estimations par seconde pendant 30 min (`POST /api/estimations`, sans jeton), chacune sur un trajet différent.<br>2. Relever VmRSS toutes les 10 s ; au premier passage, prendre deux instantanés de la mémoire (à 1 min et après la charge). |
| Résultat attendu | Mémoire stable : rapport d'au plus 1,10 entre la médiane de la dernière période de 5 min et celle de la deuxième (critère A3) ; jamais plus de 1 000 entrées dans le cache. |
| Résultat obtenu | Rapport de **1,320**, puis **1,951** au second passage (VmRSS de 274 130 à 534 856 kB, environ +13 Mo par minute, sans palier). Après la charge : **195 461 entrées** dans le cache, qui retiennent 104,4 Mo, soit 101,1 % de la croissance du tas. Aucune requête en échec. |
| Oracle et tolérance | Critère A3 : rapport ≤ 1,10 (marge pour le bruit de mesure, fixée avant la mesure dans `docs/lot7/etape0-conception.md`). |
| Tests qui le démontrent | `tests/perf/ANO-ENF-PERF-03-endurance.sh` (relevé, charge et critère A3), qui lance `tests/perf/ANO-ENF-PERF-03-endurance.k6.js`. Hors Vitest : non compté par la notation automatique. |
| Contrôle de faux positif | Copie corrigée (cache borné) : rapport de 1,005, mémoire stable vers 181 Mo ; le test passe (`docs/lot7/etape6-copie-corrigee.md`). |
| Sévérité / priorité | **Critique / Haute**. La route des estimations répond sans connexion : n'importe quel client peut remplir la mémoire en envoyant des trajets différents. Ordre de grandeur, pas une mesure : la limite du tas serait atteinte vers 3,8 millions d'estimations, soit environ 5 h à 200 par seconde, et le serveur s'arrêterait pour tous les utilisateurs. |
| Technique qui l'a révélé | Test d'endurance à débit constant, relevé de la mémoire résidente, comparaison d'instantanés de la mémoire (fuite par cache non borné). |
| Hypothèse de cause | `CacheEstimations` (`src/infra/cache.ts`) reçoit la limite `max` mais ne s'en sert jamais : `ecrire` ajoute sans retirer d'entrée, et une entrée périmée n'est retirée que si sa clé est relue (code lu, non modifié). |
| Auteur, statut | Jovanny (G03) ; ouverte |

Reproduire : `MONGODB_URI= docker compose -f tests/perf/docker-compose.yml up -d app`, puis
`tests/perf/ANO-ENF-PERF-03-endurance.sh` (30 min ; code de sortie 1 = croissance).
Détail : `docs/lot7/etape4-endurance.md`.
