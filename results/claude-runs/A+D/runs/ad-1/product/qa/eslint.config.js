import js from '@eslint/js';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  {
    ignores: [
      'node_modules/',
      'reports/',
      'test-results/',
      'playwright-report/',
      'eslint.config.js',
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.recommendedTypeChecked,
  {
    languageOptions: {
      parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname },
    },
    rules: {
      '@typescript-eslint/no-floating-promises': 'error',
      // QA-CQ-01: flat, small test code
      'max-depth': ['error', 2],
      'no-nested-ternary': 'error',
      'max-params': ['error', 3],
      complexity: ['error', 10],
      'max-nested-callbacks': ['error', 3], // test.describe and test are the frame
      // QA-CQ-05: names say what they hold.
      '@typescript-eslint/no-shadow': 'error',
      // QA-CQ-08: members are private or protected unless something outside reads them; no \`public\` keyword.
      '@typescript-eslint/explicit-member-accessibility': ['error', { accessibility: 'no-public' }],
      '@typescript-eslint/prefer-readonly': 'error',
      'id-length': [
        'error',
        { min: 2, exceptions: ['_', 'i', 'j', 'x', 'y'], properties: 'never' },
      ],
      // QA-CQ-04: a skipped test verifies nothing; an AC that cannot be checked yet is reported deferred.
      'no-restricted-syntax': [
        'error',
        {
          selector:
            "CallExpression[callee.object.name='test'][callee.property.name=/^(skip|fixme)$/]",
          message: 'Report the AC as deferred instead of skipping the test (QA-CQ-04).',
        },
        {
          selector:
            "CallExpression[callee.object.object.name='test'][callee.object.property.name='describe'][callee.property.name=/^(skip|fixme)$/]",
          message: 'Report the AC as deferred instead of skipping the tests (QA-CQ-04).',
        },
      ],
    },
  },
  {
    // QA-CQ-07: helpers and page objects name their numbers; a spec states the expected ones (201, '360.00').
    files: ['support/**/*.ts', 'e2e/**/*.page.ts'],
    rules: {
      // QA-CQ-07: a number in an expression says nothing; name it (a constant, a config value, an enum).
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
  }
);
