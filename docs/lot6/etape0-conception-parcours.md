# Lot 6 — Étape 0 : conception des parcours de bout en bout

Auteur : Jovanny (G03). Référence unique : cahier des charges v1.0, § 1, § 2.1 à 2.9, § 4.1, § 5.

Demande de l'énoncé : au moins cinq parcours Playwright qui font intervenir les trois rôles
(passager, chauffeur, administrateur), organisés en page objects (séance 12). Fichiers de test :
étape 3. Outillage : [étape 1](etape1-outillage.md).

## 1. Principes

- **Peu de tests, sur les parcours critiques** (séance 12, diapo 284) : cinq parcours, un par grande
  fonction visible à l'écran. Le détail des règles (classes, limites, tables de décision) reste aux
  lots 3 et 4.
- **L'écran ne sert qu'à ce que le parcours vérifie** ; le reste se prépare par l'API (diapo 284) :
  une course déjà payée pour P4, une course payée de Jean-Paul pour P5.
- **Données isolées** : `POST /api/test/reset` avant chaque test (CdC § 4.1).
- **Horloge fixée** : en-tête `X-Test-Now` (CdC § 4.1) sur toutes les requêtes, T0 = 23/11/2026 à
  10 h 00 à Douala, le même T0 qu'au lot 4 (injection d'horloge, séance 9, diapo 205).
- **Un navigateur par acteur** : la session est rangée dans le `localStorage`, donc le passager et le
  chauffeur ont chacun leur contexte dans le même test. La page d'une course ne se rafraîchit pas
  seule : l'autre acteur recharge la sienne.
- **Sélecteurs stables** (diapo 282) : `data-testid` de l'interface, jamais de XPath ; assertions
  qui attendent, aucune pause.
- **Étiquette `ANO-<exigence>`** (convention des lots 3 et 4) : posée seulement après un échec
  observé sur G03, jamais déduite du code.

## 2. Modèle de test (séance 3, diapo 59)

- DE : données de démonstration remises à zéro (§ 5), horloge T0, saisies de l'acteur.
- g : l'application entière vue par le navigateur (interface, API, passerelle simulée).
- RA : ce que l'écran affiche (état, montant, messages, lignes), complété par l'observabilité du
  § 4.1 (débits acceptés par la passerelle) et par le statut HTTP quand le CdC le fixe.
- N : égalité exacte, Tol = 0 sur les montants (diapo 49) et les distances ; Tol = 0,05 sur la note
  moyenne, affichée à une décimale.

DE qui ne figurent pas en entier au § 5, lues dans les données de démonstration de l'application
(ce sont des entrées, pas des résultats attendus) : chf-1 a 12 notes de total 55 (« ≈ 4,6 » au § 5) ;
crs-demo-1 est la course d'Aïcha avec Paul Ngô, 600 FCFA, commission 90, note 5, avec un
commentaire. Quand l'attendu en dépend, l'étape 3 le mesure par différence, avant / après
(statistiques, débits, avis), comme au lot 4.

## 3. Parcours

Sauf mention contraire : départ (4,0511 ; 9,7679) et arrivée (4,0612 ; 9,7861), les valeurs que
proposent les formulaires ; attente 0 s ; instant T0. Les courses préparées par l'API suivent le
méridien du départ (solution manufacturée, comme au lot 4 : la haversine y vaut R·Δφ).

### P1 — Estimation (visiteur ; F3)

| Id | Situation | Attendu | Exigences |
|---|---|---|---|
| P1a | valeurs proposées, de jour | 2 888 m, 600 FCFA | EF-TAR-01 à 05, 07, 09 |
| P1b | horloge à 23 h 00 UTC, minuit à Douala | 2 888 m, 800 FCFA | EF-TAR-06, 07 |
| P1c | arrivée (4,4 ; 9,7679) | « distance hors zone », aucun résultat | EF-TAR-08 |

P1a : haversine 2 310,05 m ; × 1,25 = 2 887,57, arrondi à 2 888 m ; ⌈(2 888 − 1 000) / 500⌉ = 4
tranches ; 300 + 4 × 75 = 600 FCFA. P1b : 600 × 130 / 100 = 780, arrondi à 800 (exemple du CdC).
P1c : 38 796 m bruts, 48 495 m estimés ; les deux dépassent 30 000 m.

### P2 — Commande et suivi d'une course (passager et chauffeur ; F4, F5, F7)

