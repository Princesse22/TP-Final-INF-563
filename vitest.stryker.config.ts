// Configuration Vitest dédiée au test de mutation (Stryker, lot 3).
// Différences avec vitest.config.ts :
//  1. tests unitaires seulement (le lot 3 porte sur src/domain ; les tests d'API, lents,
//     seraient relancés pour chaque mutant) ;
//  2. tests ANO- exclus : ils échouent sur G03 par construction, or la passe initiale de
//     Stryker exige que tous les tests passent.
import { defineConfig } from 'vitest/config';
import path from 'node:path';

export default defineConfig({
  resolve: { alias: { '@': path.resolve(__dirname, 'src') } },
  esbuild: { jsx: 'automatic' },
  test: {
    include: ['tests/unit/**/*.test.ts', 'tests/unit/**/*.test.tsx'],
    testNamePattern: /^(?!.*ANO-)/,
    environment: 'node',
    env: { TEST_MODE: '1', TZ: 'UTC', PASSERELLE_TIMEOUT_MS: '200', JWT_SECRET: 'secret-de-test-tres-long-0123456789abcdef' },
  },
});
