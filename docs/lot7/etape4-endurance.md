# Lot 7 — Étape 4 : S5, endurance de 30 min (ENF-PERF-03)

Auteur : Jovanny (G03). Référence unique : cahier des charges v1.0, ENF-PERF-03, § 1.2 (cache des
estimations), § 4.1.

Fichiers — 1 test `ANO-`, en deux parties, et 4 outils :
- `tests/perf/ANO-ENF-PERF-03-endurance.sh` — le test : relevé de la mémoire, charge, instantanés
  facultatifs, critère A3 ;
- `tests/perf/ANO-ENF-PERF-03-endurance.k6.js` — la charge : 200 estimations par seconde pendant
  30 min ;
- `tests/perf/outils/` : `releve-memoire.sh` (VmRSS toutes les 10 s), `critere-memoire.sh` (A3),
  `comparer-instantanes.mjs` (comparaison des instantanés) et `fabrique-instantanes.mjs` (sa
  vérification) ;
- `tests/perf/resultats/` :
  - premier passage, sous les noms d'avant l'étiquette : `endurance-g03-bilan.txt` (déroulement et
    critère A3), `endurance-g03-memoire.csv` (relevés de VmRSS), `endurance-g03.txt` et `.json`
    (résumé de k6), `endurance-g03-instantanes.txt` (comparaison des instantanés) ;
  - second passage : `ANO-ENF-PERF-03-endurance-g03-bilan.txt`, `-memoire.csv`, `.txt` et `.json`,
    ainsi que `-machine.csv` (état de la machine hôte toutes les 30 s) ;
- hors du dépôt, trop lourds, les instantanés du premier passage :
  `../lot7-instantanes/endurance-g03-1.heapsnapshot` (à 1 min, 44,6 Mo) et
  `endurance-g03-2.heapsnapshot` (après la charge, 231,6 Mo).

Conception : [étape 0](etape0-conception.md), § 5 (S5) et § 7 (A2, A3). Outillage :
[étape 1](etape1-outillage.md).

## 1. Déroulement (08 et 09/12/2026)

Les deux passages tournent sur l'application en mémoire, MongoDB arrêté, sur un serveur qui vient
de démarrer. La limite du tas de Node y est de 2 006 Mio : le cache peut grossir 30 min sans arrêter
le serveur.

Premier passage, le 08/12, instantanés activés (`NODE_OPTIONS=--heapsnapshot-signal=SIGUSR2`) :

| Heure | Étape |
|---|---|
| 18 h 09 min 18 s | début : relevé de la mémoire, puis k6 |
| 18 h 10 min 18 s | instantané à 1 min, écrit en 4 s |
| 18 h 39 min 35 s | fin de la charge ; k6 se termine avec le code 0 |
| 18 h 39 min 48 s | début de l'instantané après la charge (heure du fichier) |
| 18 h 45 min 06 s | le script cesse d'attendre et copie un fichier vide (§ 6) |
| 18 h 50 min 03 s | le serveur répond de nouveau : instantané écrit en 10 min 15 s, puis copié à la main |
| 18 h 52 | état de la machine relevé (§ 4), puis arrêt complet (`down`) |

Second passage, sans instantané, après la fermeture d'applications sur la machine (§ 4) :

| Heure | Étape |
|---|---|
| 08/12, 23 h 47 min 40 s | début : relevé de la mémoire, puis k6 ; état de la machine relevé toutes les 30 s |
| 09/12, 0 h 17 min 42 s | fin de la charge ; k6 se termine avec le code 0 |
| 0 h 18 | critère A3, puis arrêt complet (`down`) |

## 2. Résultats sur G03

| Exigence | Test | Attendu (CdC) | Premier passage | Second passage | Verdict |
|---|---|---|---|---|---|
| ENF-PERF-03 | critère A3 | médiane de VmRSS entre 25 et 30 min ≤ 1,10 × celle entre 5 et 10 min | **370 700 contre 280 874 kB : rapport 1,320** | **534 856 contre 274 130 kB : rapport 1,951** | **ANO-ENF-PERF-03** |
| § 1.2, cache des estimations | instantanés | 1 000 entrées au plus | **195 461 entrées après la charge** | sans instantané | **ANO-ENF-PERF-03** (même cause) |

VmRSS, médiane par période de 5 min, en kB (nombre de relevés entre parenthèses) :

