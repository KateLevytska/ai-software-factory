import assert from 'node:assert/strict';
import test from 'node:test';
import { isSessionVariable, listSecretHomePaths, pickSessionEnv } from './session-env.ts';

test('S-3: a session sees the variables its tools need and none of the terminal secrets', () => {
  const env = pickSessionEnv({
    PATH: '/usr/bin',
    HOME: '/Users/k',
    API_URL: 'http://127.0.0.1:3000',
    FACTORY_MODEL: 'sonnet',
    CLAUDE_CODE_DISABLE_AUTO_MEMORY: '1',
    ANTHROPIC_API_KEY: 'sk-ant-x',
    LC_ALL: 'uk_UA.UTF-8',
    GH_TOKEN: 'ghp_x',
    GITHUB_TOKEN: 'ghp_y',
    AWS_SECRET_ACCESS_KEY: 'aws',
    OPENAI_API_KEY: 'sk-x',
    FACTORY_GITHUB_TOKEN: 'ghp_z',
    npm_config__authToken: 'npm',
  });
  assert.deepEqual(Object.keys(env).sort(), [
    'ANTHROPIC_API_KEY',
    'API_URL',
    'CLAUDE_CODE_DISABLE_AUTO_MEMORY',
    'FACTORY_MODEL',
    'HOME',
    'LC_ALL',
    'PATH',
    'npm_config_yes',
  ]);
  assert.equal(env['npm_config_yes'], 'false', 'npx never downloads a package (S-1)');
  assert.ok(isSessionVariable('CLAUDE_CODE_OAUTH_TOKEN'), 'Claude Code signs in with it');
  assert.ok(
    isSessionVariable('ADMIN_EMAIL') && isSessionVariable('ADMIN_PASSWORD'),
    'QA signs in as the first admin the Factory installed (run-12, B-07)'
  );
  assert.ok(
    !isSessionVariable('FACTORY_GITHUB_TOKEN'),
    'a secret by its name, whatever the prefix'
  );
});

test('S-3: the secret folders of the home folder are absolute paths for the sandbox', () => {
  const paths = listSecretHomePaths('/Users/k');
  assert.ok(paths.includes('/Users/k/.ssh'));
  assert.ok(paths.includes('/Users/k/.config/gh'));
  assert.ok(paths.includes('/Users/k/Library/Keychains'));
});
