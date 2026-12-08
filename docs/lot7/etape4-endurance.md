# Lot 7 — Étape 4 : S5, endurance de 30 min (ENF-PERF-03)

Auteur : Jovanny (G03). Référence unique : cahier des charges v1.0, ENF-PERF-03, § 1.2 (cache des
estimations), § 4.1.

Fichiers — 1 test `ANO-`, en deux parties, et 4 outils :
- `tests/perf/ANO-ENF-PERF-03-endurance.sh` — le test : relevé de la mémoire, charge, instantanés,
  critère A3 ;
- `tests/perf/ANO-ENF-PERF-03-endurance.k6.js` — la charge : 200 estimations par seconde pendant
  30 min ;
- `tests/perf/outils/` : `releve-memoire.sh` (VmRSS toutes les 10 s), `critere-memoire.sh` (A3),
  `comparer-instantanes.mjs` (comparaison des instantanés) et `fabrique-instantanes.mjs` (sa
  vérification) ;
- `tests/perf/resultats/`, sous les noms d'avant l'étiquette :
  - `endurance-g03-bilan.txt` : déroulement et critère A3 ;
  - `endurance-g03-memoire.csv` : relevés de VmRSS ;
  - `endurance-g03.txt` et `.json` : résumé de k6 ;
  - `endurance-g03-instantanes.txt` : comparaison des instantanés ;
- hors du dépôt, trop lourds : `../lot7-instantanes/endurance-g03-1.heapsnapshot` (à 1 min, 44,6 Mo)
  et `endurance-g03-2.heapsnapshot` (après la charge, 231,6 Mo).

Conception : [étape 0](etape0-conception.md), § 5 (S5) et § 7 (A2, A3). Outillage :
[étape 1](etape1-outillage.md).

## 1. Déroulement (08/12/2026)

L'application tourne en mémoire, MongoDB arrêté, instantanés activés
(`NODE_OPTIONS=--heapsnapshot-signal=SIGUSR2`), sur un serveur qui vient de démarrer. La limite du tas
de Node y est de 2 006 Mio : le cache peut grossir 30 min sans arrêter le serveur.

| Heure | Étape |
|---|---|
| 18 h 09 min 18 s | début : relevé de la mémoire, puis k6 |
| 18 h 10 min 18 s | instantané à 1 min, écrit en 4 s |
| 18 h 39 min 35 s | fin de la charge ; k6 se termine avec le code 0 |
| 18 h 39 min 48 s | début de l'instantané après la charge (heure du fichier) |
| 18 h 45 min 06 s | le script cesse d'attendre et copie un fichier vide (§ 6) |
| 18 h 50 min 03 s | le serveur répond de nouveau : instantané écrit en 10 min 15 s, puis copié à la main |
| 18 h 52 | état de la machine relevé (§ 4), puis arrêt complet (`down`) |

## 2. Résultats sur G03

| Exigence | Test | Attendu (CdC) | Obtenu | Verdict |
|---|---|---|---|---|
| ENF-PERF-03 | critère A3 | médiane de VmRSS entre 25 et 30 min ≤ 1,10 × celle entre 5 et 10 min | **370 700 kB contre 280 874 kB : rapport 1,320** | **ANO-ENF-PERF-03** |
| § 1.2, cache des estimations | instantanés | 1 000 entrées au plus | **195 461 entrées après la charge** | **ANO-ENF-PERF-03** (même cause) |

VmRSS, médiane par période de 5 min (105 072 kB au premier relevé) :

| Période | 0-5 min | 5-10 | 10-15 | 15-20 | 20-25 | 25-30 |
|---|---|---|---|---|---|---|
| Médiane (kB) | 217 592 | **280 874** | 320 216 | 347 968 | 364 976 | **370 700** |
| Relevés | 30 | 26 | 27 | 27 | 21 | 15 |

Quand k6 n'envoie plus de requêtes, le serveur au repos libère sa mémoire inutilisée : VmRSS retombe à
286 360 kB. C'est encore 181 288 kB de plus qu'au premier relevé.

La charge, d'après k6 :

