// Per-function distributions (thresholds set to 0 so every function is reported with its value),
// type-safety escapes and duplicate strings. Same config for every product; tests and generated files excluded.
import tseslint from 'typescript-eslint';
import sonarjs from 'eslint-plugin-sonarjs';
const rules = {
  complexity: ['warn', 0],
  'max-lines-per-function': ['warn', { max: 1, skipBlankLines: true, skipComments: true, IIFEs: true }],
  'max-params': ['warn', 0],
  'max-depth': ['warn', 0],
  'sonarjs/cognitive-complexity': ['warn', 0],
  '@typescript-eslint/no-explicit-any': 'warn',
  '@typescript-eslint/no-non-null-assertion': 'warn',
  '@typescript-eslint/consistent-type-assertions': ['warn', { assertionStyle: 'never' }],
  'sonarjs/no-duplicate-string': ['warn', { threshold: 3 }],
  'no-empty': ['warn', { allowEmptyCatch: false }],
};
export default tseslint.config(
  { ignores: ['**/node_modules/**', '**/dist/**', '**/.angular/**', '**/coverage/**', '**/*.spec.ts', '**/*.test.ts', '**/test/**', '**/tests/**', '**/__tests__/**', '**/testing/**', '**/generated/**', '**/product.config.ts', '**/rule-id.ts', '**/environments/**'] },
  { files: ['backend/src/**/*.ts', 'frontend/src/**/*.ts'], languageOptions: { parser: tseslint.parser }, plugins: { '@typescript-eslint': tseslint.plugin, sonarjs }, rules },
);
