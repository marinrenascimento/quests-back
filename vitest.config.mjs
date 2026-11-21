import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    globals: true,
    environment: 'node',
    include: ['tests/**/*.test.js'],
    setupFiles: ['tests/helpers/env.js'],
    testTimeout: 20000,
    hookTimeout: 20000,
  },
});
