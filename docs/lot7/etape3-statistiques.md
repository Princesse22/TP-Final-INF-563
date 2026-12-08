# Lot 7 — Étape 3 : S2, S3 et S4 (statistiques avec 10 000 courses payées)

Auteur : Jovanny (G03). Référence unique : cahier des charges v1.0, ENF-PERF-02, EF-ADM-02,
EF-ADM-03, § 2.4 (F4), § 2.5 (F5), § 2.7 (F7), § 4.1, § 5.

Fichiers — 1 préparation, 1 test conforme, 2 tests `ANO-` :
- `tests/perf/preparer-courses.k6.js` — S2 : 10 000 courses payées, créées par l'API ;
- `tests/perf/ANO-ENF-PERF-02-statistiques.k6.js` — S3 : ENF-PERF-02 ;
- `tests/perf/totaux-statistiques.k6.js` — EF-ADM-02, contrôles tirés de S3 (§ 5) ;
- `tests/perf/ANO-EF-ADM-03-lectures-statistiques.sh` — S4 : EF-ADM-03 ;
- `tests/perf/resultats/` :
  - `preparer-courses-g03.txt` et `.json` ;
  - premier passage, sous les noms d'avant l'étiquette : `statistiques-g03.txt` et `.json`,
    `lectures-statistiques-g03-1-course.txt`, `lectures-statistiques-g03-10001-courses.txt` ;
  - second passage : `ANO-EF-ADM-03-lectures-statistiques-g03-10001-courses.txt`. Celui de S3 est
    dans l'historique (commit `1f396ac`) ;
  - troisième passage : `ANO-ENF-PERF-02-statistiques-g03.txt` et `.json`,
    `totaux-statistiques-g03.txt` et `.json`.

Conception : [étape 0](etape0-conception.md), § 5 et § 7. Outillage : [étape 1](etape1-outillage.md).

## 1. Déroulement (08/12/2026)

L'application tourne sur MongoDB (étape 1), sans autre client.

| Heure | Étape | Courses payées en base |
|---|---|---|
| 17 h 35 | S4, première mesure | 1 (crs-demo-1) |
| 17 h 35 à 17 h 37 | S2 | 10 001 |
| 17 h 38 | arrêt complet (`down`), puis redémarrage | 10 001 |
| 17 h 38 à 17 h 40 | S3, puis S4 : premier passage | 10 001 |
| 17 h 41 à 17 h 43 | étiquettes `ANO-`, puis S3 et S4 : second passage | 10 001 |
| 17 h 55 à 17 h 57 | contrôles d'EF-ADM-02 déplacés (§ 5) : totaux, puis S3, troisième passage | 10 001 |

La première mesure de S4 précède S2 : la base ne doit contenir que la course de démonstration.

## 2. Résultats sur G03

| Exigence | Test | Attendu (CdC) | Premier passage | Second passage | Troisième passage | Verdict |
|---|---|---|---|---|---|---|
| ENF-PERF-02 | S3, seuil | p95 < 500 ms | **p95 = 2,30 s** | **p95 = 3,69 s** | **p95 = 2,44 s** | **ANO-ENF-PERF-02** |
| EF-ADM-02 | S3, puis `totaux-statistiques.k6.js` | totaux exacts | 250 contrôles sur 250 | 250 sur 250 | 6 sur 6, code de sortie 0 | tenue |
| EF-ADM-03 | S4 | même nombre de lectures qu'avec 1 course payée (2) | **10 002** | **10 002** | — | **ANO-EF-ADM-03** |

S3, durée des 50 appels :

| Passage | Minimum | Médiane | p90 | p95 | p99 | Maximum |
|---|---|---|---|---|---|---|
| premier | 1,44 s | 1,63 s | 2,11 s | 2,30 s | 2,66 s | 2,87 s |
| second | 1,53 s | 1,64 s | 2,41 s | 3,69 s | 7,24 s | 7,40 s |
| troisième | 1,49 s | 1,61 s | 2,18 s | 2,44 s | 3,48 s | 3,87 s |

