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
    ignores: ['dist/*', 'expo-env.d.ts', 'nativewind-env.d.ts'],
  },
]);
