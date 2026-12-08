# Lot 6 — Étape 3 : les cinq parcours

Auteur : Jovanny (G03). Référence unique : cahier des charges v1.0, § 1, § 1.2, § 2.1 à 2.9, § 3,
§ 4.1, § 5.

Fichiers — 14 tests (10 conformes, 4 `ANO-`) :
- `tests/e2e/p1-estimation.spec.ts` — P1, 3 tests ;
- `tests/e2e/p2-commande-suivi.spec.ts` — P2, 4 tests (2 `ANO-`) ;
- `tests/e2e/p3-inscription-chauffeur.spec.ts` — P3, 2 tests ;
- `tests/e2e/p4-notation-avis.spec.ts` — P4, 2 tests (1 `ANO-`) ;
- `tests/e2e/p5-back-office.spec.ts` — P5, 3 tests (1 `ANO-`).

L'exemple fourni (`tests/e2e/estimation.spec.ts`), qui vérifiait seulement que le montant affiché
est un nombre, est remplacé par P1.

Conception : [étape 0](etape0-conception-parcours.md). Outillage : [étape 1](etape1-outillage.md).
Page objects : [étape 2](etape2-page-objects.md).

## 1. Écriture

- Un fichier par parcours, ses tests dans un `describe`, un test par ligne de la fiche (P1a à P5c).
  P1b est dans un `describe` « de nuit » qui règle l'horloge (`test.use`, en-tête `X-Test-Now`).
  L'en-tête de chaque fichier donne DE, g, RA et N (séance 3, diapo 59) et les paragraphes du CdC.
- Titre : `<Id> <situation> → <attendu>` ; une anomalie : `ANO-<exigence> <Id> …`, comme aux lots 3
  et 4. `--grep "ANO-"` lit aussi le nom du fichier et celui du `describe` : `ANO-` n'apparaît que
  dans les titres des tests.
- Chaque test vérifie le statut HTTP quand le CdC le fixe, puis ce que l'écran affiche.
- Une course préparée par l'API vérifie d'abord son chauffeur (« précondition : Paul Ngô assigné »).
  Une attribution inattendue fait alors échouer la précondition, sans fausser le résultat vérifié.

## 2. Résultats sur G03 (08/12/2026)

| Id | Situation | Attendu | G03 |
|---|---|---|---|
| P1a | de jour, (4,0511 ; 9,7679) → (4,0612 ; 9,7861) | 2 888 m, 600 FCFA | PASS |
| P1b | même trajet, à minuit à Douala | 2 888 m, 800 FCFA | PASS |
| P1c | arrivée (4,4 ; 9,7679) | 422 « distance hors zone », aucun résultat | PASS |
| P2a | Aïcha commande ; Paul Ngô arrive, démarre, termine ; Aïcha paie par MTN | ACCEPTEE avec Paul Ngô, puis PAYEE ; 525 FCFA ; un seul débit, de 525 FCFA | PASS |
| P2b | départ (4,10 ; 9,60) | 409, message, la course reste DEMANDEE | PASS |
| P2c | Jean-Paul ouvre crs-demo-1 | **403, rien d'affiché** | **200, course d'Aïcha affichée — ANO-EF-CYC-02** |
| P2d | « Terminer » avec la trace de l'interface | **2 310 m** | **2 300 m — ANO-EF-PAI-01** |
| P3a | sept champs faux, puis corrigés ; connexion ; page publique | 400 et 7 messages ; 201 ; « Connecté (chauffeur) » ; 0 course, « — », aucun avis | PASS |
| P3b | téléphone de Paul Ngô | 409, message, aucune confirmation | PASS |
| P4a | note 2, commentaire « Trajet rapide, casque fourni » | formulaire retiré ; un avis de plus ; note 4.4 | PASS |
| P4b | commentaire `<img src=x onerror=alert('XSS')>` | **affiché tel quel, aucun script** | **alerte « XSS », balise interprétée — ANO-EF-NOT-03** |
| P5a | course payée de Jean-Paul | statistiques +1 / +600 / +90 ; PAYEE 2, ANNULEE 0 ; « ESSOMBA » 1, « ngô » 2, « .* » 0 | PASS |
| P5b | Aïcha ouvre /admin | 403, ni statistiques ni courses | PASS |
| P5c | course de 525 FCFA | **commissions +79** | **+78 (168 au lieu de 169) — ANO-EF-PAI-05** |

