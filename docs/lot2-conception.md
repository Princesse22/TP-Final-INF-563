# Lot 2 — Dossier de conception des tests (BendSkin Go, groupe G03)

Référence unique : *Cahier des charges BendSkin Go, version 1.0*. Techniques : séances 3 (modèle d'un test, oracle) et 4 (classes d'équivalence, valeurs limites, tables de décision, transitions d'états).

## 0. Conventions

**Modèle d'un test (séance 3).** Chaque cas précise : données d'entrée (DE), résultat attendu (RA), oracle (O), tolérance (Tol), mesure d'erreur (N).

| Type de résultat | Oracle | Tol | N |
|---|---|---|---|
| Montant en FCFA, nombre de tranches ou de minutes | Égalité exacte avec la valeur calculée **à la main d'après le cahier des charges** | 0 | \|obtenu − attendu\| (FCFA entiers : le FCFA n'a pas de sous-unité) |
| Statut HTTP, champ d'erreur, état d'une course, booléen | Égalité avec la valeur exigée | 0 | Binaire : 0 si égal, 1 sinon |
| Distance flottante (lot 5) | Propriétés, référence différentielle | Justifiée dans le lot 5 | Erreur relative |

**Règles de conception.**
- **Une seule classe invalide par cas de test** (séance 4) : les autres champs restent valides, sinon la première erreur masque la seconde. Exception voulue : le test de EF-CHF-09, qui vérifie que *toutes* les erreurs sont listées.
- **Aucune règle inventée.** Une contrainte absente du cahier des charges (majuscule obligatoire dans le mot de passe, nom qui ne finit pas par un tiret…) n'est **pas** testée comme invalide : un tel test échouerait sur une version conforme (faux positif).
- **Horloge maîtrisée.** Toutes les dates passent par l'en-tête `X-Test-Now` ou le paramètre `heure`, écrits en UTC ; l'application doit raisonner en heure de Douala (UTC+1, ENF-HOR-01). Les tests tournent avec `TZ=UTC`.

---

## 1. F1 — Inscription d'un chauffeur (`POST /api/chauffeurs`)

**Données valides de référence**, modifiées un champ à la fois :
`nom = "Paul Ngô"`, `telephone = "+237699123456"`, `motDePasse = "motdepasse"`, `permis = "LT1234567"`, `plaque = "LT 123 AB"`, `dateNaissance = "1990-05-14"`, `anneeMoto = 2022`, `position = {lat: 4.05, lon: 9.76}`. Date d'inscription : `X-Test-Now = 2026-11-23T10:00:00Z` (23/11/2026, 11 h à Douala).

