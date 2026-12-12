# Lot 10 — Pipeline d'intégration continue

Le workflow [ci.yml](../../.github/workflows/ci.yml) s'exécute à chaque `push` et pull request.
Il utilise Node 22.13.0 (la version indiquée dans `.nvmrc`) et les outils d'analyse déjà définis dans
[docker-compose.yml](../../tests/securite/docker-compose.yml). Les images d'analyse sont épinglées
sur ARM64 ; les jobs Docker activent QEMU et appliquent
[docker-compose-arm64.yml](../../.github/workflows/docker-compose-arm64.yml) sur les runners GitHub
x64 pour conserver ces images et leurs empreintes du lot 8.

## Jobs et critères bloquants

| Job | Contrôles | Critère |
|---|---|---|
| `quality` | TypeScript, tests Vitest conformes avec couverture, build Next.js | toutes les commandes réussissent |
| `mutation` | Stryker sur `src/domain/**/*.ts` | score d'au moins **80 %** |
| `static-analysis` | ESLint et Semgrep (`p/javascript`, `p/typescript`, `p/react`, `p/jwt`, `p/secrets`) | aucune erreur |
| `dependencies` | `npm audit` et Trivy | aucune vulnérabilité haute ou critique |
| `e2e` | Playwright, Chromium, tests conformes | tous les tests passent |
| `anomalies` | Vitest et Playwright dont le titre commence par `ANO-` | job distinct, `continue-on-error` |

Les scripts `test:conforme`, `test:couverture:conforme` et `test:ano` sélectionnent les tests
Vitest par leur nom. La configuration `vitest.conforme.config.ts` applique la même exclusion à
Stryker. Les tests E2E utilisent les scripts déjà présents `test:e2e:conforme` et `test:e2e:ano`.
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

Les seuils de couverture sont dans `vitest.config.ts`; le seuil de mutation est configuré par
`thresholds.break` dans `stryker.config.mjs`. Le minimum de mutation de 80 % reprend l'exigence du
lot 3 : il n'est pas abaissé pour rendre le pipeline vert. La mesure initiale de 25 % a depuis été
remplacée par une mesure de 86,63 % (350 mutants tués, 50 survivants, 4 non couverts), au-dessus du
seuil bloquant.

## État des contrôles

Validation locale du 12/12/2026 avec Node 22.13.0, la version de `.nvmrc` et de la CI :

- qualité : typecheck, couverture conforme et build réussis ;
- mutation : 86,63 %, seuil de 80 % atteint ;
- ESLint : réussi ;
- `npm audit --package-lock-only --audit-level=high` : réussi ; trois vulnérabilités modérées
  signalées dans la dépendance transitive `minimatch`, aucune vulnérabilité haute ou critique ;
- E2E conforme : 10 tests réussis ;
- anomalies : elles restent séparées dans un job `continue-on-error` ; leurs échecs sont les
  démonstrations attendues des défauts du produit.

Semgrep et Trivy n'ont pas pu être relancés localement : le moteur Docker n'était pas démarré.
Le workflow les exécute sur GitHub Actions. Le scan ZAP actif du lot 8 n'est pas exécuté par ce
workflow et reste un contrôle distinct.

## Vérifications locales

- `npm run typecheck` : réussi.
- `npm run test:couverture:conforme` : 485 tests réussis, 70 ignorés ; couverture : 95,94 %
  instructions, 91,23 % branches, 100 % fonctions et 97,84 % lignes.
- `npm run build` : réussi.
- `npm run test:e2e:conforme` : 10 tests réussis.
- `npm run test:mutation` : 86,63 %, au-dessus du seuil de 80 %.
- ESLint : réussi ; npm audit : aucune vulnérabilité haute ou critique.