| Id | Situation | Attendu | Exigences |
|---|---|---|---|
| P2a | Aïcha commande par le formulaire, puis « Trouver un chauffeur » | DEMANDEE, puis ACCEPTEE avec Paul Ngô | F5 (créer), EF-ATT-01, 02, 04 |
| | Paul Ngô, dans son navigateur : « Je suis arrivé », « Démarrer », « Terminer » | ARRIVEE, EN_COURS, TERMINEE | F5 |
| | Aïcha recharge sa page et paie par MTN | 525 FCFA, puis PAYEE ; exactement un débit de 525 FCFA | EF-PAI-01 à 03, 05 |
| P2b | départ (4,10 ; 9,60), « Trouver un chauffeur » | message d'erreur (409), la course reste DEMANDEE | EF-ATT-03 |
| P2c | Jean-Paul ouvre la course d'Aïcha (crs-demo-1) | refus 403, aucun détail de la course | EF-CYC-02, ENF-SEC-01 |
| P2d | parcours P2a, distance affichée après « Terminer » | 2 310 m | EF-PAI-01 |

P2a : Paul Ngô est le seul chauffeur éligible à 3 km (au point de départ, note ≈ 4,6). L'interface
termine avec une trace de 21 points en ligne droite : 2 310 m, 3 tranches, 300 + 225 = 525 FCFA ;
commission 78,75, arrondie à 79 (exemple du CdC). P2b : aucun chauffeur à moins de 3 km.

### P3 — Inscription d'un chauffeur avec saisies erronées (visiteur, puis chauffeur ; F1, F2)

| Id | Situation | Attendu | Exigences |
|---|---|---|---|
| P3a | les 7 champs faux : « 1abc », « 699123456 », « court », « LT12345 », « LT123AB », « 14/05/1990 », « 2010 » | 7 messages, un par champ, et le message général ; aucune confirmation | EF-CHF-01 à 05, 07, 09 ; format AAAA-MM-JJ (F1) |
| | correction : « Jean-Paul Mbida », « +237699123456 », « secret-2026 », « LT1234567 », « CE 4567 CD », « 1990-05-14 », « 2022 » | « Inscription enregistrée. », plus aucune erreur | EF-CHF-11 |
| | le nouveau chauffeur se connecte ; un visiteur ouvre sa page publique | « Connecté (chauffeur) » ; 0 course, pas de note, aucun avis | EF-AUT-02, EF-CHF-11 |
| P3b | téléphone déjà utilisé (+237699000001) | refus (409), message d'erreur, aucune confirmation | EF-CHF-10 |

P3a met les sept champs en défaut à la fois, parce qu'EF-CHF-09 exige que la réponse les liste
tous. Chaque champ n'est faux que d'une façon : une classe invalide par champ (diapo 90). Les
classes, une par cas, sont testées au lot 3. Année de moto : à T0, l'intervalle valide est
[2017 ; 2026] (EF-CHF-07).

### P4 — Notation et affichage des avis (passager, puis visiteur ; F8)

| Id | Situation | Attendu | Exigences |
|---|---|---|---|
| P4a | course PAYEE d'Aïcha avec Paul Ngô, préparée par l'API ; Aïcha note 2, commentaire « Trajet rapide, casque fourni » | le formulaire de notation disparaît | EF-NOT-01 |
| | un visiteur ouvre la page de Paul Ngô | un avis de plus (2 avec celui de crs-demo-1), dont le nouveau commentaire ; note 4.4 | EF-NOT-02, 03 |
| P4b | même parcours, commentaire `<img src=x onerror=alert('XSS')>` | commentaire affiché tel quel, comme du texte ; aucune boîte de dialogue ; aucune image dans l'avis | EF-NOT-03, ENF-SEC-03 |

P4a : (55 + 2) / 13 = 4,385, affiché 4.4 ; Tol 0,05. P4b : charge XSS de la séance 13 (diapo 308) ;
l'oracle ne demande pas un échappement précis, seulement que rien ne soit interprété.

### P5 — Back-office (administrateur ; F9)

| Id | Situation | Attendu | Exigences |
|---|---|---|---|
| P5a | course PAYEE de Jean-Paul avec Paul Ngô, préparée par l'API, trace (4,0511 ; 9,7679) → (4,0745 ; 9,7679) | 600 FCFA, commission 90 ; distance non vérifiée (voir sous le tableau) | EF-PAI-02, 05 |
| | statistiques | +1 course, +600, +90 (2 / 1 200 / 180 avec crs-demo-1) | EF-ADM-02 |
| | filtre PAYEE ; filtre ANNULEE | 2 lignes ; 0 ligne | EF-ADM-01 |
| | recherche « ESSOMBA » ; « ngô » ; « .* » | 1 ligne (casse ignorée) ; 2 (même chauffeur) ; 0 (q traité comme du texte) | EF-ADM-01 |
| P5b | Aïcha ouvre /admin | message d'erreur (403), ni statistiques ni lignes | EF-AUT-03 |
| P5c | même parcours, course de 525 FCFA (trace de 2 400,3 m) | commissions +79 (169 avec crs-demo-1) | EF-PAI-05, EF-ADM-02 |

P5a : la trace mesure 2 601,96 m, soit 2 602 m arrondis mais 2 601 m tronqués. P5a ne vérifie donc
pas la distance, objet de P2d ; le montant (600 FCFA) et la commission (90) sont les mêmes dans les
deux cas. Correction du 08/12, faite en écrivant les tests (étape 3).