**Oracle commun.** Valide → **201** et `{ id }`. Invalide → **400**, et `erreurs` contient **le champ concerné** (et lui seul, puisqu'un seul champ est invalide).

### 1.1 Nom (EF-CHF-01)

| Classe | Exemples | Attendu |
|---|---|---|
| V1 Lettres simples | `Fotso` | 201 |
| V2 **Lettres accentuées** | `Paul Ngô`, `Bétí`, `François` | 201 |
| V3 **Apostrophe** | `Hervé N'Diaye` | 201 |
| V4 **Tiret** | `Jean-Paul` | 201 |
| V5 Espace | `Marie Claire` | 201 |
| I1 Commence par un chiffre | `1Paul` | 400 `nom` |
| I2 Commence par un symbole ou un séparateur | `#Paul`, `-Paul`, `'Paul`, ` Paul` | 400 `nom` |
| I3 Contient un chiffre | `Paul2` | 400 `nom` |
| I4 Contient un caractère non autorisé | `Paul@`, `Paul<b>` | 400 `nom` |
| I5 Absent ou non textuel | champ absent, `123` (nombre) | 400 `nom` |

| Valeur limite (longueur) | Exemple | Attendu |
|---|---|---|
| 1 caractère | `P` | 400 |
| **1 caractère accentué** | `É` | 400 |
| 2 caractères | `Al` | 201 |
| **2 caractères dont un accent** | `Éa` | 201 |
| 50 caractères | `A` + 49 × `a` | 201 |
| 51 caractères | `A` + 50 × `a` | 400 |

*Remarque : `Jean-` (tiret final) n'est interdit par aucune exigence ; il n'est pas testé comme invalide.*

### 1.2 Téléphone (EF-CHF-02, EF-CHF-10)

| Classe | Exemple | Attendu |
|---|---|---|
| V1 Premier chiffre 6 | `+237699123456` | 201 |
| V2 **Premier chiffre 2** | `+237299123456` | 201 |
| I1 Premier chiffre autre que 6 ou 2 | `+237599123456` | 400 `telephone` |
| I2 Sans indicatif | `699123456`, `237699123456` | 400 |
| I3 **Avec espaces** | `+237 699 123 456` | 400 |
| I4 Contient une lettre | `+23769912345a` | 400 |
| I5 **Déjà utilisé** (par tout compte, ex. celui de l'administrateur `+237600000000`) | — | **409** (EF-CHF-10) |

| Limite (nombre de chiffres après +237) | Exemple | Attendu |
|---|---|---|
| **8** | `+23769912345` | 400 |
| 9 | `+237699123456` | 201 |
| 10 | `+2376991234567` | 400 |

### 1.3 Mot de passe (EF-CHF-03)

Seule exigence : **8 caractères au moins**. Aucune contrainte de majuscule, de chiffre ni de symbole.

| Classe | Exemple | Attendu |
|---|---|---|
| V1 8 caractères ou plus | `princesse` (minuscules seules), `12345678` | 201 |
| I1 Moins de 8 | `prince7` | 400 `motDePasse` |

| Limite | Attendu |
|---|---|
| 7 caractères (`abcdefg`) | 400 |
| 8 caractères (`abcdefgh`) | 201 |

### 1.4 Permis (EF-CHF-04)

| Classe | Exemple | Attendu |
|---|---|---|
| V1 2 majuscules + 7 chiffres | `LT1234567` | 201 |
| I1 Minuscules | `lt1234567` | 400 `permis` |
| I2 Lettres en nombre incorrect | `L1234567`, `LTA1234567` | 400 |
| I3 6 chiffres / 8 chiffres | `LT123456`, `LT12345678` | 400 |
| I4 Espace interne | `LT 1234567` | 400 |

### 1.5 Plaque (EF-CHF-05)

| Classe | Exemple | Attendu |
|---|---|---|
| V1 3 chiffres | `LT 123 AB` | 201 |
| V2 4 chiffres | `CE 4567 CD` | 201 |
| I1 Sans espaces | `CE123AB` | 400 `plaque` |
| I2 Minuscules | `ce 123 AB`, `CE 123 ab` | 400 |
| I3 2 chiffres / 5 chiffres | `CE 12 AB`, `CE 12345 AB` | 400 |
| I4 3 lettres | `CEC 123 AB` | 400 |

*Ambiguïté du cahier des charges : le format exigé fait au plus 10 caractères (`CE 4567 CD`) ; la contrainte « 12 caractères au plus » ne peut donc jamais être la seule violée. Elle n'est pas testée séparément.*

### 1.6 Date de naissance (EF-CHF-06)

Âge **révolu** de 21 ans à la **date de Douala**. Exemple du cahier des charges : né le 24/11/2005, pas 21 ans le 23/11/2026.

| Cas (inscription le 23/11/2026) | Date de naissance | Attendu |
|---|---|---|
| **Veille** du 21ᵉ anniversaire | `2005-11-24` | 400 `dateNaissance` |
| **Jour** du 21ᵉ anniversaire | `2005-11-23` | 201 |
| **Lendemain** (21 ans et 1 jour) | `2005-11-22` | 201 |
| Bien plus de 21 ans | `1990-05-14` | 201 |
| Date impossible | `2005-02-30` | 400 |
| Mauvais format | `23/11/2005`, `2005-1-5` | 400 |

| Limite de **fuseau** (né le `2005-11-23`) | `X-Test-Now` (UTC) | Date à Douala | Attendu |
|---|---|---|---|
| Juste avant minuit à Douala | `2026-11-22T22:59:00Z` | 22/11 à 23 h 59 | 400 (pas encore 21 ans) |
| Juste après minuit à Douala | `2026-11-22T23:30:00Z` | **23/11** à 0 h 30 | 201 |

### 1.7 Année de la moto (EF-CHF-07)

Comprise entre (année courante − 9) et l'année courante, bornes incluses. En 2026 : de **2017 à 2026**.

| Limite (inscription en 2026) | Attendu |
|---|---|
| 2016 | 400 `anneeMoto` |
| 2017 | 201 |
| 2026 | 201 |
| 2027 | 400 |

| Autres classes | Exemple | Attendu |
|---|---|---|
| Non entière | `2020.5` | 400 |
| Texte | `"2020"` | 400 |
| **Changement d'année à Douala** : `X-Test-Now = 2026-12-31T23:30:00Z` (déjà le 1/1/2027 à Douala) | `2027` | 201 (année courante = 2027) |

### 1.8 Position (EF-CHF-08)

| Limite | Valeurs | Attendu |
|---|---|---|
| Latitude | −91 / −90 / 90 / 91 | 400 / 201 / 201 / 400 |
| Longitude | −181 / −180 / 180 / 181 | 400 / 201 / 201 / 400 |
| Non numérique ou absente | `{lat: "4.05", lon: 9.76}`, position absente | 400 |

### 1.9 Règles globales

| Exigence | Cas | Attendu |
|---|---|---|
| EF-CHF-09 | Tous les champs invalides en même temps | 400, et `erreurs` contient les **8** champs |
| EF-CHF-11 | Inscription valide, puis `GET /api/chauffeurs/:id` | Chauffeur disponible, sans note (`note = null`), 0 course |
| EF-AUT-01 | Mêmes classes de nom, téléphone et mot de passe sur `POST /api/auth/inscription` | Mêmes résultats (400, 409, 201) |

---

## 2. F3 — Tarif (`POST /api/estimations` et fonction `tarif`)

**Oracle** : montant calculé à la main par la formule EF-TAR-03 à 07. **Tol = 0** (argent).
Dans la fonction `tarif`, la distance est une donnée d'entrée ; par l'API, elle est calculée à partir de deux points GPS puis multipliée par 1,25 (EF-TAR-02). Une distance négative est donc impossible et n'est pas une classe.

### 2.1 Distance (heure de jour, attente 0)

| Distance | Tranches attendues | Sous-total | Montant attendu | Ce que la limite teste |
|---|---|---|---|---|
| 800 m | 0 | 300 | **500** | Minimum (exemple du cahier des charges) |
| 1 000 m | 0 | 300 | 500 | Premier kilomètre inclus (≤ 1 000) |
| 1 001 m | **1** | 375 | 500 | Tranche entamée |
| 1 500 m | 1 | 375 | 500 | Fin de la 1ʳᵉ tranche |
| 1 501 m | **2** | 450 | 500 | Début de la 2ᵉ |
| 2 000 m | 2 | 450 | **500** | Dernier montant ramené au minimum |
| 2 001 m | 3 | 525 | **525** | Premier montant au-dessus du minimum |
| 2 600 m | 4 | 600 | **600** | Exemple du cahier des charges |
| 30 000 m | 58 | 4 650 | 4 650 | Distance maximale autorisée |
| 30 001 m | — | — | **422** « distance hors zone » | EF-TAR-08 (422, pas 400) |

### 2.2 Attente (2 600 m, jour : 4 tranches)

| Attente | Minutes facturées | Montant attendu |
|---|---|---|
| 0 s | 0 | 600 |
| 179 s | 0 | 600 |
| 180 s | 0 | 600 (franchise incluse) |
| **181 s** | **1** (minute entamée) | 625 |
| 240 s | 1 | 625 |
| **241 s** | **2** | 650 |
| 2 900 m et 240 s | 4 tranches, 1 minute | **625** (exemple du cahier des charges) |
| −1 s | — | 400 |
| 1,5 s ; `"60"` (texte) | — | 400 |

### 2.3 Heure de prise en charge et fuseau (2 600 m, attente 0 : 600 le jour, 800 la nuit)

Les heures sont envoyées en **UTC** ; Douala = UTC + 1.

| Heure envoyée | Heure à Douala | Période | Montant attendu |
|---|---|---|---|
| `…T20:59:00Z` | 21 h 59 | Jour | 600 |
| `…T21:00:00Z` | **22 h 00** | Nuit | **800** |
| `…T21:01:00Z` | 22 h 01 | Nuit | 800 |
| `…T04:59:00Z` | 05 h 59 | Nuit | 800 |
| `…T05:00:00Z` | **06 h 00** | Jour | 600 |
| `…T22:00:00+01:00` | 22 h 00 (décalage explicite) | Nuit | 800 |
| `"abc"` | — | — | 400 |

### 2.4 Combinaisons nuit, arrondi et minimum

| Cas (nuit) | Calcul attendu | Montant |
|---|---|---|
| 800 m | 300 × 1,3 = 390 → 400 → minimum | **500** |
| 2 001 m | 525 × 1,3 = 682,5 → multiple de 25 supérieur | **700** |
| 2 600 m | 600 × 1,3 = 780 → 800 | **800** (exemple du cahier des charges) |

### 2.5 Réponse de l'API (EF-TAR-09)

`{ distanceM, montant, detail: { tranches, minutesAttente, nuit } }` : chaque champ présent et du bon type ; `detail` cohérent avec les tableaux ci-dessus.

---

## 3. F6 — Annulation : table de décision

Le délai est mesuré depuis l'acceptation (`accepteeLe`) ; les deux instants sont fixés par `X-Test-Now`.

| Conditions / actions | R1 | R2 | R3 | R4 | R5a | R5b |
|---|---|---|---|---|---|---|
| Annulée par | passager | passager | passager | passager | chauffeur | chauffeur |
| État | DEMANDEE | ACCEPTEE | ACCEPTEE | ARRIVEE | ACCEPTEE ou ARRIVEE | ACCEPTEE ou ARRIVEE |
| Délai depuis l'acceptation | sans objet | < 120 s | ≥ 120 s | quelconque | quelconque | quelconque |
| Avertissements avant | – | – | – | – | 0 ou 1 | **2** |
| **Frais passager** | 0 | 0 | **200** | **300** | 0 | 0 |
| **Chauffeur** | sans objet (aucun) | redevient disponible | redevient disponible | redevient disponible | +1 avertissement, **redevient disponible** | 3ᵉ avertissement, **suspendu**, non disponible |

| Cas | Données d'entrée | Résultat attendu | Règle |
|---|---|---|---|
| T1 | Passager annule une course DEMANDEE | ANNULEE, `fraisAnnulation = 0` | R1 |
| T2 | Passager annule en ACCEPTEE, **119 s** après l'acceptation | 0 FCFA, chauffeur disponible | R2 |
| T3 | Passager annule en ACCEPTEE, **120 s** après | **200** FCFA | R3 (limite) |
| T4 | Passager annule en ACCEPTEE, 121 s après | 200 FCFA | R3 |
| T5 | Passager annule en ARRIVEE | **300** FCFA, chauffeur disponible | R4 |
| T6 | Chauffeur (0 avertissement) annule en ACCEPTEE | 0 FCFA, 1 avertissement, disponible | R5a |
| T7 | Chauffeur (1 avertissement) annule en ARRIVEE | 0 FCFA, 2 avertissements, disponible | R5a |
| T8 | Chauffeur (**2** avertissements) annule | 3 avertissements, **suspendu**, non disponible | R5b (limite) |
| T9 | Passager annule une course EN_COURS, TERMINEE ou PAYEE | **409**, état inchangé | F5 |

*Oracle : `fraisAnnulation` (Tol = 0) et état lus dans `GET /api/courses/:id` ; disponibilité du chauffeur lue dans `GET /api/chauffeurs/:id`. Pour obtenir 2 avertissements, le même chauffeur annule d'abord deux autres courses.*

---

## 4. F4 — Éligibilité et attribution : table de décision

**EF-ATT-01** : éligible si et seulement si `disponible ET non suspendu ET distance ≤ 3 km ET (note ≥ 4,0 OU moins de 10 courses)`.

Chaque règle fait échouer **une seule** condition, pour prouver que chacune compte (base du MC/DC du lot 3).

| Condition | R1 | R2 | R3 | R4 | R5 | R6 |
|---|---|---|---|---|---|---|
| Disponible | O | O | O | O | O | **N** |
| Non suspendu | O | O | O | O | **N** | – |
| Distance ≤ 3 km | O | O | O | **N** | – | – |
| Note ≥ 4,0 | O | **N** | **N** | – | – | – |
| Moins de 10 courses | – | **O** | **N** | – | – | – |
| **Éligible** | **O** | **O** | **N** | **N** | **N** | **N** |

| Valeur limite | Cas | Attendu |
|---|---|---|
| Note | exactement **4,0**, 12 courses | Éligible |
| Note | 3,9, 12 courses | Non éligible |
| Nombre de courses | **9** courses, note 3,0 | Éligible (nouveau) |
| Nombre de courses | **10** courses, note 3,0 | Non éligible (n'est plus nouveau) |
| Sans note | 0 course, aucune note | Éligible (nouveau) |
| Distance | 2 999 m / 3 001 m | Éligible / non éligible |

*La distance « exactement 3 000 m » n'est pas construite : avec des coordonnées en flottants, on ne peut pas garantir de tomber pile sur 3 000,000 m. On encadre donc la limite par 2 999 et 3 001 m, écart très supérieur à l'erreur d'arrondi.*

| Exigence | Cas | Attendu |
|---|---|---|
| EF-ATT-02 | Deux chauffeurs éligibles à des distances différentes | Le plus proche |
| EF-ATT-02 | Deux chauffeurs éligibles **à la même distance** | Le plus petit identifiant (ordre lexicographique) |
| EF-ATT-03 | Aucun éligible | **409**, la course reste DEMANDEE |
| EF-ATT-04 | Attribution réussie | ACCEPTEE, chauffeur indisponible, `accepteeLe` renseigné |
| **R21** | Deuxième course demandée au même endroit | Le chauffeur déjà attribué n'est **pas** choisi de nouveau |
| **R21** | Deux attributions simultanées, un seul chauffeur éligible | Une seule réussit, l'autre reçoit 409 |
| **R20** | Après attribution | `chauffeurId` et `chauffeurNom` de la course = ceux du chauffeur choisi |

---

## 5. F5 — Cycle de vie d'une course : diagramme d'états

```mermaid
stateDiagram-v2
    [*] --> DEMANDEE : créer (passager)
    DEMANDEE --> ACCEPTEE : attribuer (passager de la course)
    ACCEPTEE --> ARRIVEE : arriver (chauffeur assigné)
    ARRIVEE --> EN_COURS : démarrer (chauffeur assigné)
    EN_COURS --> TERMINEE : terminer (chauffeur assigné)
    TERMINEE --> PAIEMENT_EN_COURS : payer (passager)
    PAIEMENT_EN_COURS --> PAYEE : passerelle OK
    PAIEMENT_EN_COURS --> TERMINEE : refus (502) ou délai (504)
    PAYEE --> PAYEE : noter (passager)
    DEMANDEE --> ANNULEE : annuler
    ACCEPTEE --> ANNULEE : annuler
    ARRIVEE --> ANNULEE : annuler
    PAYEE --> [*]
    ANNULEE --> [*]
```

### 5.1 Table états × actions



**9 transitions permises, 47 interdites** (8 états × 7 actions = 56). Les 47 interdites sont toutes testées, par un test paramétré. Les plus importantes sont celles qui sortent des états finaux (EF-CYC-01) : **une course ANNULEE ne doit jamais démarrer.**

### 5.2 Couverture des transitions permises (0-switch, séance 4)

| Séquence | Transitions couvertes |
|---|---|
| S1 Nominale | créer → attribuer → arriver → démarrer → terminer → payer (OK) → noter |
| S2 | créer → **annuler** (DEMANDEE) |
| S3 | créer → attribuer → **annuler** (ACCEPTEE) |
| S4 | créer → attribuer → arriver → **annuler** (ARRIVEE) |
| S5 Paiement refusé | … → terminer → payer (passerelle `echec`) → **retour en TERMINEE** (502) → payer (OK) → PAYEE |

### 5.3 Acteurs autorisés (403)

| Action | Seul acteur autorisé | Cas testés (dans un état où l'action est permise) |
|---|---|---|
| attribuer, payer, noter | Passager **de la course** | Autre passager → 403 ; chauffeur → 403 |
| arriver, démarrer, terminer | Chauffeur **assigné** | Autre chauffeur → 403 ; passager → 403 |
| annuler | Passager de la course ou chauffeur assigné | Autre passager, autre chauffeur → 403 |
| lire (`GET /api/courses/:id`, EF-CYC-02) | Passager, chauffeur assigné, administrateur | Autre utilisateur → 403 ; sans jeton → 401 ; course inexistante → 404 |

*Une classe invalide par cas : les tests 409 utilisent le bon acteur, et les tests 403 un état où l'action est permise. Ambiguïté : le cahier des charges ne dit pas quel code renvoyer quand l'acteur **et** l'état sont incorrects ; ce cas n'est pas testé.*

---

## 6. Ambiguïtés relevées dans le cahier des charges

| Sujet | Ambiguïté | Interprétation retenue |
|---|---|---|
| Plaque | La limite de 12 caractères ne peut jamais être atteinte avec le format exigé | Non testée séparément |
| 403 ou 409 | Ordre des contrôles quand l'acteur et l'état sont tous deux incorrects | Cas non testé |
| Distance d'attribution exactement 3 000 m | Impossible à construire exactement avec des flottants | Limite encadrée par 2 999 m et 3 001 m |
| Nom | Un tiret ou une apostrophe en fin de nom n'est pas interdit | Non testé comme invalide |