import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    globalSetup: ['./tests/helpers/pg-global-setup.ts'],
    include: ['tests/**/*.test.ts'],
    coverage: {
      provider: 'v8',
      include: ['src/**/*.ts'],
      exclude: ['src/server.ts', 'src/scripts/**'],
      reporter: ['text', 'json-summary', 'html'],
      thresholds: {
        statements: 85,
        branches: 85,
        functions: 80,
        lines: 88,
        'src/modules/**/*.service.ts': {
          statements: 90,
          branches: 90,
          functions: 95,
          lines: 95,
        },
        'src/modules/**/*.schema.ts': {
          statements: 95,
          branches: 90,
          functions: 95,
          lines: 95,
        },
        'src/modules/**/*.repository.ts': {
          statements: 85,
          branches: 75,
          functions: 70,
          lines: 85,
        },
      },
    },
  },
});
