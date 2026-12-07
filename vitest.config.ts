import path from 'node:path';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: {
    alias: [
      {
        find: /^@\/domain\/(.*)$/,
        replacement: path.resolve(__dirname, './packages/domain/src/$1'),
      },
      {
        find: /^@cadencia\/domain\/(.*)$/,
        replacement: path.resolve(__dirname, './packages/domain/src/$1'),
      },
      {
        find: '@cadencia/contracts',
        replacement: path.resolve(__dirname, './packages/contracts/src/index.ts'),
      },
      {
        find: /^@\/(.*)$/,
        replacement: path.resolve(__dirname, './apps/web/src/$1'),
      },
    ],
  },
  test: {
    environment: 'node',
    include: [
      'packages/domain/src/**/*.test.ts',
      'packages/contracts/src/**/*.test.ts',
      'apps/web/src/**/*.test.ts',
      'apps/web/src/**/*.test.tsx',
    ],
    exclude: ['node_modules', '.next', 'apps/web/.next', 'apps/mobile', 'dist', 'tests/e2e'],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'lcov'],
      include: ['packages/domain/src/**/*.ts'],
      exclude: ['packages/domain/src/**/*.test.ts', 'packages/domain/src/**/index.ts'],
      thresholds: {
        lines: 80,
        functions: 80,
        branches: 80,
        statements: 80,
      },
    },
  },
});
