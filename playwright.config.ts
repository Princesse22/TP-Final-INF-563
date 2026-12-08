/**
 * Lot 6 — Configuration Playwright des parcours de bout en bout (séance 12).
 * Auteur : Jovanny (G03). Référence unique : cahier des charges v1.0 (CdC).
 *
 * Choix, et ce qui les justifie :
 * - Chromium seul, un seul worker, aucune relance automatique. Le serveur garde ses données en
 *   mémoire : les tests partagent un état (séance 9, diapo 204). Un test instable se corrige, il
 *   ne se relance pas (séance 12, diapo 284).
 * - Serveur de production démarré par Playwright sur un port dédié (3100), pour ne jamais tester
 *   par erreur un « npm run dev » resté ouvert sur le port 3000. Il n'écoute que sur 127.0.0.1 :
 *   ses points d'accès de test ne sont pas exposés au réseau local. Node 22 exigé, comme la CI :
 *   sous Node 23.2.0, « next build » échoue (« Unexpected end of JSON input »).
 *     TEST_MODE=1        points d'accès de test du CdC § 4.1 (X-Test-Now, POST /api/test/reset…) ;
 *     TZ=UTC             le CdC impose l'heure de Douala « quel que soit le fuseau du serveur »
 *                        (ENF-HOR-01) : un serveur hors de Douala rend ce défaut observable ;
 *     MONGODB_URI vide   dépôt en mémoire, même si un .env.local désigne une base MongoDB ;
 *     JWT_SECRET         secret de test, le même que vitest.config.ts (ENF-SEC-02 : il vient de
 *                        l'environnement).
 * - Horloge fixée (injection d'horloge, séance 9, diapo 205) : l'en-tête X-Test-Now accompagne
 *   toutes les requêtes du navigateur et de la fixture `request`.
 * - Diagnostic : trace, capture et vidéo conservées pour chaque test en échec (diapo 284).
 * - BASE_URL=http://… vise une application déjà lancée (docker compose, MongoDB…) au lieu de
 *   démarrer le serveur ; elle doit alors tourner avec TEST_MODE=1.
 *
 * Anomalies : un test dont le titre commence par « ANO- » démontre un défaut de G03 et y échoue.
 *   npx playwright test --grep-invert "ANO-"   tout doit passer (job bloquant)
 *   npx playwright test --grep "ANO-"          anomalies seulement (job séparé, lot 10)
 */
import { defineConfig, devices } from '@playwright/test';

const PORT = 3100;
const URL_SERVEUR_E2E = `http://127.0.0.1:${PORT}`;

const nodeMajeur = Number(process.versions.node.split('.')[0]);
if (!process.env.BASE_URL && nodeMajeur !== 22 && process.env.TEST_WORKER_INDEX === undefined) {
  console.warn(`[e2e] Node ${process.versions.node} : le serveur de test est compilé par « next build », qui exige Node 22 `
    + '(README, CI). Passez à Node 22, ou visez un serveur déjà lancé avec BASE_URL=http://….');
}

/** Instant de référence : 23/11/2026 à 10 h 00, heure de Douala (UTC+1), tarif de jour ; le même T0 que les tests d'API du lot 4. */
const T0 = '2026-11-23T09:00:00Z';

export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 30_000,
  fullyParallel: false,
  workers: 1,
  retries: 0,
  forbidOnly: !!process.env.CI,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: process.env.BASE_URL ?? URL_SERVEUR_E2E,
    extraHTTPHeaders: { 'x-test-now': T0 },
    locale: 'fr-FR',
    timezoneId: 'Africa/Douala',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: process.env.BASE_URL ? undefined : {
    command: `npm run build && npx next start -H 127.0.0.1 -p ${PORT}`,
    url: URL_SERVEUR_E2E,
    reuseExistingServer: false,
    timeout: 300_000,
    env: {
      TEST_MODE: '1',
      TZ: 'UTC',
      MONGODB_URI: '',
      JWT_SECRET: 'secret-de-test-tres-long-0123456789abcdef',
      JOURNAL_SILENCIEUX: '1',
      NEXT_TELEMETRY_DISABLED: '1',
    },
  },
});
