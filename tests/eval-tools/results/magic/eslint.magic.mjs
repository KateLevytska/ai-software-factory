// Neutral magic-number check, the same for every product (code without tests and without generated config).
import tseslint from 'typescript-eslint';
const rule = { '@typescript-eslint/no-magic-numbers': ['warn', { ignore: [-1, 0, 1, 2, 100, 1000], ignoreEnums: true, ignoreNumericLiteralTypes: true, ignoreReadonlyClassProperties: true, ignoreTypeIndexes: true, ignoreArrayIndexes: true, ignoreDefaultValues: true, ignoreClassFieldInitialValues: true, enforceConst: false, detectObjects: false }] };
export default tseslint.config(
  { ignores: ['**/node_modules/**', '**/*.spec.ts', '**/*.test.ts', '**/test/**', '**/generated/**', '**/product.config.ts', '**/environments/**'] },
  { files: ['backend/src/**/*.ts', 'frontend/src/**/*.ts'], languageOptions: { parser: tseslint.parser }, plugins: { '@typescript-eslint': tseslint.plugin }, rules: rule },
);
