# ANO-K04 : le secret de signature des jetons est écrit dans le code, JWT_SECRET est ignoré

| Rubrique | Contenu |
|---|---|
| Identifiant et titre | ANO-K04 : les jetons sont signés avec le secret `'bendskin'` écrit dans le code ; la variable `JWT_SECRET` est ignorée |
| Exigence violée | ENF-SEC-02 (« le secret de signature des jetons n'est jamais écrit dans le code ; il provient de l'environnement ») ; paramètre du § 1.2 (« JWT HS256, secret fourni par la variable d'environnement JWT_SECRET (32 caractères au moins) ») |
| Environnement | Version G03 du kit, `src/` identique au commit `4c20dcf`. Commit `f9d90c8` (10/12/2026) ; mode mémoire, `TZ=UTC`, `JWT_SECRET` de 41 caractères fourni par `vitest.config.ts` ; Vitest 3.2.7 sous Node 22.23.5 (Docker) ; résultat identique sous Vitest 4.1.12 le 12/12. |
| Préconditions | Compte de démonstration ; `JWT_SECRET` défini dans l'environnement. |
| Étapes de reproduction | 1. `POST /api/auth/connexion` avec un compte de démonstration.<br>2. Vérifier la signature HS256 du jeton reçu avec les octets UTF-8 de `JWT_SECRET` (bibliothèque `jose`). |
| Résultat attendu | La signature se vérifie avec `JWT_SECRET`. |
| Résultat obtenu | La vérification échoue : le jeton est signé avec une autre clé. |
| Oracle et tolérance | Vérification cryptographique de la signature : réussie ou non. Tol = 0. |
| Test qui le démontre | `tests/securite/jetons.test.ts` › `ANO-ENF-SEC-02 - verifie le jeton avec JWT_SECRET` (Vitest, compté par la notation automatique) |
| Contrôle de faux positif | Copie corrigée (signature à partir de `JWT_SECRET`) : le test passe (`docs/lot8/etape7-faux-positifs.md`). |
| Sévérité / priorité | **Critique / Haute**. Quiconque lit le dépôt ou l'image peut signer un jeton valide pour n'importe quel compte, administrateur compris : accès complet au back-office et aux courses de tous. Le secret fait 8 caractères, sous les 32 exigés. |
| Technique qui l'a révélé | Analyse STRIDE (menace M01, usurpation), puis test automatisé sur les jetons (T1). |
| Hypothèse de cause | `src/infra/auth.ts`, ligne 8 : `new TextEncoder().encode('bendskin')` sert de clé au lieu de `process.env.JWT_SECRET` (code lu, non modifié). |
| Auteur, statut | Jovanny (G03) ; ouverte |

Reproduire : `npx vitest run tests/securite/jetons.test.ts`. Détail : `docs/lot8/etape4-tests-securite.md` (T1).
