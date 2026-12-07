# Lot 4 — Étape 7 : API, routes restantes (F1, F2, F3, F9)

Auteur : André (G03). Référence unique : cahier des charges v1.0.

Fichiers :
- `tests/api/auth-estimation.api.test.ts` — 29 tests (27 conformes, 2 `ANO-`) ;
- `tests/api/chauffeurs-admin.api.test.ts` — 30 tests (28 conformes, 2 `ANO-`).

Avec les étapes 4 à 6, les 16 points d'accès du CdC (§ 4) sont tous testés.

## 1. Authentification (F2)

| Exigence | Cas | Attendu | G03 |
|---|---|---|---|
| EF-AUT-01 | inscription valide, puis connexion | 201 { id } ; 200 { token, role passager, même id } | PASS |
| EF-AUT-01 | 3 champs invalides | 400 { erreur, erreurs } = nom, telephone, motDePasse | PASS |
| EF-AUT-01 | téléphone d'un chauffeur, d'un passager, de l'admin | 409 | PASS |
| EF-AUT-01 | nom « Aïcha Kamga » | 201 | **400 — ANO-EF-AUT-01** (= défaut EF-CHF-01) |
| EF-AUT-02 | connexion passager, chauffeur, admin | 200 { token, role, id } | PASS |
| EF-AUT-02 | mauvais mot de passe, téléphone inconnu | 401 | PASS |
| EF-AUT-03 | en-tête sans « Bearer » | 401 | PASS |
| EF-AUT-04 | jeton émis à 10:00, utilisé à 11:59:59 (Douala) | 200 | PASS |
| EF-AUT-04 | jeton émis à 10:00, utilisé à 12:00:01 | **401** | **200 — ANO-EF-AUT-04** |

Expiration : doublure de l'horloge système (`vi.useFakeTimers({ toFake: ['Date'] })`,
`vi.setSystemTime`) **et** en-tête `X-Test-Now` à la même heure, pour être indépendant de
l'horloge consultée par une version corrigée. « Pile 2 h » non testé (borne incluse ou non :
non précisé).

**Transparence (journal IA).** Pour écrire une doublure locale de la bibliothèque `jose` (absente
de l'environnement de vérification), `src/infra/auth.ts` a été lu : le jeton y est émis sans date
d'expiration et signé avec un secret écrit en dur. L'étiquette `ANO-EF-AUT-04` a donc été posée
avant l'exécution, contrairement à la règle suivie ailleurs. Le test lui-même découle d'EF-AUT-04
et l'exécution a confirmé l'échec. Le secret en dur (ENF-SEC-02, et `JWT_SECRET` ignoré) est
transmis au lot 8 (Kevin), sans test ici.

## 2. Estimation par l'API (F3)

| Exigence | Cas | Attendu | G03 |
|---|---|---|---|
| EF-TAR-09 | forme de la réponse, sans jeton | 200 { distanceM, montant, detail { tranches, minutesAttente, nuit } } | PASS |
| EF-TAR-02 | 2 000 m à vol d'oiseau | 2 500 m, 3 tranches, 525 | PASS |
| EF-TAR-02 | 1 600,3 m (× 1,25 = 2 000,375) | 2 000 m, 500 | PASS |
| EF-TAR-02 | 1 600,6 m (× 1,25 = 2 000,75) | **2 001 m**, 525 (arrondi, pas troncature) | PASS |
| § 2.3 | attenteSec absent | 0 minute | PASS |
| § 2.3 | heure fournie (nuit), horloge de jour | nuit | PASS |
| § 2.3 | heure absente, horloge de nuit / de jour | nuit / jour | PASS |
| EF-TAR-08 | 30 001 m à vol d'oiseau (37 501 estimés) | 422 | PASS |
| EF-TAR-08 | 23 900 m (29 875 estimés) | 200, 4 650 | PASS |
| EF-TAR-08 | lat 95, lon 181, départ absent, attente −1, attente 1,5 | 400 | PASS |

Heure de nuit choisie à 23:30 UTC (00:30 Douala) : nuit dans les deux fuseaux, pour vérifier le
paramètre `heure` sans dépendre du défaut EF-TAR-06.
Ambiguïté (lot 2) : la limite de 30 000 m porte-t-elle sur la distance brute ou estimée ? Zone
24 000 à 30 000 m bruts non testée.
Non testé ici : le cache des estimations (1 000 entrées, 5 min), qui relève de la performance.

## 3. Inscription d'un chauffeur par l'API (F1)

| Exigence | Cas | Attendu | G03 |
|---|---|---|---|
| EF-CHF-11 | inscription valide | 201 { id } ; profil disponible, 0 course ; connexion rôle chauffeur | PASS |
| EF-CHF-11 | course partant de sa position | il est attribué (disponible, non suspendu, nouveau) | PASS |
| EF-CHF-09 | tous les champs invalides | 400 { erreur, erreurs } = les 8 champs | PASS |
| EF-CHF-09 | permis seul invalide | erreurs = { permis } seulement | PASS |
| EF-CHF-10 | téléphone d'un passager, d'un chauffeur, de l'admin | 409 | PASS |
| EF-CHF-06 | né le 24/11/2005, à 00:00 Douala le 24/11/2026 | 201 | PASS |
| EF-CHF-06 | même date, à 23:59:59 Douala le 23/11/2026 | 400 { dateNaissance } | **201 — ANO-EF-CHF-06** |
| EF-CHF-01 | « Hervé Kamga » | 201 | **400 — ANO-EF-CHF-01** |

EF-CHF-11 est vérifié par le comportement (le chauffeur créé est attribué), car le profil public
n'expose ni `suspendu` ni le nombre d'avertissements.

## 4. Back-office (F9)

| Exigence | Cas | Attendu | G03 |
|---|---|---|---|
| EF-ADM-01/02 | les 2 routes par admin / passager / chauffeur / sans jeton | 200 / 403 / 403 / 401 | PASS |
| EF-ADM-01 | statut=PAYEE ; statut=DEMANDEE | seulement cet état | PASS |
| EF-ADM-01 | q = aïcha, MBARGA, paul ngô, NGÔ | crs-demo-1 trouvée (insensible à la casse, passager ou chauffeur) | PASS |
| EF-ADM-01 | q = essomba | non trouvée | PASS |
| EF-ADM-01 | q = `.*`, `(`, `[a-z]` | 200, aucune course (texte, pas expression régulière) | PASS |
| EF-ADM-02 | données de démonstration | 1 course, 600, 90, chf-1 { 1, 510 } | PASS |
| EF-ADM-02 | une course TERMINEE en plus | statistiques inchangées (PAYEE seulement) | PASS |

Non testés : q de plus de 50 caractères (réponse non spécifiée) ; « totaux exacts quel que soit
l'ordre de grandeur » et EF-ADM-03 (lectures en base) : lot 7, avec 10 000 courses.

## 5. Bilan

Nouveau défaut : **ANO-EF-AUT-04** (jeton sans expiration ; sévérité élevée : un jeton volé reste
valable indéfiniment). Les trois autres `ANO-` confirment par l'API des défauts déjà trouvés en
unitaire (EF-CHF-01, EF-CHF-06) : un seul rapport par défaut, citant tous les tests.
