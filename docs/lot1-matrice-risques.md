# Lot 1 — Matrice des risques produit (BendSkin Go, groupe G03)

Référence : *Cahier des charges BendSkin Go, version 1.0*. Séance 10 du cours : **risque = probabilité × impact**, et l'effort de test suit le risque.

## 1. Échelles de cotation

| Note | Probabilité (P) : chance qu'un défaut existe | Impact (I) : gravité si le défaut atteint la production |
|---|---|---|
| 1 | Faible : règle simple, peu de cas | Mineur : gêne d'affichage, contournable |
| 2 | Moyenne : plusieurs cas ou paramètres | Majeur : fonction fausse, utilisateur lésé sans perte d'argent ni faille |
| 3 | Forte : calcul, conversion d'unités, heure/fuseau, concurrence, nombreuses limites | Critique : perte ou création d'argent, faille de sécurité, données personnelles, non-conformité légale |

**Criticité = P × I**, de 1 à 9. Priorité **haute** pour une criticité ≥ 6, **moyenne** pour 3 ou 4, **basse** pour 1 ou 2.

La probabilité est estimée **a priori**, à partir de la nature de chaque exigence : nombre de limites, arithmétique, unités, fuseau horaire, concurrence, système externe. Elle **ne s'appuie pas sur la lecture du code**, conformément à l'énoncé : « le code ne fait pas foi ».

## 2. Registre des risques (21 risques)

