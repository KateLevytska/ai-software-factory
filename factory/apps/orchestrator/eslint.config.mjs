// Lint of the orchestrator with the console's toolchain (one install: apps/console).
import { createRequire } from 'node:module';

const require = createRequire(new URL('../console/package.json', import.meta.url));
const js = require('@eslint/js');
const tseslint = require('typescript-eslint');

export default tseslint.config(
  { ignores: ['node_modules/', '*.db*'] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    rules: {
      '@typescript-eslint/no-shadow': 'error',
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_', ignoreRestSiblings: true },
      ],
      'id-length': [
        'error',
        { min: 2, exceptions: ['_', 'i', 'j', 'x', 'y'], properties: 'never' },
      ],
      'max-depth': ['error', 2],
      'max-nested-callbacks': ['error', 2],
      'no-nested-ternary': 'error',
      'max-params': ['error', 3],
      complexity: ['error', 10],
      'no-param-reassign': ['error', { props: true }],
      // Encapsulation (case 61): members are private or protected unless something outside reads them; no \`public\` keyword.
      '@typescript-eslint/explicit-member-accessibility': ['error', { accessibility: 'no-public' }],
      '@typescript-eslint/prefer-readonly': 'error',
      // A number in an expression says nothing: name it (a constant, a config value).
      'no-magic-numbers': 'off',
      '@typescript-eslint/no-magic-numbers': [
        'error',
        {
          ignore: [-1, 0, 1, 2],
          ignoreEnums: true,
          ignoreNumericLiteralTypes: true,
          ignoreReadonlyClassProperties: true,
          ignoreTypeIndexes: true,
          ignoreDefaultValues: true,
          ignoreArrayIndexes: true,
          ignoreClassFieldInitialValues: true,
        },
      ],
    },
  },
  {
    // Types catch what syntax cannot (run-3 review, case 70): a forgotten await, an async function
    // where a plain callback is expected, `any` spreading through assignments and returns.
    languageOptions: {
      parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname },
    },
    rules: {
      '@typescript-eslint/no-floating-promises': [
        'error',
        // node:test registers a test by calling test(); the runner awaits it.
        {
          allowForKnownSafeCalls: [
            { from: 'package', name: ['test', 'it', 'describe', 'suite'], package: 'node:test' },
          ],
        },
      ],
      '@typescript-eslint/no-misused-promises': 'error',
      '@typescript-eslint/no-unsafe-assignment': 'error',
      '@typescript-eslint/no-unsafe-return': 'error',
    },
  },
  {
    // Tests state their expectations as numbers (3 runs, 80 %): that is what they check.
    files: ['**/*.test.ts'],
    rules: { '@typescript-eslint/no-magic-numbers': 'off', 'max-nested-callbacks': ['error', 3] },
  }
);
