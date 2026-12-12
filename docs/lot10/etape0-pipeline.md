# Lot 10 — Pipeline d'intégration continue

Le workflow [ci.yml](../../.github/workflows/ci.yml) s'exécute à chaque `push` et pull request.
Il utilise Node 22.13.0 (la version indiquée dans `.nvmrc`) et les outils d'analyse déjà définis dans
[docker-compose.yml](../../tests/securite/docker-compose.yml), avec les images épinglées du lot 8.

Le pipeline ne modifie pas `src/` (énoncé, § 6) : le code de l'application reste identique au
commit initial `4c20dcf`.

## Jobs et critères bloquants

| Job | Contrôles | Critère |
|---|---|---|
| `quality` | TypeScript, tests Vitest conformes avec couverture, build Next.js | toutes les commandes réussissent |
| `mutation` | Stryker sur `src/domain/**/*.ts` | score d'au moins **80 %** |
| `static-analysis` | ESLint et Semgrep (`p/javascript`, `p/typescript`, `p/react`, `p/jwt`, `p/secrets`) | aucune erreur ; les deux constats ESLint de `src/` triés au lot 8 restent en avertissement |
| `dependencies` | `npm audit` et Trivy | aucune vulnérabilité haute ou critique |
| `e2e` | Playwright, Chromium, tests conformes | tous les tests passent |
| `anomalies` | Vitest et Playwright dont le titre commence par `ANO-` | job distinct, `continue-on-error` |

Les scripts `test:conforme`, `test:couverture:conforme` et `test:ano` sélectionnent les tests
Vitest par leur nom. Stryker utilise `vitest.stryker.config.ts` (lot 3) : les tests unitaires
seulement, avec la même exclusion des `ANO-`. Les tests E2E utilisent les scripts déjà présents `test:e2e:conforme` et `test:e2e:ano`.
Les tests qui démontrent une anomalie restent exécutables et ne sont pas désactivés.

## Seuils versionnés et mesure initiale

La couverture V8 porte sur `src/domain/**` et `src/services/**`. Les seuils ont été fixés sous
leurs mesures de référence du 10/12/2026 :

| Mesure | Référence | Seuil bloquant |
|---|---:|---:|
| Instructions | 75,61 % | 75 % |
| Branches | 68,53 % | 68 % |
| Fonctions | 85,18 % | 85 % |
| Lignes | 75,61 % | 75 % |
| Mutation Stryker (mesure initiale) | 25,00 % | **80 %** |

Les seuils de couverture sont dans `vitest.config.ts` ; le seuil de mutation est
`thresholds.break: 80` dans `stryker.config.mjs` : sous 80 %, `stryker run` échoue et le job
`mutation` bloque. Le minimum de mutation de 80 % reprend l'exigence du
lot 3 : il n'est pas abaissé pour rendre le pipeline vert. La mesure initiale de 25 % a depuis été
remplacée par une mesure de 86,63 % (350 mutants tués, 50 survivants, 4 non couverts), puis par
87,38 % le 12/12/2026 (353 tués, 47 survivants, 4 non couverts), au-dessus du seuil bloquant.

## État des contrôles

Validation locale du 12/12/2026 avec Node 22.13.0, la version de `.nvmrc` et de la CI :

- qualité : typecheck, couverture conforme et build réussis ;
- mutation et ESLint : revérifiés après la remise de `src/` à l'identique (ci-dessous) ;
- `npm audit --package-lock-only --audit-level=high` : réussi ; trois vulnérabilités modérées
  signalées dans la dépendance transitive `minimatch`, aucune vulnérabilité haute ou critique ;
- E2E conforme : 10 tests réussis ;
- anomalies : elles restent séparées dans un job `continue-on-error` ; leurs échecs sont les
  démonstrations attendues des défauts du produit.

Semgrep et Trivy n'ont pas pu être relancés localement : le moteur Docker n'était pas démarré.
Le workflow les exécute sur GitHub Actions. Le scan ZAP actif du lot 8 n'est pas exécuté par ce
workflow et reste un contrôle distinct (exécuté le 12/12/2026, lot 8, étape 6).

### Revérification après la remise de `src/` à l'identique (12/12/2026)

Dans Docker, avec l'image `node:22-alpine` épinglée du lot 8 (Node 22.23.5) :

- ESLint (`docker compose -f tests/securite/docker-compose.yml run --rm eslint src`) : 0 erreur,
  2 avertissements (les deux constats de `src/` triés au lot 8), code de sortie 0. La configuration
  affichée par `--print-config` confirme que ces deux règles restent des erreurs pour tous les
  autres fichiers.
- Stryker (`npx stryker run`) : 87,38 % (353 tués, 47 survivants, 4 non couverts, 0 erreur) ;
  Stryker indique « Final mutation score of 87.38 is greater than or equal to break threshold 80 »,
  code de sortie 0.

## Vérifications locales

- `npm run typecheck` : réussi.
- `npm run test:couverture:conforme` : 485 tests réussis, 70 ignorés ; couverture : 95,94 %
  instructions, 91,23 % branches, 100 % fonctions et 97,84 % lignes.
- `npm run build` : réussi.
- `npm run test:e2e:conforme` : 10 tests réussis.
- `npm run test:mutation` : 87,38 %, au-dessus du seuil de 80 % (revérifié dans Docker).
- ESLint : réussi, 2 avertissements ; npm audit : aucune vulnérabilité haute ou critique.
