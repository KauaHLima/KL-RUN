import nextCoreWebVitals from 'eslint-config-next/core-web-vitals';
import nextTypescript from 'eslint-config-next/typescript';
import prettierConfig from 'eslint-config-prettier';

const eslintConfig = [
  {
    ignores: [
      '.next/**',
      'apps/web/.next/**',
      'apps/mobile/**',
      'node_modules/**',
      'dist/**',
      'coverage/**',
      'supabase/.temp/**',
      'apps/web/public/sw.js',
      'tests/e2e/**',
    ],
  },
  ...nextCoreWebVitals,
  ...nextTypescript,
  {
    rules: {
      '@typescript-eslint/no-explicit-any': 'error',
    },
  },
  {
    files: ['packages/domain/src/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: [
                '@/app',
                '@/app/*',
                '@/modules',
                '@/modules/*',
                '@/integrations',
                '@/integrations/*',
                '@/lib',
                '@/lib/*',
                '@/components',
                '@/components/*',
                '@/messages',
                '@/messages/*',
              ],
              message: 'packages/domain não pode importar do app web.',
            },
            {
              group: ['next', 'next/*', 'react', 'react/*', '@supabase/*'],
              message: 'packages/domain deve permanecer puro (sem Next.js, React ou banco).',
            },
          ],
        },
      ],
    },
  },
  prettierConfig,
];

export default eslintConfig;