Aucun échec de requête. k6 se termine avec le code 99 (seuil manqué) aux trois passages.

S4, lectures pour un seul appel (compteurs `top` de MongoDB) :

| Base | `courses` | `chauffeurs` | Lectures |
|---|---|---|---|
| 1 course payée | find 1, getMore 0 | find 1 | 2 |
| 10 001 courses payées | find 1, getMore 10 | find 10 001 | 10 002 |

- Commandes et écritures : 0 dans toutes les mesures. L'appel ne fait que lire, et seulement par
  `find`.
- Les 10 getMore sont la suite du curseur de l'unique lecture des courses : ils ne comptent pas (A5).
- Code de sortie 1 aux deux mesures à 10 001 courses : différent de la référence.

EF-ADM-02, valeurs renvoyées : 10 001 courses, 5 250 600 FCFA de chiffre d'affaires, 780 090 de
commissions ; Paul Ngô (chf-1) 5 001 courses et 2 235 510 FCFA nets ; Brice Tchoumi (chf-4) 5 000 et
2 235 000. Elles concordent avec trois sources :
- le CdC, pour le nombre de courses et le chiffre d'affaires ;
- la liste des courses PAYEE renvoyée par l'API, pour les commissions et les revenus nets ;
- un recalcul fait directement dans MongoDB, chauffeur par chauffeur.

Le CdC donnerait 790 090 FCFA de commissions (90 + 10 000 × 79). G03 en enregistre 78 par course :
c'est ANO-EF-PAI-05, déjà démontré aux lots 4 et 6, que S3 ne recompte pas (un test, une cause).

## 3. S2 : la préparation

- 10 000 courses en 1 min 59 s, soit 86 par seconde ; 60 008 requêtes, aucune en échec ; durée
  moyenne 1,77 ms, p95 3,86 ms.
- 60 001 contrôles réussis sur 60 001. Chaque course a parcouru le cycle de F5 avec le statut et
  l'état attendus à chaque étape, 2 400 m et 525 FCFA à « terminer ». Chaque attribution a choisi le
  seul chauffeur éligible du point de départ (EF-ATT-01).
- Chaque chauffeur est redevenu disponible après le paiement (EF-PAI-05). Sinon, l'attribution
  suivante à son point aurait renvoyé 409 (EF-ATT-03), et S2 se serait arrêté.
- À la fin : 10 001 courses payées. Après un arrêt complet et un redémarrage, MongoDB contient
  toujours :
  - 10 001 courses, toutes PAYEE, dont crs-demo-1 ;
  - 30 003 écritures, 3 par course ;
  - Paul Ngô à 5 012 courses (12 + 5 000), Brice Tchoumi à 5 003 (3 + 5 000).

  L'application ne recharge pas les données de démonstration : le point laissé ouvert à l'étape 1
  est vérifié.
- k6 a signalé jusqu'à 400 118 séries de mesures, car chaque URL contient l'identifiant de sa
  course. L'exécution n'en a pas souffert. La correction (regrouper les URL par action avec
  l'étiquette `name`, ne pas collecter l'étiquette `url`) sera faite à l'étape 6, quand S2 sera
  rejoué et qu'elle pourra être vérifiée. Le script reste celui qui a produit ces résultats.

## 4. Défauts révélés

**ANO-ENF-PERF-02 — les statistiques mettent plus de 1,4 s avec 10 001 courses payées.**
- Étapes : base MongoDB de 10 001 courses payées (S2) ; l'administrateur appelle
  `GET /api/admin/stats` 50 fois de suite (S3).
- Attendu : p95 < 500 ms (ENF-PERF-02). Obtenu : p95 de 2,30 s, 3,69 s, puis 2,44 s. Le plus rapide
  des 150 appels a duré 1,44 s : aucun n'atteint l'objectif.
