# Lot 3 — Notes de travail (André, G03)

Carnet de bord du lot 3 : ce qu'on a fait, pourquoi, et comment on l'a vérifié. Il sert à la
soutenance, au rapport final et à la matrice de traçabilité (Princesse). Une section par étape,
complétée au fil du projet.

Référence unique : cahier des charges BendSkin Go v1.0 (CdC). Le code ne fait jamais foi.

## Méthode suivie pour chaque règle

1. Lire l'exigence et décider de son niveau de test (unitaire, API, calcul, E2E).
2. Décomposer la règle en opérations élémentaires.
3. Classes d'équivalence et valeurs limites de chaque entrée (limites à 3 valeurs, séance 4).
4. Calculer le résultat attendu (RA) à la main depuis le CdC, puis le recalculer avec un oracle
   indépendant écrit depuis le CdC (jamais depuis le code).
5. Écrire le test selon le modèle de la séance 3 : DE, g, RA, N (mesure d'erreur), Tol, verdict.
6. Exécuter sur G03. Un cas qui échoue reçoit l'étiquette `ANO-<exigence>` : l'oracle vient du
   CdC, l'étiquette ne fait que classer le résultat.
7. Contrôle anti-faux-positif : exécuter les mêmes tests sur une copie de référence, hors dépôt,
   où la règle est réécrite depuis le CdC. Tout doit y passer, `ANO-` compris.

Commandes : `npm run test:conforme` (tout doit passer), `npm run test:ano` (anomalies, job séparé).

---

## Étape 1 — Validation de l'inscription (F1, EF-AUT-01)

Fichier : `tests/unit/validation.test.ts` — 128 cas (116 conformes, 12 `ANO-`).

**Système sous test** : `validerChauffeur(d, maintenant)`, `validerPassager(d)`.

**Choix de conception**

- Une demande valide de référence en ASCII (« Jean Mbarga ») ; chaque cas ne modifie qu'un champ
  (une seule classe invalide par cas). Ainsi un défaut sur un champ n'en contamine pas un autre.
- Oracle : l'ensemble des champs signalés doit être exactement l'ensemble attendu (EF-CHF-09 :
  tous les champs invalides, et seulement eux). N = différence symétrique, Tol = ∅.
- Les messages ne sont pas spécifiés : on vérifie seulement qu'ils sont des chaînes non vides.
- Heure de Douala : limites placées à 22:59:59Z / 23:00:00Z (minuit à Douala) et au Nouvel An.
- Doublure : `vi.setSystemTime(2000)` vérifie que la date injectée fait foi (ENF-HOR-01).

**Résultats sur G03**

| Étiquette | Exigence | Observation |
|---|---|---|
| ANO-EF-CHF-01 | EF-CHF-01 | noms accentués refusés (« Paul Ngô », « Hervé N'Diaye », exemples du CdC) |
| ANO-EF-CHF-02 | EF-CHF-02 | téléphone à 8 chiffres accepté (« +23769912345 ») |
| ANO-EF-CHF-06 | EF-CHF-06 | né le 24/11/2005 accepté le 23/11/2026 (contre-exemple du CdC) |
| ANO-EF-AUT-01 | EF-AUT-01 | mêmes défauts nom et téléphone côté passager |

**Ambiguïtés non testées** (risque de faux positif, transmises au lot 2) : nom en NFD, espace
insécable, apostrophe typographique ’, nom finissant par un tiret ou une espace, anniversaire
le 29 février, date avec heure. Observation : la limite de 12 caractères de la plaque est
inatteignable (10 au plus avec le format imposé).

---

## Étape 2 — Tarif (F3, EF-TAR-03 à 07)

Fichier : `tests/unit/tarif.limites.test.ts` — 33 cas (17 conformes, 16 `ANO-`).
Le fichier d'exemple `tests/unit/tarif.test.ts` est laissé tel quel.

### 2.1 Niveau de test

| Exigence | Où | Pourquoi |
|---|---|---|
| EF-TAR-01 (haversine) | lot 5 (Princesse) | calcul numérique, tolérance |
| EF-TAR-02, 08, 09 | lot 4 (API, J4) | comportement de `POST /api/estimations` |
| EF-TAR-03 à 07 | **lot 3, ici** | le calcul du prix, `tarif(distanceM, attenteSec, heure)` |

### 2.2 Décomposition

| # | Opération | Exigence |
|---|---|---|
| 1 | tranches = 0 si d ≤ 1 000, sinon ⌈(d − 1 000) / 500⌉ | EF-TAR-03 |
| 2 | minutes = 0 si a ≤ 180, sinon ⌈(a − 180) / 60⌉ | EF-TAR-04 |
| 3 | sous-total = 300 + 75 × tranches + 25 × minutes | EF-TAR-05 |
| 4 | nuit (heure de Douala ≥ 22 h ou < 6 h) : × 130 / 100 | EF-TAR-06 |
| 5 | montant = max(500, multiple de 25 supérieur) | EF-TAR-07 |

Contrôle de compréhension : la chaîne retrouve les 4 exemples du CdC (600, 500, 625, 800).

### 2.3 Modèle de test

- DE : distance (m), attente (s), heure de prise en charge (UTC ; Douala = UTC+1).
- RA : montant et détail `{ tranches, minutesAttente, nuit }` (EF-TAR-09).
- N = |montant − RA| en FCFA, Tol = 0 : le FCFA n'a pas de sous-unité.
- On observe aussi le détail, à cause du **masquage** : jusqu'à 2 000 m sans attente, le
  sous-total (≤ 450) est relevé à 500, donc une erreur de tranches ne change pas le montant.

### 2.4 Cas de test (RA vérifiés par oracle indépendant en entiers exacts)

Heure par défaut : 09:00Z (10 h à Douala). ⚠ = masqué par le minimum.

**A. Distance (attente 0, jour)**

| Id | Distance | Tranches | Montant | Vérifie | Résultat G03 |
|---|---|---|---|---|---|
| A1 | 0 | 0 | 500 | classe zéro | PASS |
| A2 | 1 000 | 0 | 500 | dernier mètre inclus | PASS |
| A3 | 1 001 | 1 | 500 ⚠ | 1er mètre facturé | PASS |
| A4 | 1 500 | 1 | 500 ⚠ | fin de la 1re tranche | PASS |
| A5 | 1 501 | 2 | 500 ⚠ | tranche entamée | PASS |
| A6 | 2 000 | 2 | 500 ⚠ | dernière distance masquée | PASS |
| A7 | 2 001 | 3 | 525 | 1re distance révélée par le montant | PASS |
| A8 | 2 500 | 3 | 525 | fin de tranche | PASS |
| A9 | 2 501 | 4 | 600 | tranche entamée visible | PASS |
| A10 | 2 600 | 4 | 600 | exemple du CdC | PASS |
| A11 | 29 500 | 57 | 4 575 | avant-dernière marche | PASS |
| A12 | 29 501 | 58 | 4 650 | dernière tranche entamée | PASS |
| A13 | 30 000 | 58 | 4 650 | distance maximale | PASS |

**B. Attente (2 600 m, jour ; base 600 au-dessus du minimum)**

| Id | Attente | Minutes | Montant | Vérifie | Résultat G03 |
|---|---|---|---|---|---|
| B1 | 180 | 0 | 600 | dernière seconde de franchise | ANO-EF-TAR-04 |
| B2 | 181 | 1 | 625 | 1re seconde facturée | ANO-EF-TAR-04 |
| B3 | 240 | 1 | 625 | fin de la 1re minute | ANO-EF-TAR-04 |
| B4 | 241 | 2 | 650 | minute entamée | ANO-EF-TAR-04 |
| B5 | 2 900 m, 240 s | 1 | 625 | exemple du CdC | ANO-EF-TAR-04 |

**C. Nuit (2 600 m, 0 s ; 600 de jour, 780 → 800 de nuit)**

| Id | Heure UTC | Douala | Nuit | Montant | Résultat G03 |
|---|---|---|---|---|---|
| C1 | 20:59:59Z | 21:59:59 | non | 600 | PASS |
| C2 | 21:00:00Z | 22:00:00 | oui | 800 | ANO-EF-TAR-06 |
| C3 | 23:00:00Z (veille) | 00:00:00 | oui | 800 | PASS |
| C4 | 04:59:59Z | 05:59:59 | oui | 800 | PASS |
| C5 | 05:00:00Z | 06:00:00 | non | 600 | ANO-EF-TAR-06 |

**D. Interactions minimum / nuit / arrondi**

| Id | DE | Sous-total | Avant arrondi | Montant | Résultat G03 |
|---|---|---|---|---|---|
| D1 | 2 000 m, 181 s, jour | 475 | 475 | 500 | ANO-EF-TAR-04 |
| D2 | 2 000 m, 241 s, jour | 500 | 500 | 500 | ANO-EF-TAR-04 |
| D3 | 800 m, 0 s, jour | 300 | 300 | 500 | PASS |
| D4 | 0 m, 0 s, nuit | 300 | 390 | 500 | ANO-EF-TAR-06 |
| D5 | 1 001 m, 0 s, nuit | 375 | 487,5 | 500 | ANO-EF-TAR-06 |
| D6 | 1 001 m, 181 s, nuit | 400 | 520 | 525 | ANO-EF-TAR-04+06 |
| D7 | 2 000 m, 181 s, nuit | 475 | 617,5 | 625 | ANO-EF-TAR-04+06 |
| D8 | 2 000 m, 241 s, nuit | 500 | 650 | 650 (pas 675) | ANO-EF-TAR-04+06 |

**E. Extrêmes combinés**

| Id | DE | Tranches / minutes | Montant | Résultat G03 |
|---|---|---|---|---|
| E1 | 30 000 m, 600 s, jour | 58 / 7 | 4 825 | ANO-EF-TAR-04 |
| E2 | 30 000 m, 600 s, nuit | 58 / 7 | 6 275 | ANO-EF-TAR-04+06 |

### 2.5 Défauts révélés (à reprendre dans les rapports d'anomalie, J6)

**Attente (EF-TAR-04)** — cas isolants : groupe B.
- Attendu : 180 s → 0 min ; 181 s → 1 min ; 240 s → 1 min.
- Obtenu : 180 s → 177 min ; 181 s → 178 min ; 240 s → 237 min. Ex. B5 (exemple du CdC) :
  6 525 FCFA au lieu de 625.
- Technique : valeurs limites + observation du détail.
- Hypothèse de cause (facultative) : confusion d'unités — la franchise est retirée en minutes
  (180 / 60 = 3) d'une attente restée en secondes. À rapprocher de l'analyse dimensionnelle (lot 5).
- Sévérité : élevée (argent : surfacturation massive dès qu'il y a de l'attente).

**Nuit à l'heure de Douala (EF-TAR-06, ENF-HOR-01)** — cas isolants : C2, C5.
- 22:00:00 à Douala (21:00:00Z) : attendu nuit / 800, obtenu jour / 600.
- 06:00:00 à Douala (05:00:00Z) : attendu jour / 600, obtenu nuit / 800.
- C1, C3, C4 passent : ils tombent du même côté en UTC et à Douala. Seules les heures
  21:00–21:59Z et 05:00–05:59Z révèlent le défaut, d'où l'intérêt des limites exactes.
- Hypothèse : l'heure du serveur (UTC dans le test) est utilisée à la place de celle de Douala.
- Sévérité : moyenne (argent : ±30 % pendant deux heures par jour).

Les cas `ANO-EF-TAR-04+06` échouent pour les deux défauts : utiles pour la détection, pas pour
le diagnostic.

### 2.6 Vérifications effectuées

- RA recalculés par un oracle indépendant (script hors dépôt, entiers exacts, CdC seul).
- Piège des flottants (séance 2) : `s × 1,3` et `s × 130 / 100` donnent le même montant final
  pour tous les sous-totaux possibles (multiples de 25 de 300 à 6 000) : pas de risque ici.
- Copie de référence (tarif réécrit depuis le CdC) : 33 / 33 PASS, serveur en UTC et en
  Asia/Tokyo. Sur G03 : 17 conformes PASS, 16 `ANO-` FAIL.
- Exécution faite avec un exécuteur de remplacement (pas de réseau) : à confirmer avec
  `npm run test:unit` avant le push.

### 2.7 Erreur corrigée pendant la conception

Lors de la recherche du cas « révélé par le montant », 2 500 m avait été annoncé à 2 tranches.
Faux : ⌈1 500 / 500⌉ = 3. La bonne frontière est 2 000 | 2 001 m (450 → 500 contre 525).
Repéré en recalculant avec l'oracle indépendant. À inscrire au journal IA.

---

## À faire / points ouverts

- Journal IA (`docs/journal-ia.md`) : y reporter les étapes 1 et 2 (demande, gardé, rejeté,
  vérification), dont l'erreur du § 2.7.
- J5, Stryker : la passe initiale exige que tous les tests passent ; prévoir une configuration
  Vitest dédiée qui exclut `ANO-` (`testNamePattern`).
- Numérotation des rapports d'anomalie : réserver les numéros dans un index commun.
- Étape 3 : commission, annulation (F6), transitions (F5).
