# ANO-K01 : un commentaire d'avis est interprété comme du HTML sur la page publique du chauffeur

| Rubrique | Contenu |
|---|---|
| Identifiant et titre | ANO-K01 : un commentaire d'avis est interprété comme du HTML sur la page publique du chauffeur (XSS stockée) |
| Exigence violée | EF-NOT-03 (« aucun contenu saisi par un utilisateur n'est interprété comme du HTML ou du script »), ENF-SEC-03 |
| Environnement | Version G03 du kit, `src/` identique au commit `4c20dcf`. E2E : commit `c834fbd` (08/12/2026), serveur de production en mémoire, `TZ=UTC`, Node 22.6.0, Playwright 1.63.0 (Chromium). Vitest : commit `f9d90c8` (10/12/2026), mode mémoire, `TZ=UTC`, Vitest 3.2.7 sous Node 22.23.5 (Docker) ; résultat identique sous Vitest 4.1.12 le 12/12. |
| Préconditions | Course PAYEE d'un passager, que ce passager peut noter (F8). |
| Étapes de reproduction | 1. Le passager note la course et saisit le commentaire `<img src=x onerror=alert('XSS')>` (E2E ; le test Vitest rend `<img src=x onerror=alert(1)>` avec le composant d'avis).<br>2. N'importe quel visiteur ouvre `/chauffeurs/:id`, la page publique du chauffeur. |
| Résultat attendu | Le commentaire est affiché tel quel, comme du texte ; aucun script n'est exécuté. |
| Résultat obtenu | La balise est interprétée : la boîte d'alerte « XSS » s'ouvre (E2E). Dans le rendu du composant d'avis, l'élément `<img>` apparaît dans le HTML au lieu du texte échappé (Vitest). |
| Oracle et tolérance | E2E : aucune boîte de dialogue, et le texte saisi visible à l'identique. Vitest : le HTML rendu ne contient pas `<img` et contient `&lt;img` (commentaire échappé). Tol = 0. |
| Tests qui le démontrent | `tests/securite/injection.test.ts` › `ANO-ENF-SEC-03 / EF-NOT-03 - affiche le commentaire comme du texte` (Vitest, compté par la notation automatique) ; `tests/e2e/p4-notation-avis.spec.ts` › `ANO-EF-NOT-03 P4b …` (Playwright) |
| Contrôle de faux positif | Copie corrigée hors du dépôt (lots 6 et 8) : les deux tests passent (`docs/lot6/etape4-stabilite-faux-positifs.md`, `docs/lot8/etape7-faux-positifs.md`). |
| Sévérité / priorité | **Critique / Haute**. XSS stockée : le script s'exécute chez chaque visiteur de la page publique, sans action de sa part. La session est rangée dans le `localStorage`, à la portée du script : un avis piégé permet de voler le jeton des visiteurs connectés, administrateur compris. |
| Technique qui l'a révélé | Parcours de bout en bout avec saisie hostile (lot 6, P4b), puis test d'injection de contenu (lot 8, T3, STRIDE : altération). |
| Hypothèse de cause | `src/app/chauffeurs/[id]/Commentaires.tsx`, ligne 11 : le commentaire est inséré par `dangerouslySetInnerHTML` au lieu d'être rendu comme texte (code lu, non modifié). |
| Auteur, statut | Jovanny (G03) ; ouverte |

Reproduire : `npx vitest run tests/securite/injection.test.ts`, ou `npm run test:e2e:ano`.
Détail : `docs/lot6/etape3-parcours.md` (P4b) et `docs/lot8/etape4-tests-securite.md` (T3).
