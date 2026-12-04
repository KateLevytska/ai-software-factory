// Readability metrics, one configuration for every product: every function reported with its size,
// cognitive complexity, nesting and parameters (thresholds 0 so each function's value is recorded).
import tseslint from 'typescript-eslint';
import sonarjs from 'eslint-plugin-sonarjs';
export default tseslint.config(
  { ignores: ['**/node_modules/**', '**/*.spec.ts', '**/*.test.ts', '**/test/**', '**/generated/**', '**/product.config.ts'] },
  { files: ['backend/src/**/*.ts', 'frontend/src/**/*.ts'], languageOptions: { parser: tseslint.parser },
    plugins: { '@typescript-eslint': tseslint.plugin, sonarjs },
    rules: {
      'max-lines-per-function': ['warn', { max: 0, skipBlankLines: true, skipComments: true, IIFEs: true }],
      'sonarjs/cognitive-complexity': ['warn', 0],
      'max-depth': ['warn', 0],
      'max-params': ['warn', 0],
      '@typescript-eslint/no-explicit-any': 'warn',
      '@typescript-eslint/no-non-null-assertion': 'warn',
    } },
);