- P2a passe alors que sa distance est fausse sur G03 (2 300 m, voir P2d) : 2 300 m et 2 310 m font
  les mêmes 3 tranches, donc 525 FCFA. P2a vérifie le paiement, et P2d seul la distance (« un test,
  une cause », comme au lot 4).
- P1b ne vise pas le fuseau horaire : à minuit à Douala, il est 23 h UTC, la nuit dans les deux
  fuseaux. Les limites de 22 h et de 6 h sont testées au lot 3 (EF-TAR-06).

## 3. Écarts à la fiche de l'étape 0

- **P5a ne vérifie plus la distance.** La trace mesure 2 601,96 m, soit 2 602 m arrondis mais
  2 601 m tronqués : la vérifier ferait échouer P5a sur le défaut de P2d. Le montant (600 FCFA) et
  la commission (90) sont les mêmes dans les deux cas. Fiche corrigée le 08/12.
- **P2d prépare sa course par l'API jusqu'à EN_COURS** : seul « Terminer » passe par l'écran,
  puisque c'est lui qui envoie la trace (diapo 284).
- **P1 saisit les points.** Ce sont les valeurs que propose le formulaire, mais le test ne dépend
  pas de ces valeurs par défaut, que le CdC ne fixe pas.
- **Mesures par différence**, comme au lot 4 : débits (P2a), avis (P4a), statistiques (P5a, P5c).
- **Gardées en valeurs absolues**, à partir de données lues dans l'application et listées au § 2
  de la fiche : la note 4.4 (12 notes de total 55) et « ngô » → 2 lignes (crs-demo-1 a Paul Ngô
  pour chauffeur).

## 4. Défauts révélés

**ANO-EF-CYC-02 — un passager voit la course d'un autre passager (P2c).**
- Étapes : Jean-Paul se connecte et ouvre `/courses/crs-demo-1`, la course payée d'Aïcha.
- Attendu : refus 403, rien d'affiché (EF-CYC-02, ENF-SEC-01). Obtenu : lecture 200 ; la page
  affiche l'état (PAYEE), le chauffeur (Paul Ngô), la distance (2 600 m) et le montant (600 FCFA).
- Technique : parcours de bout en bout avec un acteur non autorisé ; ce que l'utilisateur voit, en
  plus du statut.
