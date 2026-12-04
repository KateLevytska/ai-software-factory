// One ESLint configuration for every product of the experiment (code without tests).
import js from '@eslint/js';
import tseslint from 'typescript-eslint';
import angular from 'angular-eslint';
const complexity = {
  complexity: ['warn', 15],
  'max-depth': ['warn', 4],
  'max-lines-per-function': ['warn', { max: 60, skipBlankLines: true, skipComments: true }],
  'max-params': ['warn', 5],
  'max-nested-callbacks': ['warn', 4],
};
export default tseslint.config(
  { ignores: ['**/node_modules/**', '**/dist/**', '**/.angular/**', '**/coverage/**', '**/*.spec.ts', '**/*.test.ts', '**/test/**', '**/tests/**', '**/__tests__/**', '**/testing/**'] },
  { files: ['backend/src/**/*.ts'], extends: [js.configs.recommended, ...tseslint.configs.recommended], rules: complexity },
  { files: ['frontend/src/**/*.ts'], extends: [js.configs.recommended, ...tseslint.configs.recommended, ...angular.configs.tsRecommended], processor: angular.processInlineTemplates, rules: complexity },
  { files: ['frontend/src/**/*.html'], extends: [...angular.configs.templateRecommended] },
);