- Technique : test de charge k6 avec seuil (séance 12, diapo 289), en trois passages.
- Cause, mesurée par S4 : chaque appel fait 10 001 lectures de chauffeurs, une par course payée.
  Ordre de grandeur, pas une mesure : 1,63 s de médiane pour 10 002 lectures, soit environ 0,16 ms
  par lecture. Le profil de l'étape 5 dira quelle part du temps revient à ces lectures, et quelle
  part à la lecture des 10 001 courses, faite aussi à chaque appel.
- Sévérité : moyenne. Seul le back-office est touché, et ses totaux sont exacts (EF-ADM-02). Mais
  le nombre de lectures croît avec chaque course payée (S4).
- Point renvoyé par le lot 4 (André).

**ANO-EF-ADM-03 — le calcul des statistiques lit la base une fois par course payée.**
- Étapes : compteurs `top` de MongoDB relevés avant et après un seul `GET /api/admin/stats`, sans
  autre trafic ; d'abord avec la course de démonstration seule, puis après S2.
- Attendu : le même nombre de lectures dans les deux cas (EF-ADM-03), Tol = 0. Obtenu : 2, puis
  10 002. La collection `courses` est lue une fois dans les deux cas ; `chauffeurs` l'est 1 fois,
  puis 10 001 fois.
- Technique : mesure du côté de la base, sans toucher au code, sur deux tailles de données ;
  10 002 de nouveau au second passage.
- Dans le code, lu sans être modifié et sans servir d'oracle : `statistiques()`
  (`src/services/services.ts`, ligne 280) relit le chauffeur de chaque course payée, dans la boucle.
- Sévérité : moyenne. La charge sur la base croît avec l'activité, et c'est la cause probable
  d'ANO-ENF-PERF-02.
- Probablement la même cause qu'ANO-ENF-PERF-02 ; le profil de l'étape 5 le dira. Un seul rapport
  d'anomalie pourra alors citer les deux exigences.
- Point renvoyé par le lot 4 (André).

## 5. Écarts à la fiche de l'étape 0

- **A5 précisée.** Une commande de lecture (`aggregate`, `count`) compte aussi pour une lecture.
  `top` ne distingue pas les commandes de lecture des autres : S4 affiche donc aussi les écritures,
  qui doivent rester à 0. Aucune commande ni écriture n'a été observée.
- **Redémarrage ajouté** entre S2 et S3, pour vérifier que les courses restent en base.
- **Second passage** de S3 et S4 sous leur nom définitif, comme au lot 6.
- **Contrôles d'EF-ADM-02 déplacés** (décision du 08/12). La fiche de l'étape 0 les plaçait dans S3,
  donc dans un fichier `ANO-` : le lot 10, qui lance ces tests à part, ne les aurait fait tourner
  qu'avec les anomalies.
  - Ils sont maintenant dans `totaux-statistiques.k6.js`, un test conforme d'un seul appel, dont le
    seuil exige tous les contrôles réussis. Le lot 10 peut le lancer comme tâche bloquante.
  - S3 ne garde que le seuil de latence et le statut.
  - S3 a tourné une troisième fois après ce changement, pour que les résultats versés correspondent
    au script.

## 6. Limites

- Les valeurs valent pour cet environnement (étape 0, § 3) : k6, l'application et MongoDB partagent
  la machine virtuelle de Docker.
- Le p95 de 50 appels dépend des 3 plus lents, d'où l'écart entre les passages (2,30 ; 3,69 ;
  2,44 s), quand la médiane reste entre 1,61 et 1,64 s. Le verdict n'en dépend pas : aucun appel ne
  descend sous 1,44 s.
- La durée n'est mesurée qu'à 10 001 courses. Les lectures sont mesurées à deux tailles : 2, puis
  10 002, soit 1 + le nombre de courses payées.
- EF-ADM-02 est vérifiée à environ 5 × 10⁶ FCFA. Au-delà de 2⁵³, les montants seraient hors de
  portée par l'API (étape 0, A6).

## 7. Durées

S4 : quelques secondes par mesure. S2 : 1 min 59 s. S3 : 1 min 30 s, 1 min 45 s, puis 1 min 30 s.
Totaux : 6 s. Redémarrage : environ 3 s.
