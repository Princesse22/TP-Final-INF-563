# Lot 10 — Pipeline d'intégration continue

Le workflow [ci.yml](../../.github/workflows/ci.yml) s'exécute à chaque `push` et pull request.
Il utilise Node 22 et les outils d'analyse déjà définis dans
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
| Mutation Stryker | 25,00 % | **80 %** |

Les seuils de couverture sont dans `vitest.config.ts`; le seuil de mutation est configuré par
`thresholds.break` dans `stryker.config.mjs`. Le minimum de mutation de 80 % reprend l'exigence du
lot 3 : il n'est pas abaissé pour rendre le pipeline vert. La mesure actuelle (101 mutants tués sur
404, 233 survivants et 70 sans couverture) est insuffisante et fait donc échouer le job mutation.

## État des contrôles

Sur G03, les contrôles de sécurité ont déjà relevé deux erreurs ESLint et des vulnérabilités hautes
et critiques dans les dépendances. Ces jobs restent bloquants conformément à ENF-SEC-04 : leurs
échecs signalent les écarts connus, ils ne sont pas masqués par le job non bloquant des anomalies.
Le scan ZAP actif du lot 8 n'est pas exécuté par ce workflow et reste un contrôle non réalisé.

## Vérifications locales

- `npm run typecheck` : réussi.
- Vitest conforme avec couverture : 11 tests réussis, 3 anomalies exclues ; les quatre seuils de
  couverture passent.
- Playwright conforme : 10 tests réussis.
- Sélection ANO : 3 tests Vitest et 4 tests E2E exécutés séparément ; ils échouent comme attendu
  sur G03.
- Semgrep : 0 résultat avec les règles du workflow.
- `npm audit` : échec bloquant, 15 vulnérabilités dont 1 élevée et 4 critiques.
- Trivy : échec bloquant, 2 vulnérabilités élevées et 1 critique dans les dépendances de production.
  La base locale existante a été utilisée après l'échec de son actualisation (délai réseau dépassé).
- ESLint : échec bloquant, 2 erreurs.
- Stryker : échec bloquant à 25 % (minimum requis : 80 %).
