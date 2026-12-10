import { defineConfig } from 'vitest/config';
import path from 'node:path';

export default defineConfig({
  resolve: { alias: { '@': path.resolve(__dirname, 'src') } },
  esbuild: { jsx: 'automatic' },
  test: {
    include: [
      'tests/unit/**/*.test.ts', 'tests/unit/**/*.test.tsx',
      'tests/api/**/*.test.ts',
      'tests/integration/**/*.test.ts', // ignorés sans BENDSKIN_URL (serveur lancé avec MongoDB)
      'tests/contrat/**/*.test.ts',     // Pact (lot 4)
      'tests/securite/**/*.test.ts',    // contrôle d'accès, XSS, jetons, fuzzing (lot 8)
    ],
    environment: 'node',
    env: { TEST_MODE: '1', TZ: 'UTC', PASSERELLE_TIMEOUT_MS: '200', JWT_SECRET: 'secret-de-test-tres-long-0123456789abcdef' },
    coverage: {
      provider: 'v8',
      include: ['src/domain/**', 'src/services/**'],
      reporter: ['text', 'html'],
      thresholds: { statements: 75, branches: 68, functions: 85, lines: 75 },
    },
  },
});
