// Neutral third-party rule set (SonarJS recommended), the same for every product; tests and generated files excluded.
import tseslint from 'typescript-eslint';
import sonarjs from 'eslint-plugin-sonarjs';
export default tseslint.config(
  { ignores: ['**/node_modules/**', '**/dist/**', '**/.angular/**', '**/coverage/**', '**/*.spec.ts', '**/*.test.ts', '**/test/**', '**/tests/**', '**/__tests__/**', '**/testing/**', '**/test-support/**', '**/generated/**', '**/product.config.ts', '**/rule-id.ts', '**/environments/**'] },
  { files: ['backend/src/**/*.ts', 'frontend/src/**/*.ts'], languageOptions: { parser: tseslint.parser }, extends: [sonarjs.configs.recommended] },
);
