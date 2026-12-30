import { defineConfig } from 'vitest/config';

// Runs against a real Postgres test database; see test/app.db-spec.ts.
export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    globals: true,
    root: './',
    include: ['test/**/*.db-spec.ts'],
    testTimeout: 30_000,
    hookTimeout: 120_000,
  },
});
