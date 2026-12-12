/** @type {import('@stryker-mutator/core').PartialStrykerOptions} */
export default {
  packageManager: 'npm',
  testRunner: 'vitest',
  vitest: {
    configFile: 'vitest.unit.config.ts',
  },
  mutate: [
    'src/shared/money.ts',
    'src/modules/bookings/bookings.schema.ts',
    'src/modules/events/events.schema.ts',
    'src/modules/auth/auth.schema.ts',
  ],
  concurrency: 4,
  timeoutMS: 30000,
  reporters: ['clear-text', 'json', 'html'],
  jsonReporter: {
    fileName: '../reports/mutation/mutation.json',
  },
  htmlReporter: {
    fileName: '../reports/mutation/index.html',
  },
  disableTypeChecks: '{src,tests}/**/*.ts',
};
