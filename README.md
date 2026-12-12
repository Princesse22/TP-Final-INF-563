# BendSkin Go

Application de réservation et de paiement de moto-taxis à Douala, fournie pour le projet final de l'UE INF563 (Vérification et validation de logiciel).

> Cette application contient des défauts. Vous n'avez pas à la développer : votre travail est de la vérifier et de la valider, c'est-à-dire trouver où elle s'écarte du cahier des charges, le démontrer par des tests automatisés et le documenter.
> La référence est le cahier des charges fourni avec le projet, pas le code.

## Prérequis

La version de référence est **Node.js 22.13.0**, indiquée dans `.nvmrc` et utilisée par la CI.
Le projet accepte également les versions prévues par `package.json` (`^22.13.0`, `^24.0.0` ou
`>=26.0.0`). Avec nvm, installez et activez la version du dépôt avec `nvm install && nvm use`.
Docker n'est pas obligatoire pour démarrer l'application ou lancer les tests Vitest.

## Démarrer (sans base de données)

```bash
npm ci
cp .env.example .env.local
npm run dev            # http://localhost:3000, données en mémoire
```

Dans ce mode, les données de démonstration sont chargées en mémoire et remises à zéro à chaque redémarrage. C'est suffisant pour la plus grande partie du projet.

## Démarrer avec MongoDB (lots 4 et 7)

Trois possibilités, au choix.

1. Avec Docker, si vous l'avez :

   ```bash
   docker compose up --build   # application + MongoDB 7, http://localhost:3000
   ```

2. Avec MongoDB Community installé sur votre machine (Windows, Linux ou macOS). Démarrez le serveur MongoDB, puis ajoutez cette ligne dans `.env.local` :

   ```
   MONGODB_URI=mongodb://localhost:27017
   ```

   et lancez `npm run dev`.

3. Avec une base gratuite MongoDB Atlas (en ligne). Créez la base, copiez l'adresse de connexion fournie par Atlas dans `MONGODB_URI` (fichier `.env.local`), puis lancez `npm run dev`. Il faut une connexion internet stable.

Au premier démarrage, la base vide reçoit automatiquement les données de démonstration.

## Comptes de démonstration

| Rôle | Téléphone | Mot de passe |
|---|---|---|
| Administrateur | +237600000000 | admin-bendskin-2026 |
| Passagère (Aïcha Mbarga) | +237677000001 | motdepasse-demo |
| Passager (Jean-Paul Essomba) | +237677000002 | motdepasse-demo |
| Chauffeurs chf-1 à chf-4 | +237699000001 à +237699000004 | motdepasse-demo |

## Mode test (`TEST_MODE=1`)

Points d'accès réservés aux tests, pour **contrôler** et **observer** le système :

| Point d'accès | Rôle |
|---|---|
| en-tête `X-Test-Now: 2026-11-23T21:30:00Z` | remplace l'horloge du serveur pour la requête |
| `POST /api/test/passerelle` `{ "mode": "ok" \| "echec" \| "delai", "latenceMs": 0 }` | règle la passerelle Mobile Money simulée (injection de fautes) |
| `GET /api/test/passerelle` | débits réellement acceptés par l'opérateur |
| `POST /api/test/reset` | remet les données de démonstration |
| `GET /api/test/journal` | dernières lignes du journal applicatif |

## Organisation du code

```
src/domain/     règles métier pures (tarif, distance, validation, états, annulation, commission)
src/services/   cas d'utilisation (orchestration, autorisations, paiement)
src/infra/      dépôts (mémoire, MongoDB), passerelle simulée, authentification, cache, journal
src/api/        utilitaires HTTP communs
src/app/api/    API REST (gestionnaires de routes Next.js)
src/app/        pages web
tests/          un exemple de test par niveau : unit, api, e2e (Playwright), perf (k6)
```

## Commandes de test

| Commande | Rôle |
|---|---|
| `npm run typecheck` | vérification des types |
| `npm run test:conforme` | tests Vitest conformes (commande locale recommandée) |
| `npm run test:couverture:conforme` | mêmes tests conformes avec couverture ; commande CI |
| `npm run test:ano` | démontre les anomalies connues ; certains tests échouent volontairement |
| `npm test` | tous les tests Vitest, y compris les anomalies connues |
| `npm run test:couverture` | couverture de tous les tests |
| `npm run test:mutation` | test de mutation (Stryker) sur `src/domain` |
| `npm run test:e2e:conforme` | tests de bout en bout conformes (Playwright) |
| `npm run test:e2e:ano` | démonstrations E2E des anomalies connues |
| `k6 run tests/perf/estimation.k6.js` | test de charge (k6 installé séparément) |

Les tests `ANO-` documentent des défauts de l'application fournie : leur échec est attendu et ils
sont isolés des commandes conformes dans la CI.
Pour exécuter les tests E2E la première fois, installez Chromium avec `npx playwright install chromium`.
`tests/helpers/api.ts` permet d'appeler l'API **sans serveur**, en processus, avec le dépôt en mémoire : c'est le moyen le plus rapide d'écrire des tests d'API.

## Correspondance avec les outils du cours

| Cours (Java) | Ce projet |
|---|---|
| JUnit 5, `@ParameterizedTest` | Vitest, `test.each` |
| Mockito | `vi.fn`, `vi.spyOn`, `vi.mock`, dépôt en mémoire (fake) |
| JaCoCo | `vitest --coverage` (v8) |
| PIT | Stryker |
| REST Assured | `tests/helpers/api.ts`, ou `fetch` / Playwright `request` |
| Pact JVM | Pact JS |
| SpotBugs, SonarQube | ESLint + typescript-eslint, SonarQube, Semgrep |
| Dependency-Check | `npm audit`, Trivy |
| JFR, VisualVM | `node --cpu-prof`, `node --inspect` + Chrome DevTools, Clinic.js |
