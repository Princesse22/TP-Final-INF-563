# Lot 8 — Étape 3 : analyses statiques et des dépendances

Auteur : Jovanny (G03). Référence unique : cahier des charges v1.0, § 1.2, EF-NOT-03,
ENF-SEC-02, ENF-SEC-03, ENF-SEC-04, ENF-CONF-01.

## 1. ESLint

Le premier passage sur `src` avec ESLint 10.16.0 et typescript-eslint 8.75.0 signale 2 erreurs :

| Fichier | Ligne | Alerte | Verdict |
|---|---|---|---|
| `src/domain/regles.ts` | 2 | `FRAIS_ANNULATION_ARRIVEE` déclaré mais inutilisé | Vrai problème : cette constante vaut 300 FCFA, les frais de la règle R4 (F6) que l'application n'applique jamais ; l'alerte pointe la cause d'ANO-A08 |
| `src/domain/validation.ts` | 7 | échappement inutile du tiret dans `RE_NOM` | Faux positif / observation : l'expression reste valide |

Sorties : `tests/securite/resultats/eslint-g03.txt` et `.json`.

Dans le pipeline (lot 10), `src/` ne se modifie pas (énoncé, § 6) : la configuration
`tests/securite/outils/eslint.config.mjs` ramène ces deux règles, pour ces deux fichiers seulement,
au niveau avertissement. Les deux constats restent affichés ; toute autre erreur ESLint bloque.

## 2. Semgrep

Semgrep 1.187.0 est passé avec les jeux `p/javascript`, `p/typescript`, `p/react`, `p/jwt` et
`p/secrets`. Le rapport JSON contient 35 fichiers analysés, aucune alerte et aucune erreur
Semgrep.

Sorties : `tests/securite/resultats/semgrep-g03.txt` et `.json`.

## 3. npm audit

Le rapport de la liste complète des dépendances trouve 15 vulnérabilités : 10 modérées, 1 élevée
et 4 critiques. Les dépendances de développement expliquent notamment les vulnérabilités de
`vitest`, `glob` et `tinypool`.

Pour ENF-SEC-04, l'audit restreint aux dépendances de production trouve 3 vulnérabilités : 1
critique, 1 élevée et 1 modérée. Les deux alertes les plus graves sont :

| Dépendance | Gravité | Alerte | Verdict |
|---|---|---|---|
| `mongodb` 6.22.0 | critique | SRV peut rediriger hors du domaine attendu | ANO-ENF-SEC-04 : dépendance livrée, correctif annoncé en 7.8.0 |
| `postcss` 8.4.31 | élevée | XSS et informations via CSS/source map | ANO-ENF-SEC-04 : dépendance livrée par Next.js |

L'audit complet, dépendances de développement comprises, reste à 15 vulnérabilités. Sorties :
`tests/securite/resultats/npm-audit-g03.txt` et `npm-audit-prod-g03.txt`.

Mise à jour du 12/12/2026 : le commit `309aa52` a monté `mongodb` en 7.10.0 et forcé `postcss`
8.5.35 et `qs` 6.17.1 dans `package.json`, pour que le job `dependencies` du pipeline (lot 10)
passe. ANO-ENF-SEC-04 reste un défaut de G03 **tel que livré** : `npm-audit-prod-g03.txt` a été
mesuré avant cette mise à jour. Elle ne change pas nos tests : vérifiés le 12/12 dans Docker avec
les versions d'origine (Vitest 3.2.7, `mongodb` 6.22.0) et avec les nouvelles (Vitest 4.1.12,
`mongodb` 7.10.0), ils donnent les mêmes résultats, soit 67 tests `ANO-` en échec et aucun test
conforme en échec.

## 4. Trivy

Trivy 0.77.0 analyse `package-lock.json` et le `Dockerfile` :

- 5 vulnérabilités dans les dépendances : 1 critique, 2 élevées, 2 modérées ;
- 2 erreurs de configuration Docker : utilisateur non-root manquant (élevée) et `HEALTHCHECK`
  absent (faible).
- Les vulnérabilités confirmées sont `mongodb` et `postcss`, déjà présentes dans npm audit.
- Le scan de l'image `bendskin-lot7-app:g03` détecte 56 vulnérabilités dans son contenu Node.js
  (2 critiques, 36 élevées, 17 modérées, 1 faible). L'analyse de l'image inclut aussi des paquets
  système et des outils Node présents dans l'image ; la sortie brute est conservée pour que ces
  composants puissent être distingués des dépendances applicatives.

`mongodb` et `postcss` sont confirmés dans les dépendances de production de l'application, ce qui
suffit à constater un écart à ENF-SEC-04. Le scan d'image signale aussi `cross-spawn` critique dans
`/usr/local/lib/node_modules/npm` : il provient du npm global de l'image Node, pas de
`app/node_modules`, et l'image lance `node server.js` (pas npm). Les avis de cette dépendance
concernent l'exécution de batch Windows ; observation sur l'image, pas défaut confirmé du service
Linux. Sorties : `trivy-fs-g03.txt` et `trivy-image-g03.txt`.

## 5. Tests Vitest

Les suites T1 à T6 sont dans `tests/securite/`. Le premier passage corrige une mauvaise préparation
de T4 : la recherche utilise maintenant un jeton administrateur. Le passage retenu compte 7 tests
réussis sur 10.

| Test | Résultat G03 | Exigence |
|---|---|---|
| T1 | échec : le jeton est signé avec `bendskin`, pas `JWT_SECRET` | ANO-ENF-SEC-02 |
| T2 | réussi : les quatre falsifications sont rejetées 401 | EF-AUT-03 |
| T3 | échec : `<img>` apparaît tel quel dans le HTML | ANO-ENF-SEC-03 / ANO-EF-NOT-03 |
| T4 | réussi : recherche textuelle et objets `{$ne:...}` rejetés | EF-ADM-01, EF-AUT-02 |
| T5 | échec : téléphone complet et mot de passe apparaissent dans le journal | ANO-ENF-CONF-01 |
| T6 | réussi : 300 saisies aléatoires, aucune exception ni dépassement 50 ms observé | ENF-PERF-04 |

Sortie : `tests/securite/resultats/vitest-g03.txt`.
