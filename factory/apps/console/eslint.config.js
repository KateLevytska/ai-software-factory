// @ts-check
// Lint layer of the angular22-primeng-tailwind conventions. Rule ids in
// comments refer to factory/stacks/angular22-primeng-tailwind/conventions/.
const eslint = require('@eslint/js');
const { defineConfig } = require('eslint/config');
const tseslint = require('typescript-eslint');
const angular = require('angular-eslint');
const semanticHtml = require('./eslint-rules.cjs');

const PREFIX = 'fc'; // project.yaml -> frontend.prefix

module.exports = defineConfig([
  { ignores: ['src/app/shared/api/generated/**'] }, // FE-STRUCT-07: generated, never edited
  {
    files: ['**/*.ts'],
    extends: [
      eslint.configs.recommended,
      tseslint.configs.recommended,
      tseslint.configs.stylistic,
      angular.configs.tsRecommended,
    ],
    processor: angular.processInlineTemplates,
    languageOptions: {
      parserOptions: { projectService: true, tsconfigRootDir: __dirname }, // typed rules
    },
    rules: {
      '@angular-eslint/component-selector': [
        'error',
        { type: 'element', prefix: PREFIX, style: 'kebab-case' },
      ], // FE-NAME-03
      '@angular-eslint/directive-selector': [
        'error',
        { type: 'attribute', prefix: PREFIX, style: 'camelCase' },
      ], // FE-NAME-03
      '@angular-eslint/component-class-suffix': 'off', // FE-NAME-02: no Component suffix
      '@angular-eslint/prefer-on-push-component-change-detection': 'off', // FE-COMP-02: OnPush is the v22 default
      '@angular-eslint/prefer-standalone': 'error', // FE-COMP-01
      '@angular-eslint/prefer-signals': 'error', // FE-COMP-03
      '@angular-eslint/prefer-output-emitter-ref': 'error', // FE-COMP-03
      '@angular-eslint/prefer-signal-model': 'error', // FE-COMP-03
      '@angular-eslint/prefer-inject': 'error', // FE-COMP-05
      '@angular-eslint/prefer-service-decorator': 'error', // FE-STATE-01
      '@angular-eslint/no-implicit-take-until-destroyed': 'error', // FE-STATE-03
      '@angular-eslint/no-uncalled-signals': 'error',
      '@angular-eslint/computed-must-return': 'error',
      '@angular-eslint/reactive-context-must-read-signal': 'error',
      '@angular-eslint/relative-url-prefix': 'error',
      '@typescript-eslint/no-explicit-any': 'error', // FE-CODE-02
      '@typescript-eslint/no-floating-promises': 'error', // FE-CODE-06: no forgotten await
      '@typescript-eslint/no-misused-promises': 'error', // FE-CODE-06: no async function where a plain callback is expected
      '@typescript-eslint/no-unsafe-assignment': 'error', // FE-CODE-06: no any spreading through assignments
      '@typescript-eslint/no-unsafe-return': 'error', // FE-CODE-06: … or returns
      'max-depth': ['error', 2], // FE-CQ-04
      'no-nested-ternary': 'error', // FE-CQ-04
      'max-params': ['error', 3], // FE-CQ-04
      complexity: ['error', 10], // FE-CQ-04
      'max-nested-callbacks': ['error', 2], // FE-CQ-04
      'id-length': [
        'error',
        { min: 2, exceptions: ['_', 'i', 'j', 'x', 'y'], properties: 'never' },
      ], // FE-CQ-09
      '@typescript-eslint/no-shadow': 'error', // FE-CQ-09: one name, one thing in a scope
      'no-param-reassign': ['error', { props: true }], // FE-CQ-10
      // FE-CQ-13: members are private or protected unless something outside reads them; no \`public\` keyword.
      '@typescript-eslint/explicit-member-accessibility': ['error', { accessibility: 'no-public' }],
      '@typescript-eslint/prefer-readonly': 'error',
      // FE-CQ-12: a number in an expression says nothing; name it (a constant, a config value, an enum).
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
      '@typescript-eslint/no-non-null-assertion': 'error', // FE-CODE-02
      'no-console': 'error', // FE-HTTP-05
      'no-restricted-syntax': [
        'error',
        { selector: 'ExportDefaultDeclaration', message: 'Use named exports (FE-NAME-09).' },
        {
          selector:
            "MemberExpression[object.name='ChangeDetectionStrategy'][property.name='Eager']",
          message: 'Rely on the default OnPush change detection (FE-COMP-02).',
        },
        {
          selector: "Property[key.name='standalone'][value.value=true]",
          message: 'standalone is the default; remove it (FE-COMP-01).',
        },
        {
          selector: "CallExpression[callee.name='withFetch']",
          message: 'fetch is the default (FE-HTTP-01).',
        },
      ],
      'no-restricted-imports': [
        'error',
        {
          paths: [
            {
              name: '@angular/forms',
              importNames: [
                'ReactiveFormsModule',
                'FormsModule',
                'FormBuilder',
                'NonNullableFormBuilder',
              ],
              message: 'Use Signal Forms from @angular/forms/signals (FE-FORM-01, FE-FORM-04).',
            },
          ],
        },
      ],
    },
  },
  {
    files: ['src/main.ts'],
    rules: {
      'no-console': 'off', // bootstrap failure happens before the ErrorHandler exists
    },
  },
  {
    files: ['**/*.spec.ts'],
    rules: {
      'max-nested-callbacks': ['error', 3], // FE-CQ-04: describe and it are the frame
      '@typescript-eslint/no-magic-numbers': 'off', // FE-CQ-12: a test states its expectations as numbers
      '@typescript-eslint/no-non-null-assertion': 'off', // allowed in tests (FE-CODE-02)
      // FE-CODE-06: Angular types fixture.nativeElement as any; promises still checked in tests
      '@typescript-eslint/no-unsafe-assignment': 'off',
      '@typescript-eslint/no-unsafe-return': 'off',
    },
  },
  {
    files: ['**/*.html'],
    plugins: { 'factory-html': semanticHtml },
    extends: [angular.configs.templateRecommended, angular.configs.templateAccessibility],
    rules: {
      '@angular-eslint/template/prefer-control-flow': 'error', // FE-COMP-06
      '@angular-eslint/template/prefer-class-binding': 'error', // FE-COMP-06
      '@angular-eslint/template/prefer-self-closing-tags': 'error',
      '@angular-eslint/template/no-any': 'error', // FE-CODE-02
      '@angular-eslint/template/no-non-null-assertion': 'error', // FE-CODE-02
      'factory-html/image-alt': 'error', // FE-TEXT-04: alt itself is required on images
      'factory-html/anchor-target': 'error', // FE-TEXT-04
      'factory-html/native-heading': 'error', // FE-TEXT-04
      'factory-html/heading-content': 'error', // FE-TEXT-04
      '@angular-eslint/template/button-has-type': 'error', // FE-TEXT-02
      '@angular-eslint/template/prefer-ngsrc': 'error', // FE-PERF-03
      '@angular-eslint/template/no-inline-styles': 'error', // FE-TW-01
      '@angular-eslint/template/eqeqeq': 'error',
    },
  },
]);
