// Test de mutation (séance 5) : npm run test:mutation
/** @type {import('@stryker-mutator/api/core').PartialStrykerOptions} */
export default {
  testRunner: 'vitest',
  mutate: ['src/domain/**/*.ts'],
  reporters: ['clear-text', 'html', 'progress'],
  // break : sous 80 %, stryker run échoue et bloque le job mutation du pipeline (lot 10)
  thresholds: { high: 85, low: 70, break: 80 },
  // Tests unitaires sans les ANO- (voir vitest.stryker.config.ts) ; objectif du lot 3 : score ≥ 80 %
  vitest: { configFile: 'vitest.stryker.config.ts' },
};
