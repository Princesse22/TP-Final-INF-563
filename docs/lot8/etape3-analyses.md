# Lot 8 — Étape 3 : analyses statiques et des dépendances

Auteur : Jovanny (G03). Référence unique : cahier des charges v1.0, § 1.2, EF-NOT-03,
ENF-SEC-02, ENF-SEC-03, ENF-SEC-04, ENF-CONF-01.

## 1. ESLint

Le premier passage sur `src` avec ESLint 10.16.0 et typescript-eslint 8.75.0 signale 2 erreurs :

| Fichier | Ligne | Alerte | Verdict |
|---|---|---|---|
| `src/domain/regles.ts` | 2 | `FRAIS_ANNULATION_ARRIVEE` déclaré mais inutilisé | Observation : défaut de qualité, aucune exigence de sécurité du CdC |
| `src/domain/validation.ts` | 7 | échappement inutile du tiret dans `RE_NOM` | Faux positif / observation : l'expression reste valide |

Sorties : `tests/securite/resultats/eslint-g03.txt` et `.json`.

## 2. Semgrep

Semgrep 1.187.0 est passé avec les jeux `p/javascript`, `p/typescript`, `p/react`, `p/jwt` et
`p/secrets`. Le rapport JSON contient 35 fichiers analysés, aucune alerte et aucune erreur
Semgrep.

Sorties : `tests/securite/resultats/semgrep-g03.txt` et `.json`.

## 3. npm audit

Le rapport de la liste complète des dépendances trouve 15 vulnérabilités : 10 modérées, 1 élevée
et 4 critiques. Les dépendances de développement expliquent notamment les vulnérabilités de
`vitest`, `glob` et `tinypool`.

Pour ENF-SEC-04, les vulnérabilités livrées avec l'application sont celles présentes dans
`dependencies` :

| Dépendance | Gravité | Alerte | Verdict |
|---|---|---|---|
| `mongodb` 6.22.0 | critique | SRV peut rediriger hors du domaine attendu | ANO-ENF-SEC-04 probable, à confirmer avec le fix 7.8.0 |
| `postcss` 8.4.31 | élevée/modérée | XSS et informations via CSS/source map | ANO-ENF-SEC-04 probable, dépendance livrée par Next.js |

Sortie : `tests/securite/resultats/npm-audit-g03.txt`.

## 4. Trivy

Trivy 0.77.0 analyse `package-lock.json` et le `Dockerfile` :

- 5 vulnérabilités dans les dépendances : 1 critique, 2 élevées, 2 modérées ;
- 2 erreurs de configuration Docker : utilisateur non-root manquant (élevée) et `HEALTHCHECK`
  absent (faible).
- Les vulnérabilités confirmées sont `mongodb` et `postcss`, déjà présentes dans npm audit.

Sortie : `tests/securite/resultats/trivy-fs-g03.txt`.

## 5. Tests Vitest

Les suites T1 à T6 sont dans `tests/securite/`. Le premier passage corrige une mauvaise préparation
de T4 : la recherche utilise maintenant un jeton administrateur. Le passage retenu compte 7 tests
réussis sur 10.

| Test | Résultat G03 | Exigence |
|---|---|---|
| T1 | échec : le jeton est signé avec `bendskin`, pas `JWT_SECRET` | ANO-ENF-SEC-02 |
| T2 | réussi : four forgery rejetée 401 | EF-AUT-03 |
| T3 | échec : `<img>` apparaît tel quel dans le HTML | ANO-ENF-SEC-03 / ANO-EF-NOT-03 |
| T4 | réussi : recherche textuelle et objets `{$ne:...}` rejetés | EF-ADM-01, EF-AUT-02 |
| T5 | échec : téléphone complet et mot de passe apparaissent dans le journal | ANO-ENF-CONF-01 |
| T6 | réussi : 300 saisies aléatoires, aucune exception ni dépassement 50 ms observé | ENF-PERF-04 |

Sortie : `tests/securite/resultats/vitest-g03.txt`.
