// BE-CODE-01: typescript-eslint with type information; the stack's convention
// checks (checks/run.mjs) cover what lint does not.
import js from '@eslint/js';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  { ignores: ['coverage/', 'node_modules/', 'eslint.config.js'] },
  js.configs.recommended,
  ...tseslint.configs.recommendedTypeChecked,
  {
    languageOptions: {
      parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname },
    },
    rules: {
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/no-floating-promises': 'error',
      '@typescript-eslint/explicit-module-boundary-types': 'error',
      'no-empty': 'error',
      // Fastify plugins and preHandlers are async by contract (a plugin that returns no
      // promise must call done()), so an async function without await is correct here.
      '@typescript-eslint/require-await': 'off',
      // A parameter the signature needs but the body does not use starts with "_".
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_' }],
      // BE-CQ-02, BE-CQ-03: flat, small functions; a switch over an enum names every value.
      '@typescript-eslint/switch-exhaustiveness-check': [
        'error',
        { considerDefaultExhaustiveForUnions: false },
      ],
      'max-depth': ['error', 2],
      'no-nested-ternary': 'error',
      'max-params': ['error', 3],
      complexity: ['error', 10],
      'max-nested-callbacks': ['error', 2],
      // BE-CQ-08: names say what they hold; BE-CQ-09: functions never change their arguments.
      'id-length': [
        'error',
        { min: 2, exceptions: ['_', 'i', 'j', 'x', 'y'], properties: 'never' },
      ],
      // Fastify decorates the request (request.principal): its properties may be set.
      'no-param-reassign': [
        'error',
        { props: true, ignorePropertyModificationsFor: ['request', 'reply'] },
      ],
      '@typescript-eslint/no-shadow': 'error',
      // BE-CQ-12: members are private or protected unless something outside reads them; no \`public\` keyword.
      '@typescript-eslint/explicit-member-accessibility': ['error', { accessibility: 'no-public' }],
      '@typescript-eslint/prefer-readonly': 'error',
      // BE-CQ-11: a number in an expression says nothing; name it (a constant, a config value, an enum).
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
    // BE-MIG-03: a constraint that guards an invariant has an explicit, prefixed name, so error
    // translation can match it (separate schema and data migrations stay with the reviewer).
    files: ['migrations/**/*.ts'],
    rules: {
      'no-restricted-syntax': [
        'error',
        {
          selector: "CallExpression[callee.property.name='unique'][arguments.length=0]",
          message: "Name the constraint: addUniqueConstraint('uq_…', [...]) (BE-MIG-03).",
        },
        {
          selector: "CallExpression[callee.property.name='check']",
          message: "Name the constraint: addCheckConstraint('ck_…', sql`…`) (BE-MIG-03).",
        },
        {
          selector: "CallExpression[callee.property.name='addUniqueConstraint'][arguments.0.value!=/^uq_/]",
          message: 'A unique constraint is named uq_… (BE-MIG-03).',
        },
        {
          selector: "CallExpression[callee.property.name='addCheckConstraint'][arguments.0.value!=/^ck_/]",
          message: 'A check constraint is named ck_… (BE-MIG-03).',
        },
      ],
    },
  },
  {
    files: ['test/**/*.ts'],
    rules: {
      '@typescript-eslint/explicit-module-boundary-types': 'off',
      'max-nested-callbacks': ['error', 3], // BE-CQ-03: describe and it are the frame
      '@typescript-eslint/no-magic-numbers': 'off', // BE-CQ-11: a test states its expectations as numbers
    },
  }
);
