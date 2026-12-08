# Lot 6 — Étape 1 : outillage Playwright

Auteur : Jovanny (G03). Référence unique : cahier des charges v1.0, § 1 (conventions), § 1.2, § 4.1,
ENF-HOR-01, ENF-SEC-02.

Fichiers :
- `playwright.config.ts` — configuration des parcours de bout en bout ;
- `package.json` — scripts `test:e2e:conforme` et `test:e2e:ano`.

Conception des parcours : [étape 0](etape0-conception-parcours.md).

## 1. Configuration

| Choix | Raison |
|---|---|
| Chromium seul, un worker, aucune relance automatique | un seul serveur garde les données en mémoire : les tests partagent un état (séance 9, diapo 204) ; un test instable se corrige, il ne se relance pas (séance 12, diapo 284) |
| serveur de production démarré par Playwright : `next build`, puis `next start` sur 127.0.0.1:3100 | jamais un `npm run dev` oublié sur le port 3000 ; les points d'accès de test ne sont pas exposés au réseau local |
| `TEST_MODE=1` | points d'accès de test (CdC § 4.1) |
| `TZ=UTC` pour le serveur | ENF-HOR-01 : l'heure de Douala « quel que soit le fuseau du serveur ». Sur une machine réglée sur Douala, un défaut de fuseau resterait caché |
| `MONGODB_URI` vide | dépôt en mémoire, même si un `.env.local` désigne une base MongoDB |
| `JWT_SECRET` de test, le même que `vitest.config.ts` | le secret vient de l'environnement (§ 1.2, ENF-SEC-02) |
| en-tête `X-Test-Now: T0` sur toutes les requêtes du navigateur et de la fixture `request` | injection d'horloge (séance 9, diapo 205) ; l'interface n'envoie jamais l'heure |
| navigateur en `fr-FR`, fuseau Africa/Douala | celui d'un utilisateur de Douala |
| trace, capture et vidéo gardées pour chaque échec | diagnostic d'un échec (diapo 284) |
| `BASE_URL=http://…` | viser une application déjà lancée (docker compose, MongoDB) au lieu de démarrer le serveur ; elle doit tourner avec `TEST_MODE=1` |

## 2. Environnement

- **Node 22**, comme le README et la CI. Sous Node 23.2.0, `next build` échoue (« Unexpected end of
  JSON input »), 3 fois sur 3, dont une depuis un état propre. Sous Node 22.6.0, la compilation
  réussit en ≈ 20 s. La configuration avertit si le serveur doit être compilé sous une autre version.
- Un dossier `.next` laissé par l'échec sous Node 23 fait aussi échouer Node 22 (« TypeError:
  a[d] is not a function ») : le supprimer avant de recompiler.
- Rien n'est changé globalement sur la machine : Node 22 est placé en tête du `PATH` le temps de la
  commande (chez moi, `PATH=/usr/local/bin:$PATH npm run test:e2e`).
- **Navigateur** : Playwright 1.63.0 exige Chromium révision 1243 (Chrome for Testing
  153.0.8010.12). Le cache contenait la révision 1255 : `npx playwright install chromium`
  (≈ 250 Mo, hors du dépôt).

## 3. Séparer les anomalies

Un test dont le titre commence par `ANO-` démontre un défaut de G03 et y échoue. Le lot 10 les
lance à part :

| Commande | Contenu | Attendu |
|---|---|---|
| `npm run test:e2e:conforme` (`--grep-invert "ANO-"`) | tests conformes | tout passe (tâche bloquante) |
| `npm run test:e2e:ano` (`--grep "ANO-"`) | anomalies de G03 | elles échouent (tâche séparée) |

## 4. Contrôles

- Premier essai avec l'exemple fourni (`tests/e2e/estimation.spec.ts`) : compilation, démarrage du
  serveur sur 127.0.0.1:3100, 1 test passé, port libéré à la fin.
- Sélection : `--grep "ANO-"` trouve 0 test, `--grep-invert "ANO-"` en trouve 1.
- Sous Node 23, l'avertissement s'affiche.
- Points d'accès vérifiés à la main sous Node 22 : remise à zéro 200 ; P1a 2 888 m, 600 FCFA ;
  P1b 800 FCFA ; P1c 422 « distance hors zone ».
- `next start` signale qu'il ne convient pas à `output: 'standalone'` : avertissement sans effet sur
  les tests, l'application répond normalement.

L'exemple vérifie seulement que le montant est un nombre ; il sera remplacé par le parcours P1
(étape 3).

## 5. Durée

Compilation ≈ 20 s, puis démarrage du serveur ; l'exemple seul ≈ 33 s au total.