| Id | Risque produit | Exigences | P | I | Criticité | Justification |
|---|---|---|---|---|---|---|
| R1 | **Double débit** du passager ou écritures incohérentes quand plusieurs paiements arrivent en même temps | EF-PAI-03, EF-PAI-07 | 3 | 3 | **9** | La concurrence est difficile à programmer et à tester ; un double débit est une perte d'argent directe et une perte de confiance (cf. cours, séance 1 : Mobile Money). |
| R2 | **Montant de course faux** : tranches de 500 m, minutes d'attente, arrondi au multiple de 25, minimum de 500 FCFA | EF-TAR-02 à 07, EF-PAI-02 | 3 | 3 | **9** | Nombreuses limites (1 000 m, 180 s), arrondis « entamés », conversion secondes → minutes ; chaque course est facturée avec cette formule. |
| R3 | **Majoration de nuit** appliquée à la mauvaise heure (fuseau du serveur au lieu de Douala, limites 22 h / 6 h) | EF-TAR-06, ENF-HOR-01 | 3 | 3 | **9** | Le fuseau horaire est un piège classique (cours, séance 9 : minuit UTC ≠ minuit à Douala) ; erreur de 30 % sur le prix. |
| R4 | **Distance GPS fausse** : formule non conforme (haversine), perte de précision sur de courtes distances, arrondis intermédiaires sur la trace | EF-TAR-01, EF-TAR-02, EF-PAI-01 | 2 | 3 | **6** | Calcul flottant (cours, séances 2 et 6) ; la distance détermine directement le prix. |
| R5 | **Commission ou comptabilité fausse** : arrondi de la commission, invariant débits = crédits + commissions | EF-PAI-05, EF-PAI-07, EF-ADM-02 | 2 | 3 | **6** | Arrondi « demi au supérieur » spécifique ; une erreur d'un franc par course se cumule. |
| R6 | **Contrôle d'accès** absent ou incomplet : un utilisateur lit ou agit sur la course d'un autre, un passager accède au back-office | EF-AUT-03, EF-CYC-02, ENF-SEC-01 | 2 | 3 | **6** | Une route oubliée suffit (OWASP A01:2025, cours séance 13). |
| R7 | **Jetons d'authentification faibles** : secret écrit dans le code, pas d'expiration à 2 h | EF-AUT-04, ENF-SEC-02 | 2 | 3 | **6** | Un secret connu permet de fabriquer un jeton administrateur. |
| R8 | **Injection de contenu (XSS)** dans les avis affichés sur la page publique du chauffeur | EF-NOT-03, ENF-SEC-03 | 2 | 3 | **6** | Saisie libre affichée à d'autres utilisateurs (OWASP A05:2025). |
| R9 | **Données personnelles dans les journaux** : téléphone complet, mot de passe, position GPS | ENF-CONF-01 (loi n°2024/017) | 2 | 3 | **6** | Non-conformité légale, en vigueur depuis le 23 juin 2026. |
| R10 | **Course dans un état incohérent après une panne** de la passerelle Mobile Money (refus, lenteur, délai dépassé) | EF-PAI-04, EF-PAI-06, ENF-ROB-01 | 3 | 3 | **9** | Système externe non maîtrisé ; risque de course bloquée en PAIEMENT_EN_COURS ou d'écritures sans débit. Probabilité relevée à 3 après revue de l'équipe : les coupures de réseau et les refus Orange Money / MTN MoMo sont fréquents, donc le traitement des pannes sera sollicité tous les jours ; le moindre défaut à cet endroit se manifestera vite. |
| R11 | **Transitions d'état interdites acceptées** : par exemple une course annulée qui démarre, ou une course payée de nouveau modifiée | F5, EF-CYC-01 | 2 | 3 | **6** | 8 états × 7 actions = 56 couples à contrôler ; une transition interdite peut mener à un paiement indu. |
| R12 | **Validation de l'inscription chauffeur** fausse : âge révolu, noms accentués, formats téléphone / permis / plaque, année de la moto | EF-CHF-01 à 11, EF-AUT-01 | 3 | 3 | **9** | Beaucoup de champs et de limites (dates, Unicode). Impact relevé à 3 après revue de l'équipe : accepter un chauffeur de moins de 21 ans ou une moto trop ancienne met en danger la **sécurité des passagers**, pas seulement le confort. |
| R13 | **Frais d'annulation ou suspension du chauffeur** faux | F6 (R1 à R5) | 2 | 2 | **4** | Table de décision à 5 règles, limite des 120 s. |
| R14 | **Mauvais chauffeur attribué** : éligibilité (note, nouveau chauffeur, rayon de 3 km), plus proche, égalité | EF-ATT-01 à 04 | 2 | 2 | **4** | Condition composée de 5 conditions (MC/DC) ; impact sur le service, pas sur l'argent. |
| R15 | **Performance insuffisante ou fuite mémoire** : estimations, statistiques sur 10 000 courses, cache non borné | ENF-PERF-01 à 03, EF-ADM-03 | 2 | 2 | **4** | Dépend de la quantité de données ; un cache non borné fait croître la mémoire. |
| R16 | **Dépendances vulnérables** (vulnérabilité élevée ou critique) | ENF-SEC-04 | 2 | 2 | **4** | Chaîne d'approvisionnement (OWASP A03:2025). |
| R17 | **Notation incorrecte** : double notation, note hors de 1 à 5, moyenne fausse | EF-NOT-01, EF-NOT-02 | 1 | 2 | **2** | Règles simples ; impact sur l'éligibilité des chauffeurs (R14). |
| R18 | **Validation lente** (déni de service par expression régulière) | ENF-PERF-04 | 1 | 2 | **2** | Expressions régulières simples a priori, à confirmer par fuzzing. |
| R19 | **Recherche du back-office** fausse : casse, accents, longueur de q | EF-ADM-01 | 1 | 1 | **1** | Fonction interne, administrateur seul. |
| R20 | **Identité du chauffeur non fiable** : le chauffeur affiché au passager (nom, plaque) n'est pas celui qui a été attribué, ou deux comptes partagent le même téléphone | EF-ATT-02, EF-ATT-04, EF-CYC-02, EF-CHF-10 | 2 | 3 | **6** | Ajouté par l'équipe : le passager doit pouvoir vérifier que celui qui vient le chercher est bien le chauffeur annoncé. Une incohérence est un risque de sécurité. |
| R21 | **Chauffeur déjà occupé attribué à une autre course** : un chauffeur en course (ou suspendu) peut être choisi de nouveau, y compris si deux passagers demandent une attribution au même moment | EF-ATT-01, EF-ATT-04, EF-PAI-05 | 2 | 3 | **6** | Ajouté par l'équipe : un chauffeur occupé ne doit plus pouvoir être choisi ; sinon un passager attend un chauffeur qui ne viendra pas, parfois la nuit. Deux attributions simultanées relèvent de la concurrence. |

## 3. Matrice probabilité × impact

|  | **Impact 1** | **Impact 2** | **Impact 3** |
|---|---|---|---|
| **P = 3** | | | **R1, R2, R3, R10, R12** |
| **P = 2** | | R13, R14, R15, R16 | R4, R5, R6, R7, R8, R9, R11, R20, R21 |
| **P = 1** | R19 | R17, R18 | |

## 4. Priorités qui en découlent

