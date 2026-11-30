// https://docs.expo.dev/guides/using-eslint/
// Flat config: Expo's rules + eslint-config-prettier (disables rules that would
// fight Prettier — formatting is owned by Prettier, correctness by ESLint).
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');
const eslintPluginPrettierRecommended = require('eslint-plugin-prettier/recommended');

module.exports = defineConfig([
  expoConfig,
  eslintPluginPrettierRecommended,
  {
    // The Windows checkout uses CRLF; force the plugin to match the files.
    rules: {
      'prettier/prettier': ['error', { endOfLine: 'auto' }],
    },
  },
  {
    ignores: ['dist/*', 'expo-env.d.ts', 'nativewind-env.d.ts'],
  },
  {
    // Layer guard (plan §4.3 / phase 1.5.6). Routes and feature components are
    // UI: they read through feature hooks, never through the database, services
    // or React Query directly.
    files: ['src/app/**/*.{ts,tsx}', 'src/features/**/*.tsx'],
    // The root layout is the composition root: it opens SQLite, installs the
    // query provider and hydrates the stores before the first screen renders.
    ignores: ['src/app/_layout.tsx'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['@/db', '@/db/*', '@/db/**'],
              message:
                'UI must not import the database layer. Call a feature hook instead (plan §4.3).',
            },
            {
              group: ['@/services', '@/services/*', '@/services/**'],
              message:
                'UI must not call services directly. Call a feature hook instead (plan §4.3).',
            },
            {
              group: ['@tanstack/react-query', '@tanstack/react-query/*'],
              message:
                'UI must not use React Query directly. Call a feature hook instead (plan §4.3).',
            },
            {
              group: ['expo-sqlite', 'expo-sqlite/*'],
              message:
                'Only feature hooks may open SQLite. Move the query behind a hook (plan §4.3).',
            },
          ],
        },
      ],
    },
  },
]);