| Élément | Prévu (A2) | Obtenu |
|---|---|---|
| Requêtes | 360 000, soit 200 par seconde | 195 642, soit 108 par seconde en moyenne |
| Itérations abandonnées | 0 | 164 439 : aucun des 20 utilisateurs virtuels n'était libre |
| Requêtes en échec | — | 182 (0,09 %) : connexion coupée par le serveur |
| Durée | — | médiane 1,58 ms ; p90 162 ms ; p95 318 ms ; p99 1,57 s ; maximum 47,44 s |
| Contrôles | — | 195 460 réponses conformes (statut 200, forme d'EF-TAR-09) |

Les instantanés (`comparer-instantanes.mjs`) :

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
  légèrement diminué. La croissance de VmRSS a donc une seule cause.
- Après 20 min, VmRSS croît moins vite. Ce n'est pas une stabilisation : la machine s'arrête alors
  plus souvent (§ 4) et le serveur sert moins de requêtes, donc ajoute moins d'entrées.
- Avec les 360 000 requêtes prévues, le cache aurait gardé environ 164 000 entrées de plus, soit
  environ 88 Mo. La charge perdue ne peut qu'avoir réduit la croissance mesurée.

## 4. La machine hôte saturée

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
    A2 n'est pas tenue par cette exécution ;
  - le verdict de A3 reste valable, car l'écart joue dans le sens prudent (§ 3).
- Effet possible de la mesure elle-même : après un premier instantané, V8 suit chaque objet déplacé
  par le ramasse-miettes, jusqu'à l'arrêt du processus. Cette exécution ne permet pas de séparer cet
  effet de celui de la machine.
- Pour une charge servie constante : rejouer S5 après avoir libéré la mémoire de la machine, sans
  instantané. Ceux de cette exécution suffisent à désigner la cause.

## 5. Défaut révélé

**ANO-ENF-PERF-03 — le cache des estimations garde toutes les entrées : la mémoire du serveur croît
avec chaque estimation.**
- Étapes : serveur en mémoire qui vient de démarrer ; 200 estimations par seconde pendant 30 min,
  chacune sur un trajet différent (S5) ; VmRSS relevée toutes les 10 s ; instantanés de la mémoire à
  1 min et après la charge.
- Attendu : une mémoire stable (ENF-PERF-03), soit un rapport d'au plus 1,10 (A3) ; un cache de 1 000
  entrées au plus (§ 1.2).
- Obtenu : un rapport de 1,320. Après la charge, le cache compte 195 461 entrées, une par estimation
  servie. Elles retiennent 104,4 Mo, soit 101,1 % de la croissance du tas entre les deux instantanés.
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
    pas au cache. Dans cette exécution, c'était une estimation, d'où l'entrée en plus.
- **Instantanés facultatifs.** Sans `INSTANTANES`, le script n'en prend aucun : c'est le cas d'un
  rejeu, ou de l'étape 6.
- **Charge servie** : 108 par seconde au lieu de 200 (§ 4).
- **Étiquette** posée après l'échec observé.
  - Les résultats gardent les noms d'avant l'étiquette, comme le premier passage de l'étape 3.
  - Un second passage sous le nom définitif est proposé (§ 4).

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

- La machine hôte était saturée (§ 4) : charge servie de 108 par seconde, au lieu des 200 prévues.
- L'horloge est fixée à T0 (§ 4.1) : vues du serveur, les entrées n'expirent jamais. La durée de vie
  de 5 min (§ 1.2) n'est pas éprouvée, seule la limite de 1 000 entrées l'est.
- VmRSS compte plus que le tas JavaScript : le code, les tampons et, après le premier instantané, les
  structures de V8 qui suivent les objets. Les instantanés ne mesurent que le tas. Les deux mesures
  vont dans le même sens.
- Les fenêtres du critère A3 ont 26 et 15 relevés au lieu de 30 (§ 4). Les médianes restent
  robustes : la plus petite valeur entre 25 et 30 min (369 120 kB) dépasse la plus grande entre 5 et
  10 min (299 336 kB).
- S1 (étape 2) le laissait prévoir : VmRSS y était passée de 116 308 à 363 516 kB en 1 min, pour
  152 192 estimations différentes. S1 n'était pas conçu pour mesurer la mémoire.

## 9. Durées

Mesure : 30 min 17 s de charge, puis 10 min 15 s pour le second instantané. Analyse des instantanés :
11 s. Au total, environ 45 min.