- Sévérité : élevée, comme au lot 4 (confidentialité, données personnelles, loi n° 2024/017).
- Même défaut que ANO-EF-CYC-02 du lot 4 (André, course ACCEPTEE lue par l'API) : un seul rapport
  d'anomalie, qui cite les deux tests.

**ANO-EF-PAI-01 — la distance facturée n'est pas l'arrondi de la somme des segments (P2d).**
- Étapes : course d'Aïcha avec Paul Ngô, préparée par l'API jusqu'à EN_COURS ; Paul Ngô clique sur
  « Terminer ». L'interface envoie une trace de 21 points en ligne droite, de (4,0511 ; 9,7679) à
  (4,0612 ; 9,7861).
- Attendu : 2 310 m (somme des segments : 2 310,05 m ; EF-PAI-01). Obtenu : « Distance : 2300 m ».
- Lecture : tronquer chacun des 20 segments (≈ 115,5 m) au mètre donne exactement 2 300 m ; les
  arrondir donnerait 2 320 m. Même lecture qu'au lot 4 : troncature, segment par segment.
- Sur ce trajet, le montant ne change pas (525 FCFA, même tranche) : l'utilisateur ne voit l'écart
  que dans la distance affichée.
- Technique : trace produite par l'interface ; attendu recalculé par trois outils (étape 0, § 6),
  puis par un script de contrôle.
- Sévérité : moyenne, comme au lot 4.
- Même défaut que ANO-EF-PAI-01 du lot 4 (André), à coordonner aussi avec le lot 5 (Princesse,
  « distance facturée ») : un seul rapport d'anomalie.

**ANO-EF-NOT-03 — un commentaire est interprété comme du HTML sur la page publique du chauffeur (P4b).**
- Étapes : course payée d'Aïcha avec Paul Ngô, préparée par l'API ; Aïcha la note 2 avec le
  commentaire `<img src=x onerror=alert('XSS')>` ; un visiteur ouvre `/chauffeurs/chf-1`.
- Attendu : le commentaire affiché tel quel, comme du texte ; aucun script exécuté (EF-NOT-03,
  ENF-SEC-03). Obtenu : une boîte d'alerte « XSS » s'ouvre, ce qui ne peut venir que de l'attribut
  `onerror` ; l'avis n'affiche que « ★★ » : la balise a été interprétée au lieu d'être affichée.
- Technique : charge XSS de la séance 13 (diapo 308) ; observation des boîtes de dialogue, des
  balises de l'avis et du texte affiché.
- Sévérité : élevée (XSS stockée : le script s'exécute chez tout visiteur de la page publique ; le
  jeton de session, rangé dans le `localStorage` du même site, lui serait accessible).
- Nouveau défaut, que le lot 4 renvoyait au lot 8 : un test Vitest de l'injection de contenu y
  sera ajouté.

**ANO-EF-PAI-05 — la commission est tronquée au lieu d'être arrondie (P5c).**
- Étapes : course payée de Jean-Paul avec Paul Ngô, préparée par l'API, trace de 2 400,3 m
  (525 FCFA) ; l'administrateur ouvre le back-office.
- Attendu : commissions +79 (78,75 arrondi, exemple du CdC ; EF-PAI-05, EF-ADM-02). Obtenu : +78
  (168 au lieu de 169). Le montant affiché est bien de 525 FCFA.
- Technique : valeur limite de l'arrondi (partie décimale 0,75) ; trace de 2 400,3 m, que
  l'arrondi et la troncature ramènent tous deux à 2 400 m : la distance ne peut pas fausser le test.
- Sévérité : moyenne, comme au lot 4.
- Même défaut que ANO-EF-PAI-05 du lot 4 (André) : un seul rapport d'anomalie.

## 5. Contrôles

- `npm run typecheck` passe.
- Attendus recalculés avant l'exécution par un script Node.js hors du dépôt, en plus des trois
  recalculs de l'étape 0 : 2 888 m, 600 et 800 FCFA ; 38 796 m bruts pour P1c ; trace de
  l'interface 2 310,05 m (2 300 m tronquée segment par segment, 2 320 m arrondie) ; 2 601,96 m ;
  2 400,30 m ; 525 FCFA et commission 79 ; note 4,38.
- Premier passage sur G03 : les 10 tests conformes passent, les 4 variantes échouent. Avant de poser
  l'étiquette `ANO-`, chaque échec a été relu dans sa capture et dans l'instantané de la page : il
  vient du défaut visé, pas du test.
- Second passage, par les scripts (préfixe `PATH=/usr/local/bin:$PATH`, voir l'étape 1) :
  `npm run test:e2e:conforme` 10 sur 10 ; `npm run test:e2e:ano` 4 échecs sur 4, mêmes valeurs
  obtenues.
- Relecture : une référence au cours inventée (« séance 4 » devant la diapo 90) a été retirée ; le
  commentaire de P2d présentait une cause supposée comme observée, il a été reformulé.
- Reste à faire (étape 4) : stabilité sur trois exécutions ; contrôle des faux positifs sur une
  copie corrigée, hors du dépôt.

## 6. Durée

Les cinq parcours : 1 min 19 s, compilation comprise. Sur G03, P2d et P5c durent de 6 à 10 s : leur
assertion attend 5 s avant d'échouer.
