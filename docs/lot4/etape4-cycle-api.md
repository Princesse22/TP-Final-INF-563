# Lot 4 — Étape 4 : API, cycle de vie d'une course (F5) et droits d'accès

Auteur : André (G03). Référence unique : cahier des charges v1.0, § 2.5, § 2.2 (EF-AUT-03), § 4.

Fichiers :
- `tests/helpers/courses.ts` — assistant `amenerA(etat)` (amène une course dans un état par les
  vraies routes) ;
- `tests/api/cycle.api.test.ts` — 128 tests (125 conformes, 3 `ANO-`).

## 1. Plan du lot 4 (16 points d'accès)

| # | Route | Accès | Fichier prévu |
|---|---|---|---|
| 1-2 | `POST /api/auth/inscription`, `/connexion` | public | auth-estimation |
| 3-4 | `POST /api/chauffeurs`, `GET /api/chauffeurs/:id` | public | chauffeurs-admin |
| 5 | `POST /api/estimations` | public | auth-estimation |
| 6 | `POST /api/courses` | passager | **cycle (ici)** |
| 7 | `GET /api/courses/:id` | passager, chauffeur, admin concernés | **cycle (ici)** |
| 8-14 | `POST /api/courses/:id/{attribuer…noter}` | selon F5 | **cycle (ici)**, puis annulation, paiement-notation |
| 15-16 | `GET /api/admin/courses`, `/stats` | admin | chauffeurs-admin |

Répartition avec les autres lots : paiement en détail (pannes, comptabilité, concurrence) →
Princesse, lot 5 ; jetons forgés, XSS, fuzzing → Kevin, lot 8. Ici : statuts, état, droits.

## 2. Modèle de test

- DE : une course amenée dans un état par `amenerA`, un acteur (jeton), une action au corps valide.
- g : la route `POST /api/courses/:id/:action` (ou `GET /api/courses/:id`).
- RA : le statut HTTP **et** l'état de la course relu ensuite par l'administrateur.
- N : égalité du couple { statut, état } ; Tol = 0.

Trois choix pour qu'un refus ne puisse venir que de ce qu'on teste :
1. action interdite appelée par l'acteur qui aurait le droit de la faire → 409 (pas de
   concurrence 403 / 409, dont l'ordre n'est pas spécifié) ;
2. corps toujours valide → jamais un 400 à la place d'un 409 ;
3. après chaque refus, état relu inchangé (un 409 après modification serait un défaut).

## 3. Matrice état × action (CdC § 2.5)