| Passage | Premier relevé | 0-5 min | 5-10 | 10-15 | 15-20 | 20-25 | 25-30 |
|---|---|---|---|---|---|---|---|
| premier | 105 072 | 217 592 (30) | **280 874** (26) | 320 216 (27) | 347 968 (27) | 364 976 (21) | **370 700** (15) |
| second | 104 564 | 194 740 (30) | **274 130** (30) | 340 808 (29) | 401 196 (30) | 471 800 (29) | **534 856** (30) |

- Second passage : VmRSS croît d'environ 13 Mo par minute, sans palier, soit environ 1,1 ko par
  estimation. Elle atteint 564 148 kB après la charge.
- Premier passage : quand k6 n'envoie plus de requêtes, le serveur au repos libère sa mémoire
  inutilisée. VmRSS retombe à 286 360 kB, encore 181 288 kB de plus qu'au premier relevé.

La charge, d'après k6 :

| Élément | Prévu (A2) | Premier passage | Second passage |
|---|---|---|---|
| Requêtes | 360 000, soit 200 par seconde | 195 642, soit 108 par seconde en moyenne | 359 394, soit 199,7 par seconde |
| Itérations abandonnées | 0 | 164 439 | 607 (0,17 %) |
| Requêtes en échec | — | 182 (0,09 %) : connexion coupée par le serveur | 0 |
| Durée : médiane ; p95 ; p99 ; maximum | — | 1,58 ms ; 318 ms ; 1,57 s ; 47,44 s | 1,48 ms ; 2,43 ms ; 7,11 ms ; 2,26 s |
| Contrôles réussis (statut 200, forme d'EF-TAR-09) | — | 195 460 sur 195 642 | 359 394 sur 359 394 |

Au second passage, k6 signale 19 s après le début qu'il manque d'utilisateurs virtuels. Il ne le
signale qu'une fois.

Les instantanés du premier passage (`comparer-instantanes.mjs`) :

| Mesure | À 1 min | Après la charge | Écart |
|---|---|---|---|
| Taille des objets atteignables | 61,9 Mo | 158,9 Mo | +97,0 Mo |
| Entrées du cache | 11 888 | 195 461 | +183 573 |
| Taille retenue par le cache | 6,3 Mo, 10,2 % du total | 104,4 Mo, 65,7 % du total | +98,1 Mo, 101,1 % de la croissance |

Les classes qui ont le plus grossi entre les deux :

| Classe (DevTools) | Δ nombre | Δ taille | Par entrée ajoutée |
|---|---|---|---|
| `(concatenated string)` | +1 613 143 | +51,6 Mo | 8,8 morceaux de clé |
| `Object` | +547 563 | +24,8 Mo | 3 objets : l'entrée, l'estimation, son détail |
| `(string)` | +473 982 | +11,7 Mo | 2,6 chaînes : les coordonnées |
| `(array)` | −3 275 | +6,3 Mo | la table de la Map |
| `(number)` | +183 531 | +2,9 Mo | 1 nombre : l'échéance de l'entrée |

## 3. Lecture

- Le cache garde chaque estimation servie : 195 461 entrées = 195 460 réponses conformes + 1, la
  requête témoin envoyée avec le premier instantané (§ 6). Aucune entrée n'est retirée, et la limite
  est de 1 000.
- Il retient 101,1 % de la croissance du tas, environ 534 octets par entrée ; le reste du tas a
  légèrement diminué. La croissance de la mémoire a donc une seule cause.
- Au premier passage, VmRSS croît moins vite après 20 min. Ce n'était pas une stabilisation : la
  machine s'arrêtait alors plus souvent (§ 4), et le serveur servait moins de requêtes, donc
  ajoutait moins d'entrées.
- Le second passage le confirme. À charge servie constante, conforme à A2, la croissance reste
  régulière jusqu'à la fin, et le rapport atteint 1,951.

## 4. La machine hôte

Premier passage : la machine est saturée.
- Relevé à 18 h 52 : la machine a 8 Go de mémoire, et 17,25 Go de mémoire d'échange utilisés sur
  18,4 Go. Sa charge moyenne est de 64 sur les 15 dernières minutes, pour 8 cœurs.
- Effets pendant la mesure :
  - la machine virtuelle de Docker s'arrête par moments ;
  - le serveur met jusqu'à 47,44 s à répondre ;
  - k6 abandonne 46 % des itérations ;
  - les relevés de la mémoire s'espacent jusqu'à 54 s au lieu de 10, surtout après 20 min.
    `docker exec` ne dépend pas de Node : c'est toute la machine virtuelle qui ralentit.
- Hypothèse non vérifiée pour les 182 coupures : après un arrêt de plus de 5 s, le délai de maintien
  des connexions de Node, le serveur ferme des connexions sur lesquelles k6 a déjà envoyé une requête.
- La machine virtuelle n'a jamais utilisé sa propre mémoire d'échange (`pswpin` et `pswpout` à 0).
  VmRSS, lue dans la machine virtuelle, reste une mesure juste de la mémoire du processus.
- Conséquences :
  - la charge offerte était constante, 200 par seconde, mais pas la charge servie, 108 en moyenne :
    A2 n'est pas tenue par ce passage ;
  - le verdict de A3 reste valable, car l'écart joue dans le sens prudent (§ 3).

Second passage : la machine est soulagée.
- Avant le lancement, Figma, Chrome et BitTorrent Web sont fermés. La mémoire libre, selon macOS,
  passe de 27 % à 57 %, et la mémoire d'échange utilisée de 18,6 à 7,1 Go.
- Pendant la mesure (61 relevés) :
  - la mémoire d'échange utilisée reste entre 5,7 et 6,9 Go ;
  - la charge sur 1 min ne dépasse pas 9,9 ;
  - la machine échange encore des pages : 13,7 Go lus ou écrits en 30 min.
- Aucun effet visible sur la mesure : aucun échec, un p99 de 7,11 ms, et un relevé de la mémoire
  toutes les 10 à 12 s.

## 5. Défaut révélé

**ANO-ENF-PERF-03 — le cache des estimations garde toutes les entrées : la mémoire du serveur croît
avec chaque estimation.**
- Étapes : serveur en mémoire qui vient de démarrer ; 200 estimations par seconde pendant 30 min,
  chacune sur un trajet différent (S5) ; VmRSS relevée toutes les 10 s ; au premier passage,
  instantanés de la mémoire à 1 min et après la charge.
- Attendu : une mémoire stable (ENF-PERF-03), soit un rapport d'au plus 1,10 (A3) ; un cache de 1 000
  entrées au plus (§ 1.2).
- Obtenu :
  - un rapport de 1,320 au premier passage, puis de 1,951 au second, à charge servie constante ;
  - après la charge du premier passage, 195 461 entrées dans le cache, une par estimation servie ;
  - ces entrées retiennent 104,4 Mo, soit 101,1 % de la croissance du tas entre les deux
    instantanés.
- Technique : test d'endurance à débit constant (séance 12), relevé de la mémoire résidente,
  comparaison d'instantanés de la mémoire (fuite par cache non borné, séance 12, diapo 295).
- Dans le code, lu sans être modifié et sans servir d'oracle : `CacheEstimations`
  (`src/infra/cache.ts`) reçoit la limite `max` mais ne s'en sert jamais. `ecrire` ajoute sans
  jamais retirer d'entrée ; une entrée périmée n'est retirée que si la même clé est relue.
- Sévérité : élevée.
  - Utilisateurs : chaque estimation distincte reste en mémoire. Ordre de grandeur, pas une mesure :
    à 534 octets par entrée, la limite du tas (2 006 Mio dans le conteneur) serait atteinte vers 3,8
    millions d'estimations, soit environ 5 h à 200 par seconde. Le serveur s'arrêterait alors faute
    de mémoire, pour tous les utilisateurs.
  - Sécurité : la route des estimations répond sans connexion (S5 n'envoie aucun jeton). N'importe
    quel client peut donc remplir la mémoire en envoyant des trajets différents.
- Point renvoyé par le lot 4 (André).

## 6. Écarts à la fiche de l'étape 0

- **Comptage des entrées du cache.**
  - Les clés sont des chaînes concaténées (`src/services/services.ts`, ligne 64), et un instantané
    n'en garde pas le texte. On ne peut donc pas les y chercher.
  - `comparer-instantanes.mjs` compte les liens de la table de la Map que désigne la propriété
    `entrees`.
  - Vérification : `tests/perf/outils/fabrique-instantanes.mjs` fabrique, avec le Node de l'image,
    deux instantanés à 5 000, puis 20 000 entrées dont les clés sont construites comme celles de
    G03, plus une Map témoin de 300 entrées. Le script retrouve 5 000 et 20 000 entrées. Leurs clés
    sont presque toutes des chaînes concaténées (au plus 2 chaînes simples sur 20 000 en deux
    essais, 7 sur 195 461 dans l'instantané de G03) : une recherche de leur texte n'en trouverait
    presque aucune.
- **Attente du second instantané : défaut du script, corrigé.**
  - Le script attendait la réponse du serveur 300 s au plus, puis une taille stable. Un fichier
    encore vide est stable : il a copié un fichier vide.
  - Je l'ai copié à la main une fois que le serveur a répondu de nouveau : 231 628 642 octets, la même
    taille que dans le conteneur, et un fichier terminé par `]}`.
  - Le script attend maintenant sans limite de durée et exige un fichier non vide.
  - Sa requête témoin est devenue `GET /api/admin/stats` sans jeton : elle reçoit 401 et ne touche
    pas au cache. Au premier passage, c'était une estimation, d'où l'entrée en plus.
- **Second passage ajouté, sans instantané.**
  - Le premier n'a pas tenu A2 (§ 4).
  - Un instantané pris pendant la charge n'est pas neutre : ensuite, V8 suit chaque objet déplacé
    par le ramasse-miettes, jusqu'à l'arrêt du processus. Ceux du premier passage suffisent à
    désigner la cause.
  - Sans `INSTANTANES`, le script n'en prend aucun ; ce sera aussi le cas à l'étape 6.
- **Étiquette** posée après l'échec observé au premier passage. Ses résultats gardent les noms
  d'avant l'étiquette, comme le premier passage de l'étape 3 ; ceux du second portent le nom
  définitif.

## 7. Comparer les instantanés dans Chrome DevTools

1. Libérer d'abord de la mémoire : DevTools a besoin de plusieurs fois la taille du fichier. Fermer
   Docker Desktop et les applications inutiles (§ 4).
2. Dans Chrome, ouvrir un onglet vide, puis les outils de développement (⌥⌘I), onglet **Memory**.
3. En bas de la colonne de gauche, bouton **Load** : charger `endurance-g03-1.heapsnapshot`, puis
   `endurance-g03-2.heapsnapshot`.
   - Ils deviennent « Snapshot 1 » et « Snapshot 2 ».
   - Leur taille doit être proche des totaux du script : 61,9 et 158,9 Mo.
4. Sélectionner Snapshot 2, puis choisir la vue **Comparison** dans la liste au-dessus du tableau, avec
   Snapshot 1 pour base. Trier par **Size Delta**.
   - En tête : `(concatenated string)`, `Object`, `(string)`, `(array)` et `(number)`, avec les écarts
     du § 2.
   - Selon la version de Chrome, `Object` est détaillé par propriétés : `{v, expire}`,
     `{distanceM, montant, detail}`, `{tranches, minutesAttente, nuit}`.
5. Vue **Summary** de Snapshot 2 : taper `Map` dans le filtre des classes, déplier `Map`, trier par
   **Retained Size**.
   - La première Map, d'environ 104 Mo, est le cache.
   - Sélectionnée, elle affiche dans le panneau **Retainers** le lien `entrees in e`. `e` est la
     classe `CacheEstimations`, dont la compilation de Next.js a raccourci le nom.
6. Dépliée, la Map montre sa `table`. DevTools y reconstitue le texte des clés, de la forme
   `lat,lon|lat,lon|0|jour`.
7. Captures à verser dans `docs/lot7/` (étape 0, § 10) :
   - `etape4-comparaison.png` : la vue du point 4 ;
   - `etape4-cache.png` : la vue du point 5, avec le panneau Retainers.

## 8. Limites

- Premier passage : machine saturée, charge servie de 108 par seconde (§ 4). Le second passage tient
  A2 ; seul le premier mesure le cache.
- L'horloge est fixée à T0 (§ 4.1) : vues du serveur, les entrées n'expirent jamais. La durée de vie
  de 5 min (§ 1.2) n'est pas éprouvée, seule la limite de 1 000 entrées l'est.
- VmRSS compte plus que le tas JavaScript : le code, les tampons et, après un instantané, les
  structures de V8 qui suivent les objets. Les instantanés ne mesurent que le tas. Les deux mesures
  vont dans le même sens.
- Les fenêtres du critère A3 ont, au premier passage, 26 et 15 relevés au lieu de 30 ; au second,
  30 et 30. Les médianes restent robustes : la plus petite valeur entre 25 et 30 min dépasse la plus
  grande entre 5 et 10 min, 369 120 contre 299 336 kB au premier passage, et 502 124 contre
  303 992 kB au second.
- S1 (étape 2) le laissait prévoir : VmRSS y était passée de 116 308 à 363 516 kB en 1 min, pour
  152 192 estimations différentes. S1 n'était pas conçu pour mesurer la mémoire.

## 9. Durées

- Premier passage : 30 min 17 s de charge, puis 10 min 15 s pour le second instantané. L'analyse des
  instantanés prend 11 s.
- Second passage : 30 min de charge, 31 min en tout.
- Au total, environ 1 h 20.
