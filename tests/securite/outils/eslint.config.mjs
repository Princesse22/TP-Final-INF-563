// Lot 8 — configuration ESLint de l'analyse statique (docs/lot8/etape0-conception.md, § 6).
// ESLint et typescript-eslint tournent dans un conteneur (tests/securite/docker-compose.yml) et sont
// installés dans un volume Docker : le package.json du dépôt ne change pas (choix A2).
import js from '@eslint/js';
import { defineConfig } from 'eslint/config';
import tseslint from 'typescript-eslint';

export default defineConfig(
  { ignores: ['**/node_modules/**', '**/.next/**', '**/coverage/**', '**/reports/**'] },
  {
    files: ['**/*.{ts,tsx}'],
    extends: [js.configs.recommended, tseslint.configs.recommended],
    rules: {
      // Code construit à partir d'une chaîne, puis exécuté : porte ouverte à l'injection (séance 13).
      'no-eval': 'error',
      'no-implied-eval': 'error',
      'no-new-func': 'error',
    },
  },
);