✅ permise (état d'arrivée) · ⛔ refusée, 409 · ❓ refus attendu, 403 ou 409 (non tranché)

| État \ Action | attribuer | arriver | démarrer | terminer | payer | annuler (pass.) | annuler (chauf.) | noter |
|---|---|---|---|---|---|---|---|---|
| DEMANDEE | ✅ ACCEPTEE | ❓ | ❓ | ❓ | ⛔ | ✅ ANNULEE | ❓ | ⛔ |
| ACCEPTEE | ⛔ | ✅ ARRIVEE | ⛔ | ⛔ | ⛔ | ✅ ANNULEE | ✅ ANNULEE | ⛔ |
| ARRIVEE | ⛔ | ⛔ | ✅ EN_COURS | ⛔ | ⛔ | ✅ ANNULEE | ✅ ANNULEE | ⛔ |
| EN_COURS | ⛔ | ⛔ | ⛔ | ✅ TERMINEE | ⛔ | ⛔ | ⛔ | ⛔ |
| TERMINEE | ⛔ | ⛔ | ⛔ | ⛔ | ✅ PAYEE | ⛔ | ⛔ | ⛔ |
| PAIEMENT_EN_COURS | ⛔ | ⛔ | ⛔ | ⛔ | ⛔ | ⛔ | ⛔ | ⛔ |
| PAYEE | ⛔ | ⛔ | ⛔ | ⛔ | ⛔ | ⛔ | ⛔ | ✅ PAYEE |
| ANNULEE | ⛔ | ⛔ | **⛔ ANO** | ⛔ | ⛔ | ⛔ | ⛔ | ⛔ |

64 cases : 11 permises, 4 ambiguës, 49 refusées (409).

Ambiguïté (à transmettre au lot 2) : en DEMANDEE, aucun chauffeur n'est assigné ; pour une action
« chauffeur », le CdC ne dit pas si l'on répond 403 (pas le chauffeur assigné) ou 409 (mauvais état).

ANNULEE est atteint par annulation du passager depuis ACCEPTEE : un chauffeur reste assigné, donc
les actions « chauffeur » ont un acteur légitime et le 409 est attendu sans ambiguïté.

### État transitoire PAIEMENT_EN_COURS (injection de latence)

- Passerelle simulée réglée à 100 ms (`POST /api/test/passerelle`) ; délai max des tests 200 ms :
  100 ms de marge contre un 504 parasite sur une machine lente.
- Paiement lancé sans être attendu ; l'état est interrogé toutes les 5 ms (≤ 80 ms) jusqu'à
  PAIEMENT_EN_COURS (précondition vérifiée) ; l'autre action est tentée ; puis on attend le paiement.
- Attendu : 409 pour l'action, paiement 200, état final PAYEE, **exactement un nouveau débit**.
- Les débits de la passerelle ne portent pas l'identifiant de la course : comptage avant / après.

## 4. Acteurs non autorisés (EF-AUT-03)

Pour chaque transition permise : autre passager, autre chauffeur, administrateur → 403 ;
sans jeton, jeton invalide → 401 ; plus l'« autre rôle » de la course quand il n'a pas le droit
(passager pour arriver / démarrer / terminer ; chauffeur assigné pour payer / noter ; chauffeur
non assigné en DEMANDEE). État relu inchangé dans tous les cas. 52 cas.

## 5. Lecture d'une course (EF-CYC-02) et création (route 6)

| Lecteur (course ACCEPTEE) | Attendu | G03 |
|---|---|---|
| passager de la course, chauffeur assigné, administrateur | 200 (id et état vérifiés) | PASS |
| autre passager | 403 | **200 — ANO-EF-CYC-02** |
| autre chauffeur | 403 | **200 — ANO-EF-CYC-02** |
| sans jeton, jeton invalide | 401 | PASS |
| administrateur, course inexistante | 404 | PASS |

Création : passager 201 (état DEMANDEE) ; chauffeur, administrateur 403 ; sans jeton 401. PASS.

## 6. Résultats sur G03

128 tests : 125 conformes PASS, 3 `ANO-` FAIL (stable sur 3 exécutions).

**ANO-EF-CYC-01 — une course annulée peut démarrer.**
- Étapes : course annulée par le passager depuis ACCEPTEE ; le chauffeur assigné appelle
  `POST /api/courses/:id/demarrer`.
- Attendu : 409, état ANNULEE (EF-CYC-01 : état final). Obtenu : 200, état EN_COURS.
- Toutes les autres actions depuis ANNULEE sont bien refusées : seul « démarrer » échappe.
- Lien lot 9 : propriété TLA+ « une course annulée ne démarre jamais ».
- Sévérité : élevée (course facturable après annulation ; frais d'annulation et paiement possibles
  sur la même course).

**ANO-EF-CYC-02 — n'importe quel utilisateur connecté lit la course d'un autre.**
- Étapes : course ACCEPTEE de pas-1 ; `GET /api/courses/:id` avec le jeton de pas-2 ou d'un
  chauffeur non assigné.
- Attendu : 403 (EF-CYC-02, ENF-SEC-01). Obtenu : 200 avec la course complète (positions de départ
  et d'arrivée, noms).
- Sévérité : élevée (confidentialité, données personnelles, loi n° 2024/017).

## 7. Erreur de conception corrigée (journal IA)

Premier passage : les 8 cas PAIEMENT_EN_COURS échouaient sur « nouveaux débits = 1 ». Cause : le
test filtrait les débits de la passerelle par identifiant de course, champ qui n'existe pas (un
débit contient téléphone, montant, opérateur, date). Repéré parce que l'échec touchait les 8
actions à la fois avec les statuts corrects. Corrigé par un comptage avant / après. Même passe :
latence réduite de 150 à 100 ms et attente fixe remplacée par une interrogation de l'état, pour
éviter un faux positif dû au timing en CI.

## 8. Observation hors périmètre (transmise au lot 8)

Le journal applicatif écrit, à chaque connexion, le numéro de téléphone complet et le mot de passe
en clair (`connexion {"telephone":"+2376990000…","motDePasse":"…"}`) : contraire à ENF-CONF-01.

## 9. Durée

≈ 40 s pour le fichier : chaque test se connecte avec 6 comptes (hachage scrypt volontairement lent).
