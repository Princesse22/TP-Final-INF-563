# Journal d'usage de l'IA — G03

Modèle : annexe D de l'énoncé. Une ligne par usage notable. Chaque membre tient sa section.

## André

Outil : Claude (assistant conversationnel d'Anthropic), utilisé du 5 au 8 décembre 2026 pour les
lots 3, 4 et les rapports d'anomalie. Règle suivie : chaque oracle vient du cahier des charges, jamais
de l'IA ni du code ; chaque proposition est exécutée et vérifiée avant d'être gardée.

| Date | Membre | Outil | Demande | Gardé | Rejeté, et pourquoi | Vérification |
|---|---|---|---|---|---|---|
| 05/12 | André | Claude | Lire l'énoncé, le CdC et le cours ; tests unitaires de validation F1 | 128 cas (116 conformes, 12 ANO-) ; oracle « ensemble des champs invalides » ; demande de référence en ASCII pour isoler chaque champ | Cas ambigus non tranchés par le CdC (nom en NFD, espace insécable, apostrophe typographique, 29 février, date avec heure) : risque de faux positif ; transmis comme ambiguïtés au lot 2 | Copie du code corrigée depuis le CdC, hors dépôt : 128/128 ; confirmé par Vitest 3.2.7 le 07/12 (12 échecs ANO- exactement) |
| 05/12 | André | Claude | Exécuter les tests sans Vitest (réseau coupé côté IA) | Exécuteur de remplacement utilisé seulement comme pré-vérification | Ne pas considérer ses résultats comme définitifs | Chaque fichier relancé avec le vrai Vitest avant commit : chiffres identiques à chaque fois |
| 05/12 | André | Claude | Conception des cas du tarif F3 | 33 cas en 5 groupes ; idée du **masquage** par le minimum de 500 FCFA, d'où l'observation du détail (tranches, minutes, nuit) | **Erreur de l'IA** : « 2 500 m = 2 tranches » (faux : 3), proposé comme frontière révélée par le montant ; remplacé par 2 000 / 2 001 m. Aussi annoncé « 34 cas » au lieu de 33 | Recalcul de tous les attendus par un oracle indépendant en entiers exacts ; vérification que 1,3 et 130/100 ne divergent pas sur la plage |
| 05/12 | André | Claude | Pousser le premier travail (Git) | Branches et PR, commits par fichier, messages « code F + mot » | Proposition de l'IA d'ajouter `.env.local` au `.gitignore` dans ma branche : refusée par André (hors de son lot ; point à traiter par le lot 8) | `npm run test:conforme` avant chaque commit |
| 07/12 | André | Claude | MC/DC sur l'éligibilité F4 | 6 cas MC/DC (n + 1), 6 limites, cas « sans note » ; positions par solution manufacturée (même méridien) | Test « pile 3 000 m » : verdict dépendant des arrondis, retiré et documenté comme limite | Erreur des flottants mesurée en 50 chiffres (< 10⁻⁶ m) ; mutation manuelle : 9 mutants sur 10 tués, le survivant est la limite connue |
| 07/12 | André | Claude | Choix du chauffeur (EF-ATT-02) | 8 cas dont `chf-10` avant `chf-9` (ordre lexicographique) | — | Mutation manuelle : 9/9 tués |
| 07/12 | André | Claude | Organisation Git en plusieurs branches | Fusion des 3 branches en une (`merge --no-ff`, commits d'origine conservés) | Organisation en une branche par étape proposée par l'IA : rejetée par l'équipe (une branche par membre) | 375 conformes / 42 ANO- identiques après fusion |
| 07/12 | André | Claude | Tests d'API du cycle de vie F5 (matrice état × action, acteurs) | Assistant `amenerA` ; 128 tests ; 2 défauts (EF-CYC-01, EF-CYC-02) | **Erreur de l'IA** : comptage des débits de la passerelle par identifiant de course, champ qui n'existe pas → 8 faux échecs. Repéré car les 8 actions échouaient ensemble avec des statuts corrects ; remplacé par un comptage avant / après. Attente fixe de 40 ms et latence de 150 ms jugées fragiles en CI : remplacées par une interrogation de l'état et 100 ms | 3 exécutions stables ; confirmé par Vitest (125 / 3) |
| 07/12 | André | Claude | Annulation F6 | Table R1 à R5, limites 119/120/121 s, séquences de suspension ; observation par l'API seulement | Vérifier `annuleePar` : champ non nommé par le CdC, donc rejeté | Hypothèse du 409 (aucun autre chauffeur éligible) vérifiée par calcul des distances et des moyennes de la démo |
| 07/12 | André | Claude | Paiement et notation F7, F8 | Traces manufacturées, deltas des statistiques, commissions 525 et 750 | **Erreur de conception de l'IA** : F3 à F5 échouaient tous sur la distance (2 600 m tronqué en 2 599), masquant ce qu'ils devaient vérifier ; corrigé par 2 600,3 m (« un test, une cause ») et ajout de F2b | Confirmé par Vitest (26 / 5) |
| 07/12 | André | Claude | Authentification, estimation, chauffeurs, back-office | Doublure d'horloge pour l'expiration du jeton ; détour 1 600,6 m → 2 001 m | **Biais** : l'IA a lu `src/infra/auth.ts` pour préparer son exécuteur et a posé l'étiquette `ANO-EF-AUT-04` avant d'exécuter le test ; signalé et documenté (docs/lot4/etape7) | Le test découle d'EF-AUT-04 ; l'échec est confirmé par l'exécution |
| 07/12 | André | Claude | Comptes et chiffres annoncés | — | Plusieurs erreurs de comptage de l'IA corrigées : « 13 routes » (16), « 10 transitions permises » (11), « 51 cas d'acteurs » (52) | Recomptage dans le fichier de test et par Vitest |
| 08/12 | André | Claude | Règles métier en unitaire (`regles.ts`) | 79 tests | Étiquettes ANO- écrites par anticipation : retirées, fichier exécuté sans étiquette, puis remises (7 échecs = 7 anticipés) | Référence réécrite depuis le CdC : 79/79 |
| 08/12 | André | Claude | Stryker et analyse des survivants | Configuration dédiée (unitaires sans ANO-) ; 9 tests ajoutés (longitude, tableaux, préfixes, heures) ; 82,43 % puis 85,15 % | **Erreurs de l'IA** : annonce de « 10 tests ajoutés » et de « 385 tests » (réalité : 9 et 456, `regles.test.ts` oublié) ; repérées à l'exécution. Survivants « faux » non comptés comme justes sans preuve | Hypothèse « mutants statiques non activés » vérifiée (Intl lève RangeError) ; chaque test ajouté vérifié par mutation manuelle ; équivalences vérifiées une par une ; constat que Stryker tournait à l'heure de Douala, relancé avec TZ=UTC |
| 08/12 | André | Claude | Rapports d'anomalie ANO-A01 à A11 | 11 rapports au modèle de l'annexe A, numérotation par auteur | — | Chaque valeur « obtenue » recoupée avec les sorties réelles de Vitest |
| 08/12 | André | Claude | Journal IA | Ce journal | — | **Défaut de méthode** : le journal n'a pas été tenu au fil de l'eau comme l'exige l'énoncé ; reconstitué le 08/12 à partir de la conversation datée et des notes de conception (docs/lot3, docs/lot4) |
| 09/12 | André | Claude | Méthode du journal | Désormais une mise à jour du journal à chaque étape, commitée avec l'étape | — | Commits du journal alignés sur ceux des étapes (historique Git) |
| 09/12 | André | Claude | Modèle TLA+ du cycle de vie et du paiement avec deux demandes concurrentes (lot 9) | `formel/BendSkin.tla`, 3 propriétés (2 sûretés, 1 vivacité), 3 configurations (CdC, défaut G03, conception non atomique) | Caractères accentués retirés des fichiers TLA+ et .cfg (risque de rejet par l'analyseur) | Verdicts et traces prévus par une exploration exhaustive indépendante (40, 64, 60 états), puis confirmés par TLC sur la machine d'André |
| 09/12 | André | Claude | Transformer les traces TLC en tests | `tests/api/tla-traces.api.test.ts` : trace 1 sur la règle et sur l'API ; trace 2 en deux paiements simultanés. **Défaut critique trouvé : double débit (ANO-A12)** | Rejouer la trace 1 exactement depuis DEMANDEE sur l'API : rejeté, aucun chauffeur assigné (ambiguïté 403 / 409) ; rejouée depuis ACCEPTEE | Contre-épreuve : les deux appels sérialisés donnent 200 puis 409 et un débit (comportement conforme) ; 3 exécutions identiques |
| 09/12 | André | Claude | Lancer TLC et interpréter ses sorties | Sorties des 3 configurations dans `formel/sorties/` ; extrait du journal applicatif (deux `paiement.ok` à la même milliseconde) ajouté comme pièce jointe à ANO-A12 | Fichiers `BendSkin_TTrace_*.tla` générés par TLC : non versionnés. Premier libellé « 64 et 60 états » corrigé : TLC s'arrête à la première violation (9 et 59) | TLC 2026.12.06 sur la machine d'André : verdicts et traces identiques aux prévisions de l'exploration indépendante |

### Regard critique (André)

- **Ce que l'IA a bien fait** : structurer la démarche (classes, limites, MC/DC, tables de
  décision), proposer des contrôles de faux positifs (copie de référence, oracle indépendant),
  repérer des pièges de conception (masquage par le minimum, angle mort de la longitude).
- **Ce qu'elle a mal fait** : des erreurs de calcul et de comptage, une hypothèse fausse sur une
  structure de données, un test qui mêlait deux causes, une étiquette posée avant l'exécution. Aucune
  n'aurait été vue sans exécution réelle et recalcul.
- **Apport le plus net** : le modèle TLA+ a fourni le scénario de double débit (deux lectures avant
  toute écriture) qu'aucun test séquentiel n'avait trouvé.
- **Règle retenue** : ne jamais garder un chiffre ou un oracle proposé par l'IA sans l'avoir recalculé
  depuis le cahier des charges ou constaté à l'exécution.
