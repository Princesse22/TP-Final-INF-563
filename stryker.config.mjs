// Test de mutation (séance 5) : npm run test:mutation
/** @type {import('@stryker-mutator/api/core').PartialStrykerOptions} */
export default {
  testRunner: 'vitest',
  mutate: ['src/domain/**/*.ts'],
  reporters: ['clear-text', 'html', 'progress'],
  thresholds: { high: 85, low: 70, break: null },
  // Tests unitaires sans les ANO- (voir vitest.stryker.config.ts) ; objectif du lot 3 : score ≥ 80 %
  vitest: { configFile: 'vitest.stryker.config.ts' },
};