1. **Criticité 9 (R1, R2, R3, R10, R12) : effort maximal.** Valeurs limites à 3 valeurs (montants, heures, dates de naissance), oracle exact sans tolérance sur les montants, test concurrent, modèle TLA+ pour R1, mutation ≥ 80 % sur `src/domain`.
2. **Criticité 6 (R4 à R9, R11, R20, R21) : couverture complète des exigences.** Techniques ciblées pour chaque risque : propriétés et solutions manufacturées pour R4, table de décision et diagramme d'états pour R11, STRIDE et ZAP pour R6 à R9, injection de fautes pour R10.
3. **Criticité 4 (R13 à R16) : couverture nominale et aux limites**, table de décision complète pour R13, MC/DC pour R14, k6 pour R15.
4. **Criticité 1 et 2 (R17 à R19) : quelques cas représentatifs**, fuzzing pour R18.

L'ordre d'exécution des tests suit aussi la criticité : les tests des risques à 9 tournent en premier dans le pipeline.

## 5. Correspondance risque → technique → lot

| Risque | Technique principale (séance du cours) | Lot |
|---|---|---|
| R1 | Test concurrent, injection de fautes, invariant comptable, model checking TLA+ (6, 11) | 5, 9 |
| R2 | Classes d'équivalence, valeurs limites, oracle exact (3, 4) | 2, 3 |
| R3 | Valeurs limites sur l'heure, horloge injectée (`X-Test-Now`) et fuseau (4, 9) | 2, 3, 4 |
| R4 | Oracles par propriétés, référence différentielle, solution manufacturée (3, 6) | 5 |
| R5 | Valeurs limites sur l'arrondi, invariant de conservation (4, 6) | 3, 5 |
| R6, R7 | Tests d'API sur les droits, STRIDE, tests de jetons (12, 13) | 4, 8 |
| R8 | Charges XSS, test E2E de la page publique, ZAP (12, 13) | 6, 8 |
| R9 | Lecture du journal par `GET /api/test/journal` (13) | 8 |
| R10 | Injection de fautes sur la passerelle (`POST /api/test/passerelle`) (6) | 5 |
| R11 | Diagramme d'états, couverture de toutes les transitions et des transitions interdites (4, 11) | 2, 4, 9 |
| R12 | Classes d'équivalence par type, valeurs limites sur les dates (4) | 2, 3 |
| R13 | Table de décision (4) | 2, 3 |
| R14 | MC/DC (5) | 3 |
| R15 | k6 avec seuils, test d'endurance, profilage (12) | 7 |
| R16 | `npm audit`, Trivy (13) | 8, 10 |
| R17 | Classes et limites (4) | 3, 4 |
| R18 | Fuzzing avec mesure du temps (13) | 8 |
| R19 | Classes d'équivalence (4) | 4 |
| R20 | Tests d'API : chauffeur attribué = chauffeur affiché dans la course et sur sa page publique ; téléphone unique (12) | 4, 6 |
| R21 | Tests d'API : disponibilité après attribution, attributions simultanées ; table de décision et MC/DC de l'éligibilité (4, 5, 12) | 3, 4 |

## 6. Risques signalés mais hors du périmètre de la vérification

L'équipe a aussi relevé des risques réels pour un passager : conduite dangereuse, non-respect du code de la route, comportement suspect du chauffeur (par exemple un arrêt sans explication, la nuit, dans un lieu isolé). **Aucune exigence du cahier des charges ne les couvre** : on ne peut donc pas les *vérifier* (le produit est-il conforme à sa spécification ?). Ils relèvent de la *validation* (est-ce le bon produit pour le besoin réel ?), au sens de Boehm (cours, séance 1). Ils seront signalés dans le rapport final comme pistes d'exigences manquantes : partage du trajet en temps réel, bouton d'alerte, photo du chauffeur affichée avant la prise en charge.

Deux autres limites du cahier des charges ont été relevées à la lecture :

- **Paiement en espèces impossible** : seuls Orange Money et MTN MoMo sont prévus (EF-PAI-03). Un passager qui n'a que des espèces doit d'abord alimenter son compte, alors qu'il pourrait payer de la main à la main. C'est un besoin réel non couvert (validation).
- **Fausses informations à l'inscription** : la validation (EF-CHF-01 à 08) ne contrôle que le **format** des champs. Un numéro de permis bien formé mais faux, ou la plaque d'une autre moto, sera accepté. Nos tests vérifient que les formats sont bien contrôlés (R12) ; la vérification de l'**authenticité** des documents (permis, carte grise) manque au cahier des charges et sera signalée dans le rapport final.

Le plan de test (ISO/IEC/IEEE 29119-3), qui reprend ces priorités, fait l'objet du document `docs/lot1-plan-de-test.md`.