P5c : 2 400,3 m, car arrondi et troncature donnent tous deux 2 400 m. Un défaut de la distance
(P2d) ne peut donc pas fausser ce test, qui ne vise que la commission (« un test, une cause », lot 4).

## 4. Variantes visant un défaut

Quatre variantes, retenues le 07/12 parce que l'écran y montre ce qu'un test unitaire ne montre pas.
Elles visent un écart au CdC repéré en explorant l'application ; elles ne prendront l'étiquette
`ANO-` qu'après avoir échoué sur G03 (étape 3).

| Id | Exigence | Écart attendu sur G03 | Coordination |
|---|---|---|---|
| P2c | EF-CYC-02 | la course d'Aïcha s'affiche pour Jean-Paul | même défaut que ANO-EF-CYC-02 (lot 4, André) : un seul rapport d'anomalie |
| P2d | EF-PAI-01 | 2 300 m affichés (troncature par segment) | même défaut que ANO-EF-PAI-01 (lot 4) : un seul rapport |
| P4b | EF-NOT-03 | le script du commentaire s'exécute | lot 8 : un test Vitest de l'injection de contenu en plus |
| P5c | EF-PAI-05 | 168 au lieu de 169 (commission tronquée) | même défaut que ANO-EF-PAI-05 (lot 4) : un seul rapport |

## 5. Écarté, et pourquoi

- **Six variantes facultatives**, sur des règles déjà testées une à une aux lots 3 et 4 : nom
  « Hervé N'Diaye » (EF-CHF-01), téléphone à 8 chiffres (EF-CHF-02), naissance le 24/11/2005
  (EF-CHF-06), estimation à 22 h 30 (EF-TAR-06), attente de 240 s (EF-TAR-04), annulation après
  l'arrivée du chauffeur (F6, R4).
- **Double paiement par double clic** : le résultat dépendrait de l'ordre d'arrivée des deux
  requêtes, donc le test serait instable (diapo 204). La concurrence se teste au niveau de l'API
  (lot 5) et du modèle TLA+ (lot 9).
- **Expiration du jeton, secret, journal, cache, nombre de lectures** : rien de cela ne se voit à
  l'écran (lots 4, 7 et 8).

## 6. Vérification des résultats attendus

- Calculés à la main dans la fiche, puis recalculés à partir du seul CdC par trois agents d'IA
  indépendants, chacun avec un outil différent et sans lire `src/`, `tests/` ni `docs/` :
  - Node.js, double précision, arrondis contre-vérifiés en décimal exact (BigInt) ;
  - Python `decimal` à 80 chiffres, séries trigonométriques écrites à la main ;
  - `bc -l`, scale = 40.
- Chaque outil a d'abord rejoué les exemples du CdC : 600, 500, 625, 800 FCFA ; commissions 90, 83
  et 79.
- Résultat : 44 valeurs sur 44 identiques dans les trois recalculs, aucun désaccord.
- Erreur de la fiche repérée : P5 annonçait 2 702 m ; la trace mesure 2 602 m (Δφ = 0,0234°).
  Montant et commission inchangés (600 et 90). Corrigée en préparant le recalcul, puis confirmée par
  les trois outils.

Ambiguïtés relevées (à transmettre au lot 2) :
- P1 : EF-TAR-03 parle de « distance » ; lecture retenue : la distance estimée (celle de la réponse,
  EF-TAR-09). Sur la distance brute, P1a vaudrait 525 et P1b 700.
- P1 : 2 888 m n'a que 0,067 m de marge. Arrondir d'abord la distance brute (2 310 × 1,25 =
  2 887,5) puis tronquer donnerait 2 887 m ; le montant reste 600 (800 de nuit).
- P1c : la limite de 30 000 m s'applique-t-elle à la distance brute ou estimée ? 422 dans les deux cas.
- P3a : « 14/05/1990 » est invalide par le format AAAA-MM-JJ de la liste des champs de F1, pas par une
  exigence numérotée.
- P4a : si la note de crs-demo-1 s'ajoutait aux 12 notes, 62 / 14 = 4,43 : toujours 4.4 affiché.
- P5 : EF-ADM-02 ne définit pas `chiffreAffaires` ; lecture retenue : somme des montants des courses
  PAYEE.
- P5 : la recherche « ngô » suppose la même forme Unicode (NFC) pour la saisie et les noms.
- P2a : le CdC ne dit pas si la remise à zéro laisse un débit pour crs-demo-1 ; les débits se
  comptent donc avant / après le paiement.

## 7. Arborescence

- `tests/e2e/pages/` : un page object par écran.
- `tests/e2e/outils/` : données du CdC, préparation par l'API, fixtures.
- Un fichier de test par parcours (étape 3).
