# ANO-A01 : les noms contenant des lettres accentuées sont refusés à l'inscription

| Rubrique | Contenu |
|---|---|
| Identifiant et titre | ANO-A01 : les noms contenant des lettres accentuées sont refusés à l'inscription |
| Exigence violée | EF-CHF-01 (chauffeur) et EF-AUT-01 (passager, mêmes règles) |
| Environnement | Version G03 du kit, branche `andre/lots-3-4-9`, commit `9511a93` ; mode mémoire (`TEST_MODE=1`) ; fuseau du serveur de test : UTC (`TZ=UTC`, vitest.config.ts) ; Node 22, Vitest 3.2.7. Constatée les 5 et 7 décembre 2026. |
| Préconditions | Données de démonstration ; aucune. |
| Étapes de reproduction | 1. `POST /api/chauffeurs` avec une demande valide dont `nom` = « Hervé Kamga » (tous les autres champs valides : voir `CHAUFFEUR` dans `tests/api/chauffeurs-admin.api.test.ts`).<br>2. `POST /api/auth/inscription` avec `{ nom: "Aïcha Kamga", telephone: "+237677123456", motDePasse: "motdepasse" }`.<br>3. En unitaire : `validerChauffeur` avec `nom` = « Paul Ngô », « Hervé N'Diaye » (exemples du CdC), « Éric », « François Bétí », « é » × 50. |
| Résultat attendu | 201 { id } ; en unitaire, aucune erreur (`{}`). Le CdC autorise explicitement les lettres Unicode et donne « Paul Ngô » et « Hervé N'Diaye » en exemple. |
| Résultat obtenu | 400, `erreurs.nom` = « nom invalide » ; en unitaire, champ `nom` signalé. |
| Oracle et tolérance | Ensemble des champs signalés comparé à l'ensemble attendu (différence symétrique, Tol = 0) ; statut HTTP exact. |
| Tests qui le démontrent | `tests/unit/validation.test.ts` › `ANO-EF-CHF-01 CHF-01-A1` à `A5`<br>`tests/unit/validation.test.ts` › `ANO-EF-AUT-01 AUT-01-A1` (« Aïcha Mbarga », compte de démonstration)<br>`tests/api/auth-estimation.api.test.ts` › `ANO-EF-AUT-01 nom accentué « Aïcha Kamga »`<br>`tests/api/chauffeurs-admin.api.test.ts` › `ANO-EF-CHF-01 « Hervé Kamga »` |
| Sévérité / priorité | **Majeure / Haute**. Une part importante des noms camerounais porte des accents : ces utilisateurs ne peuvent pas s'inscrire. Le compte de démonstration « Aïcha Mbarga » ne pourrait pas être recréé. |
| Technique qui l'a révélé | Classes d'équivalence par type (chaîne Unicode), exemples du CdC. |
| Hypothèse de cause | `src/domain/validation.ts`, expression du nom limitée à `[A-Za-z]` (ASCII) au lieu des lettres Unicode (`\p{L}`, drapeau `u`). |
| Auteur, statut | André (G03) ; ouverte |

Reproduire : `npm run test:ano` (job séparé), ou le fichier de test cité avec `npx vitest run <fichier>`.
