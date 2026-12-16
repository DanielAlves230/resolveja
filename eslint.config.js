import { defineConfig } from 'eslint/config';
import expoConfig from 'eslint-config-expo/flat.js';

export default defineConfig([
  { ignores: ['**/dist/**', '**/node_modules/**', '**/.expo/**', 'supabase/functions/**', 'playwright-report/**', 'test-results/**'] },
  expoConfig,
  {
    // O backend, os testes e os evals rodam direto no Node, com a extensão .ts nos imports.
    files: ['backend/**/*.ts', 'tests/**/*.ts', 'evals/**/*.ts', 'e2e/**/*.ts'],
    rules: { 'no-console': 'off' },
  },
]);
