# Matrice de traçabilité — G03

Modèle : annexe B de l'énoncé. Relie chaque exigence du cahier des charges v1.0 (54 exigences EF-…
et ENF-…) aux risques du lot 1 (`tests/docs/lot1-matrice-risques.md`, R1 à R21), aux techniques,
aux tests et aux rapports d'anomalie (`docs/anomalies/`).

Méthode (12/12/2026) : les exigences sont reprises du CdC ; les tests, de leurs noms et en-têtes
(recherche de chaque identifiant dans `tests/` et `formel/`), puis relus. Les lignes des lots 3, 4 et
9 reprennent l'annexe de `docs/rapport-final/contribution-andre.md`.
- **Résultat** : « Succès » si les tests conformes passent sur G03 ; « Échec » si un test `ANO-`
  révèle un défaut.
- Chemins abrégés : `unit/validation` désigne `tests/unit/validation.test.ts` ;
  `e2e/p2` désigne `tests/e2e/p2-commande-suivi.spec.ts`.

| Exigence | Risque | Technique | Tests | Résultat | Anomalie |
|---|---|---|---|---|---|
| **F1. Inscription d'un chauffeur** | | | | | |
| EF-CHF-01 | R12 | Classes d'équivalence par type (accents) | unit/validation › EF-CHF-01 ; api/chauffeurs-admin › ANO-EF-CHF-01 ; e2e/p3 | Échec | ANO-A01 |
| EF-CHF-02 | R12 | Valeurs limites (longueur du numéro) | unit/validation › EF-CHF-02 ; e2e/p3 | Échec | ANO-A02 |
| EF-CHF-03 à 05, 07, 08 | R12 | Classes et valeurs limites | unit/validation ; e2e/p3 (03, 04, 05, 07) | Succès | aucune |
| EF-CHF-06 | R12, R3 | Valeurs limites à minuit, heure de Douala | unit/validation › EF-CHF-06 ; api/chauffeurs-admin | Échec | ANO-A03 |
| EF-CHF-09 | R12 | Liste complète des champs invalides | unit/validation › EF-CHF-09 ; api/chauffeurs-admin ; e2e/p3 | Succès | aucune |
| EF-CHF-10, 11 | R12, R20 | API, parcours avec saisies erronées | api/chauffeurs-admin (11) ; e2e/p3 (10, 11) | Succès | aucune |
| **F2. Authentification** | | | | | |
| EF-AUT-01 | R12 | Classes de F1 appliquées au passager | unit/validation › ANO-EF-AUT-01 ; api/auth-estimation › ANO-EF-AUT-01 | Échec | ANO-A01, ANO-A02 (mêmes causes) |
| EF-AUT-02 | R6 | API ; opérateurs MongoDB à la connexion (T4) | api/auth-estimation ; securite/injection (T4) ; e2e/p3 | Succès | aucune |
| EF-AUT-03 | R6 | Intrus systématiques ; jetons falsifiés (T2) | api/cycle › EF-AUT-03 ; api/auth-estimation ; securite/jetons (T2) ; e2e/p5 | Succès | aucune |
| EF-AUT-04 | R7 | Doublure d'horloge | api/auth-estimation › EF-AUT-04 | Échec | ANO-A11 |
| **F3. Tarif** | | | | | |
| EF-TAR-01 | R4 | Propriétés sur 2 000 points ; test différentiel contre une haversine de référence | unit/lot5-distance-proprietes ; unit/lot5-distance-differentiel ; e2e/p1 | Échec | ANO-P01 |
| EF-TAR-02 | R2, R4 | Solution manufacturée, API | api/auth-estimation › EF-TAR-02 | Succès | aucune |
| EF-TAR-03, 05, 07 | R2 | Valeurs limites, oracle indépendant en entiers | unit/tarif.limites › A, D, E ; api/paiement-notation (03) | Succès | aucune |
| EF-TAR-04 | R2 | Valeurs limites ; analyse dimensionnelle (s → min) | unit/tarif.limites › B ; unit/lot5-unites ; api/paiement-notation › F3 | Échec | ANO-A04 |
| EF-TAR-06 | R3 | Limites 22 h et 6 h à l'heure de Douala, serveur en UTC | unit/tarif.limites › C ; api/paiement-notation ; e2e/p1 | Échec | ANO-A05 |
| EF-TAR-08, 09 | R2 | API ; contrat Pact (09) ; parcours | api/auth-estimation ; contrat/mobile.consommateur.pact (09) ; e2e/p1 ; perf/estimation.k6.js | Succès | aucune |
| **F4. Attribution** | | | | | |
| EF-ATT-01, 02 | R14, R20, R21 | MC/DC (6 cas pour 5 conditions), valeurs limites, solution manufacturée | unit/eligibilite.mcdc ; e2e/p2, p4, p5 | Succès | aucune |
| EF-ATT-03, 04 | R14, R20, R21 | API | api/annulation ; api/cycle ; e2e/p2 (03) | Succès | aucune |
| **F5. Cycle de vie** | | | | | |
| EF-CYC-01 | R11 | Transitions d'états (56 couples état × action) ; TLA+ | unit/regles ; api/cycle ; api/tla-traces ; formel/BendSkin.tla | Échec | ANO-A06 |
| EF-CYC-02 | R6, R20 | Contrôle d'accès systématique ; parcours ; Pact | api/cycle › EF-CYC-02 ; e2e/p2 › ANO-EF-CYC-02 (P2c) ; contrat/mobile.consommateur.pact | Échec | ANO-A07 |
| **F6. Annulation** | | | | | |
| F6 (R1 à R5) | R13 | Table de décision, limites 119, 120 et 121 s | api/annulation ; unit/regles › F6 | Échec (R4) | ANO-A08 |
| **F7. Paiement** | | | | | |
| EF-PAI-01 | R4 | Solution manufacturée (traces sur un méridien) | unit/lot5-trace ; api/paiement-notation › F2, F2b ; e2e/p2 › ANO-EF-PAI-01 (P2d) | Échec | ANO-A09 |
| EF-PAI-02 | R2 | API, montant de fin de course | api/paiement-notation › F3 ; e2e/p5 | Échec | ANO-A04 (même cause qu'EF-TAR-04) |
| EF-PAI-03 | R1 | Test concurrent ; TLA+ avec deux demandes | api/tla-traces › EF-PAI-03 ; api/lot5-paiement-concurrence ; api/paiement-notation ; formel/ | Échec | ANO-A12 |
| EF-PAI-04 | R10 | Injection de lenteur sur la passerelle | api/lot5-paiement-pannes ; api/paiement-notation (délai dépassé) | Partiel : délai réduit à 200 ms en test (`PASSERELLE_TIMEOUT_MS`), la valeur de 5 000 ms n'est pas vérifiée | aucune |
| EF-PAI-05 | R5 | Valeurs limites de l'arrondi | unit/regles ; unit/lot5-unites ; api/paiement-notation › P4 ; e2e/p5 › ANO-EF-PAI-05 (P5c) | Échec | ANO-A10 |
| EF-PAI-06 | R10 | Injection de fautes (refus, lenteur, délai) ; TLA+ (vivacité) | api/lot5-paiement-pannes ; api/paiement-notation › EF-PAI-06 ; formel/BendSkin.cfg | Succès | aucune |
| EF-PAI-07 | R1, R5 | Invariant comptable vérifié après chaque panne | api/lot5-paiement-pannes | Succès après panne ; violé sous concurrence (voir EF-PAI-03) | ANO-A12 |
| **F8. Notation** | | | | | |
| EF-NOT-01, 02 | R17 | Valeurs limites ; effet sur l'éligibilité ; parcours | api/paiement-notation ; unit/regles (02) ; e2e/p4 | Succès | aucune |
| EF-NOT-03 | R8 | Parcours avec saisie hostile (P4b) ; injection de contenu (T3) | securite/injection (T3) ; e2e/p4 › ANO-EF-NOT-03 (P4b) | Échec | ANO-K01 |
| **F9. Back-office** | | | | | |
| EF-ADM-01 | R19 | API (casse, accents, longueur de q) ; termes d'injection (T4) | api/chauffeurs-admin ; securite/injection (T4) ; e2e/p5 | Succès | aucune |
| EF-ADM-02 | R5 | API ; parcours ; totaux sur 10 001 courses payées | api/chauffeurs-admin ; api/paiement-notation ; e2e/p5 ; perf/totaux-statistiques.k6.js | Succès | aucune |
| EF-ADM-03 | R15 | Lectures en base mesurées sur deux tailles de données (S4) ; profil CPU | perf/ANO-EF-ADM-03-lectures-statistiques.sh ; perf/profil-statistiques.sh | Échec (2, puis 10 002 lectures) | ANO-K02 |
| **Exigences non fonctionnelles** | | | | | |
| ENF-PERF-01 | R15 | k6, 20 utilisateurs virtuels pendant 1 min (S1) | perf/estimation.k6.js | Succès (p95 13,85 ms) | aucune |
| ENF-PERF-02 | R15 | k6 avec seuil sur 10 001 courses payées (S3) ; profil CPU | perf/ANO-ENF-PERF-02-statistiques.k6.js ; perf/profil-statistiques.sh | Échec (p95 de 2,30 à 3,69 s) | ANO-K02 |
| ENF-PERF-03 | R15 | Endurance de 30 min, mémoire résidente, instantanés (S5) | perf/ANO-ENF-PERF-03-endurance.sh | Échec (rapport 1,320, puis 1,951) | ANO-K03 |
| ENF-PERF-04 | R18 | Fuzzing déterministe des validations, seuil de 50 ms (T6) | securite/fuzzing (T6) | Succès | aucune |
| ENF-SEC-01 | R6 | Contrôle d'accès côté serveur (API, parcours) | api/cycle › EF-CYC-02 ; e2e/p2 › P2c | Échec | ANO-A07 |
| ENF-SEC-02 | R7 | STRIDE ; vérification de la signature avec `JWT_SECRET` (T1) | securite/jetons (T1) | Échec | ANO-K04 |
| ENF-SEC-03 | R8 | Injection de contenu (T3) | securite/injection (T3) ; e2e/p4 (P4b) | Échec | ANO-K01 |
| ENF-SEC-04 | R16 | npm audit, Trivy (job `dependencies` du pipeline) | `tests/securite/resultats/npm-audit-prod-g03.txt`, `trivy-fs-g03.txt` | Échec (version livrée) | ANO-K06 |
| ENF-CONF-01 | R9 | STRIDE ; valeurs témoins recherchées dans le journal (T5) | securite/journal (T5) | Échec | ANO-K05 |
| ENF-ROB-01 | R10 | Injection de fautes sur la passerelle | api/lot5-paiement-pannes ; api/paiement-notation › EF-PAI-06 | Succès | aucune |
| ENF-HOR-01 | R3 | Serveur en UTC, limites à l'heure de Douala | unit/tarif.limites ; unit/validation ; api/chauffeurs-admin | Échec | ANO-A05 |
| **Assemblage et contrat (lot 4)** | | | | | |
| Assemblage | — | Parcours complet par HTTP contre MongoDB | integration/parcours.mongo | Succès | aucune |
| Contrat mobile | — | Pact (consommateur et fournisseur) | contrat/*.pact.test.ts | Succès | aucune |

## Bilan

- **54 exigences sur 54 reliées à au moins un test.** Une seule n'est que partiellement vérifiée :
  EF-PAI-04, la valeur de 5 000 ms.
- **25 exigences EF/ENF en échec**, plus la règle R4 de F6, couvertes par **19 rapports
  d'anomalie** : un rapport par défaut, et plusieurs exigences pour une même cause (par exemple
  ANO-K02 pour EF-ADM-03 et ENF-PERF-02).
- **Risques de criticité ≥ 6** (lot 1) : chacun est vérifié par au moins deux techniques (colonne
  Technique), sauf R9 (journal) : un seul test automatisé (T5), précédé de l'analyse STRIDE.
