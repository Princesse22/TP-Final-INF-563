# ANO-K06 : l'application est livrée avec des dépendances aux vulnérabilités critiques et élevées

| Rubrique | Contenu |
|---|---|
| Identifiant et titre | ANO-K06 : les dépendances de production livrées (`mongodb` 6.22.0, `postcss` 8.4.31) ont des vulnérabilités connues critique et élevée |
| Exigence violée | ENF-SEC-04 (« les dépendances ne présentent pas de vulnérabilité connue de gravité élevée ou critique ») |
| Environnement | `package.json` et `package-lock.json` du kit G03, commit `4c20dcf`. Analyses du 10/12/2026, commit `7bf30f7` : `npm audit --package-lock-only` (npm 10.9 sous Node 22.23.5, Docker) et Trivy 0.77.0 (image épinglée). |
| Préconditions | Aucune : analyse du fichier de verrouillage, sans exécuter l'application. |
| Étapes de reproduction | 1. Revenir aux fichiers livrés : `git show 4c20dcf:package-lock.json`.<br>2. `npm audit --package-lock-only --omit=dev` ; Trivy `fs --scanners vuln --severity HIGH,CRITICAL`. |
| Résultat attendu | Aucune vulnérabilité élevée ou critique. |
| Résultat obtenu | Dépendances de production : 3 vulnérabilités, dont **`mongodb` 6.22.0, critique** (une adresse SRV peut rediriger hors du domaine attendu, corrigée en 7.8.0) et **`postcss` 8.4.31, élevée** (livrée par Next.js). Trivy confirme les deux. |
| Oracle et tolérance | Gravité indiquée par la base d'avis de npm et par Trivy : aucune élevée ou critique tolérée. |
| Test qui le démontre | Aucun test Vitest (constat d'outil). Preuves : `tests/securite/resultats/npm-audit-prod-g03.txt`, `npm-audit-g03.txt`, `trivy-fs-g03.txt`. Le job `dependencies` du pipeline (lot 10) applique ce seuil. |
| Contrôle de faux positif | Tri au lot 8, étape 3 : seules les dépendances de production effectivement livrées sont retenues ; `cross-spawn`, signalé dans l'image Docker, vient du npm global de l'image et reste une observation. |
| Sévérité / priorité | **Majeure / Moyenne**. L'exploitation de `mongodb` demande de contrôler la résolution DNS de l'adresse SRV de la base, mais la faille touche le lien avec la base de production. La correction est une mise à jour de version, sans changement de code. |
| Technique qui l'a révélé | Analyse des dépendances (npm audit, Trivy). |
| Hypothèse de cause | Versions épinglées dans le `package.json` livré, antérieures aux correctifs. Depuis le commit `309aa52` (12/12/2026), le dépôt monte `mongodb` en 7.10.0 et force `postcss` 8.5.35 : le pipeline est vert, mais l'application telle que livrée reste concernée (`docs/lot8/etape3-analyses.md`, § 3). |
| Auteur, statut | Jovanny (G03) ; ouverte pour la version livrée |

Détail : `docs/lot8/etape3-analyses.md`, § 3 et § 4.
