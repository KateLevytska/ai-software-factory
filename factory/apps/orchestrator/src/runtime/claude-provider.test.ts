// The real Agent Runtime without a model: a scripted SDK session checks how
// requests become prompts and permissions, and SDK messages become events.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createFactory, FACTORY_ROOT } from '../factory.ts';
import { ContextBuilder } from '../context/context-builder.ts';
import { HOTEL_TASKS } from '../seed/hotel-booking.ts';
import {
  ClaudeAgentProvider,
  splitShellWords,
  createToolPolicy,
  type QueryFn,
  type SdkMessage,
  type SdkOptions,
  prependFactoryNode,
  normalizeResult,
} from './claude-provider.ts';
import { AbortedError } from './fake-provider.ts';
import { AgentPrompt } from './claude/agent-prompt.ts';
import { ContextLayer } from '../context/context-source.ts';
import { RoleDefinitions } from './claude/role-definitions.ts';
import type { AgentProgress, AgentRunRequest } from './provider.ts';
import { ProgressType, AgentStatus } from './agent-values.ts';

const T02 = HOTEL_TASKS.find(task => task.id === 'F-02')!;
const stacks = {
  'frontend-agent': 'angular22-primeng-tailwind',
  'backend-agent': 'fastify-postgres',
  'qa-agent': 'qa-playwright',
} as const;

function workspace(): string {
  const root = mkdtempSync(join(tmpdir(), 'factory-ws-'));
  for (const dir of ['frontend', 'backend', 'qa', 'docs/product'])
    mkdirSync(join(root, dir), { recursive: true });
  writeFileSync(join(root, 'README.md'), '# product\n');
  const git = (...args: string[]) =>
    execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', ...args], {
      cwd: root,
      stdio: 'ignore',
    });
  git('init', '-q', '-b', 'main');
  git('add', '.');
  git('commit', '-q', '-m', 'skeleton');
  return root;
}

function provider(
  root: string,
  query: QueryFn,
  setup: { readonly env?: Record<string, string>; readonly sandbox?: boolean } = {}
) {
  const { env = { ANTHROPIC_API_KEY: 'test' }, ...extra } = setup;
  return new ClaudeAgentProvider({
    ...extra,
    kind: ProviderKind.Api,
    factoryRoot: FACTORY_ROOT,
    domain: 'booking',
    workspaceRoot: root,
    writeRoots: {
      [AgentRole.FrontendAgent]: ['frontend'],
      [AgentRole.ProductAnalyst]: ['docs/product'],
      [AgentRole.ReviewAgent]: [],
    },
    layerRoots: { [AgentRole.FrontendAgent]: 'frontend' },
    maxRunCostUsd: 2,
    env,
    query,
  });
}

function request(overrides: Partial<AgentRunRequest> = {}): AgentRunRequest {
  const context = new ContextBuilder({
    factoryRoot: FACTORY_ROOT,
    stacks,
    domain: 'booking',
    project: 'hotel-booking',
  }).build(T02, [], {
    artifacts: [
      {
        id: 'api-contract@1',
        type: ArtifactType.ApiContract,
        path: 'contracts/openapi.yaml',
        version: 1,
        taskId: 'A-01',
        runId: 'R-A-01-2',
        createdAt: '',
      },
    ],
  });
  return {
    runId: 'R-F-02-2',
    task: T02,
    role: AgentRole.FrontendAgent,
    attempt: 2,
    context,
    feedback: 'tests: AC-1 failed',
    related: [],
    ...overrides,
  };
}

const assistant = (
  id: string,
  blocks: Record<string, unknown>[],
  usage: Record<string, number> = { input_tokens: 100, output_tokens: 20 }
): SdkMessage => ({
  type: 'assistant',
  message: { id, content: blocks, usage },
});

test('one SDK session becomes the same events and result as a fake run', async () => {
  const root = workspace();
  try {
    let seen: { prompt: string; options: SdkOptions } | null = null;
    const query: QueryFn = async function* (params) {
      seen = params;
      yield { type: 'system' };
      yield assistant('m1', [
        {
          type: 'tool_use',
          id: 't1',
          name: 'Read',
          input: { file_path: 'contracts/openapi.yaml' },
        },
      ]);
      yield {
        type: 'user',
        message: {
          content: [
            {
              type: 'tool_result',
              tool_use_id: 't1',
              is_error: true,
              content: 'File does not exist.',
            },
          ],
        },
      };
      yield assistant('m2', [
        {
          type: 'tool_use',
          id: 't2',
          name: 'Write',
          input: { file_path: join(root, 'frontend/src/app/x.ts') },
        },
      ]);
      mkdirSync(join(root, 'frontend/src/app'), { recursive: true });
      writeFileSync(join(root, 'frontend/src/app/x.ts'), 'export const x = 1;\n');
      yield {
        type: 'user',
        message: {
          content: [
            {
              type: 'tool_result',
              tool_use_id: 't2',
              content: [{ type: 'text', text: 'File created' }],
            },
          ],
        },
      };
      // The same API response streamed again with the final figures: only the difference counts.
      yield assistant(
        'm2',
        [
          {
            type: 'tool_use',
            id: 't3',
            name: 'Bash',
            input: { command: 'npx ng test --watch=false' },
          },
        ],
        { input_tokens: 100, output_tokens: 60 }
      );
      writeFileSync(join(root, 'frontend/src/app/y.ts'), 'export const y = 2;\n');
      yield {
        type: 'user',
        message: {
          content: [{ type: 'tool_result', tool_use_id: 't3', content: 'Tests 3 passed' }],
        },
      };
      yield {
        type: 'result',
        subtype: 'success',
        total_cost_usd: 0.4321,
        num_turns: 2,
        modelUsage: {
          'claude-sonnet': {
            inputTokens: 300,
            outputTokens: 900,
            cacheReadInputTokens: 5000,
            cacheCreationInputTokens: 700,
          },
        },
        result:
          'Done.\n```json\n{"taskId":"wrong","runId":"wrong","status":"completed","changedFiles":[{"path":"frontend/src/app/x.ts","change":"added"}],"acTrace":[],"selfCheck":[]}\n```',
      };
    };
    const events: AgentProgress[] = [];
    const result = await provider(root, query).run(
      request(),
      progress => events.push(progress),
      new AbortController().signal
    );

    assert.deepEqual(
      [result.taskId, result.runId, result.status],
      ['F-02', 'R-F-02-2', 'completed'],
      'ids come from the run, not the model'
    );
    assert.deepEqual(
      events
        .filter(event => event.type === ProgressType.ToolCall)
        .map(event => (event.type === ProgressType.ToolCall ? `${event.tool} ${event.input}` : '')),
      [
        'Read contracts/openapi.yaml',
        `Write ${join(root, 'frontend/src/app/x.ts')}`,
        'Bash npx ng test --watch=false',
      ]
    );
    assert.deepEqual(
      events
        .filter(event => event.type === ProgressType.ToolResult)
        .map(event =>
          event.type === ProgressType.ToolResult
            ? `${event.tool} ${event.outcome} ${event.detail}`
            : ''
        ),
      ['Read error File does not exist.', 'Write ok File created', 'Bash ok Tests 3 passed']
    );
    assert.deepEqual(
      events.filter(event => event.type === ProgressType.FileChanged),
      [
        { type: 'file_changed', path: 'frontend/src/app/x.ts', change: 'added' },
        { type: 'file_changed', path: 'frontend/src/app/y.ts', change: 'added' },
      ],
      'files written through the shell are reported too'
    );
    const usage = events
      .filter(event => event.type === ProgressType.Usage)
      .map(event => (event.type === ProgressType.Usage ? event.delta.output : 0));
    assert.deepEqual(usage, [20, 20, 40], 'a repeated response adds only its difference');
    assert.deepEqual(
      events.find(event => event.type === ProgressType.UsageTotal),
      {
        type: 'usage_total',
        usage: { input: 300, output: 900, cacheRead: 5000, cacheWrite: 700 },
        sessionUsage: { input: 300, output: 900, cacheRead: 5000, cacheWrite: 700 },
        turns: 2,
      }
    );
    assert.deepEqual(events.at(-1), { type: 'cost', usd: 0.4321, sessionUsd: 0.4321 });
    assert.ok(
      events.some(
        event => event.type === ProgressType.SkillLoaded && event.skill === 'fe-skill-index'
      )
    );

    const options = seen!.options;
    assert.equal(options.cwd, realpathSync(join(root, 'frontend')));
    assert.equal(options.model, 'claude-sonnet-5-5', 'agent.md → model');
    assert.equal(
      options.env?.['CLAUDE_CODE_DISABLE_AUTO_MEMORY'],
      '1',
      'no auto memory: every run starts from the same state'
    );
    assert.deepEqual(options.settingSources, [], 'no settings of this machine leak into the run');
    assert.equal(options.env?.['npm_config_yes'], 'false', 'npx never downloads a package (S-1)');
    assert.ok(
      options.disallowedTools.includes('WebFetch') &&
        options.disallowedTools.includes('Bash(git push:*)')
    );
    assert.deepEqual(
      options.tools,
      ['Read', 'Write', 'Edit', 'Glob', 'Grep', 'Bash'],
      'only the tools of the role'
    );
    assert.equal(options.hooks.PreToolUse.length, 1, 'every tool call passes the policy hook');
    const system = options.systemPrompt.append;
    const { prompt } = seen!;
    assert.match(system, /# Role: Frontend Agent/);
    assert.match(
      system,
      /## result-format \(core\)/,
      "the role's own skills are its system prompt"
    );
    assert.match(system, /"acTrace"/, 'the output contract is part of the prompt');
    // The role's part is the same text for every task, so the provider reads it from its cache
    // (run-12: a prompt that differed anywhere was written whole); the task's part leads the message.
    assert.doesNotMatch(
      system,
      /## fe-skill-index \(stack\)|BKG-INV-003 — Valid period/,
      'nothing selected for the task in it'
    );
    assert.equal(options.systemPrompt.excludeDynamicSections, true);
    assert.match(prompt, /^# Knowledge selected for this task/);
    assert.match(prompt, /## fe-skill-index \(stack\)/, 'selected skills are inlined');
    assert.match(
      prompt,
      /BKG-INV-003 — Valid period/,
      'the task touches domain rules: their text is in context'
    );
    assert.ok(prompt.indexOf('# Knowledge selected') < prompt.indexOf('# Task F-02'));
    assert.match(seen!.prompt, /- AC-1: Guests choose check-in/);
    assert.match(seen!.prompt, /\/contracts\/openapi\.yaml \(version 1\)/);
    assert.match(seen!.prompt, /## Feedback from the previous attempt[\s\S]*tests: AC-1 failed/);
    assert.match(seen!.prompt, /You may change files only under: `frontend\/`/);
    assert.match(seen!.prompt, /You may read the whole product repository/);
    assert.equal(options.sandbox?.enabled, true, 'the OS sandbox is on by default');
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('FACTORY_SANDBOX=off runs agents without the OS sandbox; the tool policy still guards every call', async () => {
  const root = workspace();
  try {
    let seen: { prompt: string; options: SdkOptions } | null = null;
    const query: QueryFn = async function* (params) {
      seen = params;
      yield { type: 'system' };
    };
    await provider(root, query, { sandbox: false }).run(
      request(),
      () => undefined,
      new AbortController().signal
    );
    assert.equal(seen!.options.sandbox, undefined);
    assert.equal(seen!.options.hooks.PreToolUse.length, 1);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('permissions: the role tools only, writes only under the role roots, nothing outside the repository', async () => {
  const root = workspace();
  try {
    let can: SdkOptions['canUseTool'] | null = null;
    const query: QueryFn = async function* (params) {
      can = params.options.canUseTool;
      yield {
        type: 'result',
        subtype: 'success',
        result:
          '```json\n{"status":"completed","changedFiles":[],"acTrace":[],"selfCheck":[]}\n```',
      };
    };
    await provider(root, query).run(request(), () => undefined, new AbortController().signal);
    const verdict = async (tool: string, input: Record<string, unknown>) =>
      (await can!(tool, input)).behavior;
    assert.equal(await verdict('Write', { file_path: 'frontend/src/app/a.ts' }), 'allow');
    assert.equal(
      await verdict('Write', { file_path: 'backend/src/app.ts' }),
      'deny',
      'another layer'
    );
    assert.equal(
      await verdict('Read', { file_path: 'backend/src/app.ts' }),
      'allow',
      'the whole product is readable (run-4, 18:45)'
    );
    assert.equal(
      await verdict('Read', { file_path: '/etc/passwd' }),
      'deny',
      'outside the repository'
    );
    assert.equal(
      await verdict('Edit', { file_path: '../factory/core/agents/frontend-agent/agent.md' }),
      'deny'
    );
    assert.equal(
      await verdict('WebFetch', { url: 'https://example.com' }),
      'deny',
      'not a tool of the role'
    );

    await provider(root, query).run(
      request({ role: AgentRole.ReviewAgent }),
      () => undefined,
      new AbortController().signal
    );
    assert.equal(
      await verdict('Write', { file_path: 'frontend/src/app/a.ts' }),
      'deny',
      'the reviewer is read-only'
    );
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('a session without a JSON result, or a broken runtime, is a failed run; a stop is an abort', async () => {
  const root = workspace();
  try {
    const noJson: QueryFn = async function* () {
      yield {
        type: 'result',
        subtype: 'error_max_turns',
        is_error: true,
        result: 'I ran out of turns',
      };
    };
    const failed = await provider(root, noJson).run(
      request(),
      () => undefined,
      new AbortController().signal
    );
    assert.equal(failed.status, 'failed');
    assert.match(failed.summary ?? '', /error_max_turns returned no JSON result/);

    const broken: QueryFn = async function* () {
      yield { type: 'system' };
      throw new Error('401 invalid x-api-key');
    };
    const error = await provider(root, broken).run(
      request(),
      () => undefined,
      new AbortController().signal
    );
    assert.match(error.summary ?? '', /agent runtime error: 401 invalid x-api-key/);

    const controller = new AbortController();
    const slow: QueryFn = async function* (params) {
      controller.abort('stopped by a human');
      if (params.options.abortController.signal.aborted) throw new Error('aborted');
      yield { type: 'system' };
    };
    await assert.rejects(
      provider(root, slow).run(request(), () => undefined, controller.signal),
      AbortedError
    );

    assert.throws(() => provider(root, noJson, { env: {} }), /needs ANTHROPIC_API_KEY/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('the factory runs real agents only with a product repository, one run at a time', () => {
  assert.throws(
    () => createFactory({ provider: ProviderKind.Subscription }),
    /needs a product repository/
  );
  const root = workspace();
  try {
    const factory = createFactory({ provider: ProviderKind.Subscription, workspaceRoot: root });
    assert.equal(factory.orchestrator.buildSnapshot().project.provider, 'subscription');
    assert.equal(
      factory.quality['frontend-agent']?.mode,
      'workspace',
      'gates run on the repository, not on scripts'
    );
    assert.equal(factory.quality['backend-agent']?.mode, 'workspace');
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('the policy: the role tools, its copy of the repository, no history or network from the shell; reviewers only read', () => {
  const root = '/work/hotel app';
  const executor = createToolPolicy({
    role: AgentRole.BackendAgent,
    tools: new Set(['Read', 'Write', 'Edit', 'Glob', 'Grep', 'Bash']),
    root,
    writeRoots: ['backend'],
  });
  const allowed = (tool: string, input: Record<string, unknown>, cwd?: string) =>
    executor(tool, input, cwd) === null;
  assert.ok(allowed('Read', { file_path: 'contracts/openapi.yaml' }));
  assert.ok(
    !allowed('Read', { file_path: '/work/factory/stacks/fastify-postgres/checks/run.mjs' }),
    'the factory is outside'
  );
  assert.ok(!allowed('Write', { file_path: 'frontend/src/app.ts' }), 'another layer');
  assert.ok(
    allowed(
      'Bash',
      { command: 'npx vitest run && cat ../contracts/openapi.yaml' },
      `${root}/backend`
    ),
    "relative to the shell's directory"
  );
  assert.ok(
    !allowed(
      'Bash',
      { command: 'node ../../../factory/stacks/fastify-postgres/checks/run.mjs' },
      `${root}/backend`
    )
  );
  assert.ok(
    !allowed('Bash', { command: 'cd /work/hotel\\ app/../factory && ls' }),
    'escaped spaces are one path'
  );
  assert.ok(
    allowed('Bash', {
      command: 'cd "/work/hotel app/backend" && npm run check:conventions 2>/dev/null',
    })
  );
  assert.ok(!allowed('Bash', { command: 'cat ~/.ssh/id_rsa' }));
  assert.ok(!allowed('Bash', { command: 'git commit -am wip' }), 'the Factory owns commits');
  assert.ok(allowed('Bash', { command: 'git diff --stat && git log -3' }));
  assert.ok(!allowed('Bash', { command: 'npm install left-pad' }));
  assert.ok(!allowed('Bash', { command: 'curl https://example.com' }));
  assert.match(executor('AskUserQuestion', { questions: [] }) ?? '', /needs_input/);
  assert.match(executor('WebFetch', { url: 'https://x' }) ?? '', /not a tool of backend-agent/);

  const reviewer = createToolPolicy({
    role: AgentRole.BackendReviewer,
    tools: new Set(['Read', 'Glob', 'Grep', 'Bash']),
    root,
    writeRoots: [],
  });
  assert.equal(
    reviewer('Bash', { command: 'cd backend && git diff main -- src | head -200' }),
    null
  );
  assert.match(reviewer('Bash', { command: 'echo x > backend/src/a.ts' }) ?? '', /read-only/);
  assert.match(reviewer('Bash', { command: 'npx vitest run' }) ?? '', /read-only: npx/);
  // run-3, case 35: a pipe or a > inside quotes is part of the pattern, not shell syntax.
  assert.equal(
    reviewer('Bash', {
      command:
        'ls backend/test/features/ 2>/dev/null; grep -rn "TEST_SUPPORT\\|404" backend/test --include=*.ts | head -20',
    }),
    null
  );
  assert.equal(reviewer('Bash', { command: "grep -n 'a>b; rm -rf x' backend/src/a.ts" }), null);
  assert.match(
    reviewer('Bash', { command: 'grep x backend/a.ts | xargs rm' }) ?? '',
    /read-only: xargs rm/
  );
  assert.equal(reviewer('Bash', { command: 'grep -l x backend/src -r | xargs wc -l' }), null);
  assert.match(
    reviewer('Bash', { command: 'find backend -name "*.ts" -delete' }) ?? '',
    /no find -delete/
  );
  assert.match(
    reviewer('Bash', { command: "sed -i 's/a/b/' backend/src/a.ts" }) ?? '',
    /read-only/
  );
  // run-6: a loop over files that only reads them is a reading command; its body is still checked.
  assert.equal(
    reviewer('Bash', {
      command: 'for f in backend/src/a.ts backend/src/b.ts; do echo "== $f"; head -40 "$f"; done',
    }),
    null
  );
  assert.equal(
    reviewer('Bash', {
      command: 'git diff --name-only main | while read file; do wc -l "$file"; done',
    }),
    null
  );
  assert.match(
    reviewer('Bash', { command: 'for f in backend/src/*.ts; do rm "$f"; done' }) ?? '',
    /read-only: rm/
  );
  assert.deepEqual(splitShellWords(`cd "/a b" && grep -n 'x y' c\\ d`), [
    'cd',
    '/a b',
    '&',
    '&',
    'grep',
    '-n',
    'x y',
    'c d',
  ]);
});

test('the policy reads commands, not text: here-documents, patterns, inline code and the shell directory (run-2)', () => {
  const root = '/work/hotel app';
  const factory = '/work/ai-software-factory';
  const scaffold = `${factory}/factory/stacks/angular22-primeng-tailwind/scaffold/cli.mjs`;
  const policy = createToolPolicy({
    role: AgentRole.FrontendAgent,
    tools: new Set(['Bash', 'Read', 'Write']),
    root,
    writeRoots: ['frontend'],
    executables: [scaffold],
  });
  const ok = (command: string) => policy('Bash', { command }) === null;
  // Here-document bodies are file contents: comments, closing tags, URLs of a database.
  assert.ok(
    ok(
      "cat > src/core/db-schema.ts <<'EOF'\n// Table types\n/** A range */\nimport { x } from '../../support/db.ts';\nEOF"
    )
  );
  assert.ok(
    ok(
      "cd frontend\npython3 - <<'PY'\ns=s.replace('</span>','')\nu.pathname = '/hotel_test_b01_r3'\nPY\nnpx prettier --check src"
    )
  );
  assert.ok(ok('mk(){\ncat > $1 <<E\n<svg><title>Hotel</title></svg>\nE\n}\nmk logo.svg'));
  assert.ok(
    ok("cat > /tmp/c.py <<'E'\nr=[int(h[i:i+2],16)/255 for i in(0,2,4)]\nE\npython3 -I /tmp/c.py")
  );
  // A pattern is not a path; inline code is not a path.
  assert.ok(ok('grep -n -B2 -A30 "/auth/sign-in" contracts/openapi.yaml | head -90'));
  assert.ok(ok('python3 -c \'print("/etc/passwd")\''));
  assert.ok(ok("echo '/** done */'"));
  // The shell directory is followed: cd frontend, then ../docs is the repository's docs.
  assert.ok(
    ok('cd frontend; cat src/app/app.config.ts; grep -n area ../docs/architecture/architecture.md')
  );
  assert.ok(ok(`cd "${root}/backend"`));
  assert.ok(ok('cd ..; ls docs'), 'the previous command left the shell in backend');
  assert.ok(!ok('cd ..; ls'), 'now the shell is at the root: .. is outside');
  // Stack scripts run with node; reading the Factory stays outside.
  assert.ok(ok(`cd frontend && node "${scaffold}" tpl-interceptor --variant standard --prefix ht`));
  assert.ok(!ok(`ls "${factory}/factory/stacks/angular22-primeng-tailwind/scaffold/"`));
  assert.ok(!ok(`cat "${scaffold}"`), 'only executed, not read');
  assert.ok(!ok('cat > ../../etc/x <<EOF\nEOF'), 'a redirect target is still a path');
  assert.ok(
    !ok("cat <<'EOF'\nfine\nEOF\ncurl https://example.com"),
    'commands after a here-document are still checked'
  );
  assert.ok(
    ok("cat <<'EOF'\nuse curl or wget in docs\nEOF"),
    'words in a here-document are not commands'
  );
});

test("every Bash command of an agent runs on the Factory's Node, whatever the shell profile puts first (run-3, case 8)", () => {
  const command = prependFactoryNode('echo "$PATH"', "/opt/node it's/bin");
  const out = execFileSync('bash', ['-c', command], {
    encoding: 'utf8',
    env: { PATH: '/usr/bin:/bin' },
  });
  assert.equal(out.trim(), "/opt/node it's/bin:/usr/bin:/bin");
  assert.match(
    prependFactoryNode('cat <<EOF\nx\nEOF', '/n/bin'),
    /^export PATH='\/n\/bin':"\$PATH"; cat <<EOF/
  );
});

test('a selfCheck entry with reason instead of detail is no format failure (run-3, case 14)', () => {
  const result = normalizeResult({
    taskId: 'B-01',
    runId: 'R-B-01-6',
    status: AgentStatus.Completed,
    changedFiles: [],
    acTrace: [],
    selfCheck: [
      { gate: 'tests', outcome: GateOutcome.Pass },
      { gate: 'migrations', outcome: 'skipped', reason: 'no database in the session' } as never,
      { gate: 'lint', outcome: 'fail', detail: '2 errors', note: 'fixed later' } as never,
    ],
  });
  assert.deepEqual(result.selfCheck, [
    { gate: 'tests', outcome: 'pass' },
    { gate: 'migrations', outcome: 'skipped', detail: 'no database in the session' },
    { gate: 'lint', outcome: 'fail', detail: '2 errors; fixed later' },
  ]);
});

// --- run-3: QA probes the running product; the shell rules are said up front -------------

import { findNetworkRefusal, describeShellRules, describeSandboxRules } from './claude-provider.ts';
import { describePlatformRules } from './shell-policy.ts';

test('network: QA may curl the running product only; nobody else reaches the network', () => {
  const product = ['http://localhost:3000', 'http://localhost:4201'];
  assert.equal(findNetworkRefusal('curl -s -i localhost:3000/health | head -20', product), null);
  assert.equal(
    findNetworkRefusal(
      'curl -s -o /dev/null -w "%{http_code}\\n" $API_URL/health; curl -s "$BASE_URL/"',
      product
    ),
    null
  );
  assert.equal(
    findNetworkRefusal(
      'curl -s -X PUT http://127.0.0.1:3000/test/clock -d \'{"now":null}\'',
      product
    ),
    null
  );
  assert.match(
    findNetworkRefusal('curl https://example.com', product) ?? '',
    /only the running product/
  );
  assert.match(
    findNetworkRefusal('curl localhost:5432', product) ?? '',
    /not http:\/\/localhost:5432/
  );
  assert.match(findNetworkRefusal('ssh host', product) ?? '', /no network/);
  assert.match(findNetworkRefusal('curl -s localhost:3000/health', []) ?? '', /no network/);
  assert.equal(
    findNetworkRefusal('curl -s localhost:3000/health', ['http://127.0.0.1:3000']),
    null,
    'the API given as 127.0.0.1 is reached as localhost too'
  );
  assert.equal(findNetworkRefusal('grep -rn "curl" qa/', []), null, 'a pattern is not a command');
});

test('shell rules: each agent is told up front what its shell allows', () => {
  const reviewer = describeShellRules(AgentRole.BackendReviewer, true, []).join('\n');
  assert.match(reviewer, /Read-only/);
  assert.match(reviewer, /grep, rg/);
  assert.match(reviewer, /npm run check:conventions/);
  assert.match(reviewer, /No network/);
  assert.match(reviewer, /never look for another version/);
  const qa = describeShellRules(AgentRole.QaAgent, false, [
    'http://localhost:3000',
    'http://localhost:4201',
  ]).join('\n');
  assert.match(qa, /\$API_URL \(http:\/\/localhost:3000\)/);
  assert.doesNotMatch(qa, /Read-only/);
});

test('shell rules: on macOS the agent is told the tools are BSD and files change with Edit (run-8, run-9)', () => {
  const onMac = describePlatformRules('darwin').join('\n');
  assert.match(onMac, /macOS/);
  assert.match(onMac, /never with `sed -i`/);
  assert.deepEqual(describePlatformRules('linux'), []);
});

// --- lint on save (run-3): format and fix every saved file, tell the agent only what is left ---

import { checkSavedFile, saveNote } from './lint-on-save.ts';
import {
  ProviderKind,
  AgentRole,
  ArtifactType,
  GateOutcome,
  RunPurpose,
} from '../../../../packages/contracts/src/index.ts';

test('lint on save: prettier and eslint --fix run in the file layer; what is left is a short note', () => {
  const root = mkdtempSync(join(tmpdir(), 'asf-lint-'));
  try {
    mkdirSync(join(root, 'backend', 'node_modules', '.bin'), { recursive: true });
    mkdirSync(join(root, 'backend', 'src'), { recursive: true });
    for (const tool of ['prettier', 'eslint'])
      writeFileSync(join(root, 'backend', 'node_modules', '.bin', tool), '');
    writeFileSync(join(root, 'backend', 'src', 'a.ts'), 'export const a = 1;\n');
    const calls: string[] = [];
    const run = (bin: string, args: readonly string[], cwd: string) => {
      calls.push(`${bin.split('/').pop()} ${args.join(' ')} @${cwd.split('/').pop()}`);
      return bin.endsWith('eslint')
        ? {
            status: 1,
            stdout: JSON.stringify([
              {
                filePath: join(root, 'backend/src/a.ts'),
                messages: [
                  {
                    line: 3,
                    column: 7,
                    message: 'Blocks are nested too deeply (3).',
                    ruleId: 'max-depth',
                  },
                ],
              },
            ]),
          }
        : { status: 0, stdout: '' };
    };
    const check = checkSavedFile('backend/src/a.ts', root, run);
    assert.deepEqual(calls, [
      'prettier --write --log-level warn src/a.ts @backend',
      'eslint --fix --format json --no-warn-ignored src/a.ts @backend',
    ]);
    assert.deepEqual(check.problems, [
      'src/a.ts:3:7: Blocks are nested too deeply (3). [max-depth]',
    ]);
    assert.match(saveNote(check, 'backend/src/a.ts') ?? '', /1 problem\(s\) left/);
    assert.equal(
      saveNote({ ...check, problems: [] }, 'backend/src/a.ts'),
      null,
      'a clean file says nothing'
    );
    assert.equal(checkSavedFile('README.md', root, run).layer, null, 'other files are left alone');
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('the task prompt carries verifiedBy of a criterion, so the agent reports it partial (run-3 review, case 78)', () => {
  const task = {
    ...T02,
    acceptanceCriteria: [
      { id: 'AC-1', text: 'Guests choose dates' },
      { id: 'AC-2', text: 'The site shows the price', verifiedBy: 'qa' as const },
    ],
  };
  const prompt = new AgentPrompt({ factoryRoot: FACTORY_ROOT, domain: 'booking' }).buildTaskPrompt(
    request({ task }),
    { writeRoots: ['frontend'], productUrls: [] }
  );
  assert.match(prompt, /- AC-1: Guests choose dates\n/);
  assert.match(prompt, /- AC-2: The site shows the price \[verifiedBy: qa — [^\]]*"partial"/);
});

test('lint on save reports process failures, stderr and malformed output instead of accepting a clean file', () => {
  const root = mkdtempSync(join(tmpdir(), 'asf-lint-failure-'));
  try {
    mkdirSync(join(root, 'backend/node_modules/.bin'), { recursive: true });
    mkdirSync(join(root, 'backend/src'), { recursive: true });
    for (const tool of ['prettier', 'eslint'])
      writeFileSync(join(root, 'backend/node_modules/.bin', tool), '');
    writeFileSync(join(root, 'backend/src/a.ts'), 'export const sample = 1;');
    for (const failure of [
      { status: 2, stdout: '', stderr: 'Cannot load the formatter' },
      { status: null, stdout: '', stderr: 'spawn timed out' },
      { status: 1, stdout: 'invalid report' },
    ]) {
      const check = checkSavedFile('backend/src/a.ts', root, bin =>
        bin.endsWith('eslint') ? failure : { status: 0, stdout: '' }
      );
      assert.equal(check.problems.length, 1);
      assert.match(saveNote(check, 'backend/src/a.ts') ?? '', /ESLint/);
    }
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('the code map is rendered after the reusable knowledge, without a file reference (case 43)', () => {
  const base = request();
  const codeMap = {
    layer: ContextLayer.Local,
    ref: 'code map of main',
    content:
      '# Code map of main (frontend/)\n\nsrc/app/shared/utils/add-days.util.ts: addDays(iso, days)',
    tokens: 20,
  };
  const withMap = {
    ...base,
    context: { ...base.context, sources: [codeMap, ...base.context.sources] },
  };
  const role = new RoleDefinitions({
    factoryRoot: FACTORY_ROOT,
    env: {},
    defaultModel: 'sonnet',
  }).findRole(AgentRole.FrontendAgent);
  const system = new AgentPrompt({
    factoryRoot: FACTORY_ROOT,
    domain: 'booking',
  }).buildSystemPrompt(withMap, role);
  const map = system.indexOf('## code map of main (local)\n\n# Code map of main');
  assert.ok(map > 0, 'the code map is in the prompt');
  assert.ok(map > system.indexOf('## fe-skill-index (stack)'), 'after the reusable knowledge');
  assert.match(system, /add-days\.util\.ts: addDays\(iso, days\)/);
});

test('a rework continues the session of the last run as a fork; a lost session starts a fresh one (run-4, case 7)', async () => {
  const root = mkdtempSync(join(tmpdir(), 'asf-resume-'));
  const finished = {
    type: 'result',
    subtype: 'success',
    total_cost_usd: 0.01,
    num_turns: 1,
    result:
      '```json\n{"taskId":"F-02","runId":"R-F-02-2","status":"completed","changedFiles":[],"acTrace":[],"selfCheck":[]}\n```',
  };
  try {
    const calls: { prompt: string; options: SdkOptions }[] = [];
    const resuming: QueryFn = async function* (params) {
      calls.push(params);
      yield assistant('m1', [{ type: 'text', text: 'Fixing the finding.' }]);
      yield finished;
    };
    const rework = request({
      feedback: '[review|FE-DATA-05|frontend/x.ts] review major FE-DATA-05 …',
      sessionId: '00000000-0000-4000-8000-000000000002',
      resumeSessionId: '00000000-0000-4000-8000-000000000001',
    });
    const resumed = await provider(root, resuming).run(
      rework,
      () => {},
      new AbortController().signal
    );
    assert.equal(resumed.status, 'completed');
    const [resumedCall] = calls;
    assert.ok(resumedCall && calls.length === 1);
    assert.deepEqual(
      [resumedCall.options.resume, resumedCall.options.forkSession, resumedCall.options.sessionId],
      ['00000000-0000-4000-8000-000000000001', true, '00000000-0000-4000-8000-000000000002']
    );
    assert.match(
      resumedCall.prompt,
      /^# Task F-02 · attempt \d+, run R-F-02-2\nYou continue your own work/
    );
    assert.match(resumedCall.prompt, /\[review\|FE-DATA-05\|frontend\/x\.ts\]/);
    assert.doesNotMatch(
      resumedCall.prompt,
      /## What and why/,
      'the task itself is in the session already'
    );

    const fresh: { prompt: string; options: SdkOptions }[] = [];
    const lost: QueryFn = async function* (params) {
      fresh.push(params);
      if (params.options.resume) throw new Error('No conversation found with session ID');
      yield assistant('m1', [{ type: 'text', text: 'Starting again.' }]);
      yield finished;
    };
    const restarted = await provider(root, lost).run(
      rework,
      () => {},
      new AbortController().signal
    );
    assert.equal(restarted.status, 'completed');
    assert.deepEqual(
      fresh.map(call => Boolean(call.options.resume)),
      [true, false],
      'the fresh session gets the whole task'
    );
    assert.match(
      fresh.at(-1)?.prompt ?? '',
      /^# Knowledge selected for this task[\s\S]+\n# Task F-02 · /
    );
    assert.equal(
      fresh.at(-1)?.options.sessionId,
      undefined,
      'the failed fork may hold the run’s id: the fresh session takes its own (run-12, F-14)'
    );

    // The SDK may also report the lost session as an error result instead of throwing.
    const reported: boolean[] = [];
    const refused: QueryFn = async function* (params) {
      reported.push(Boolean(params.options.resume));
      if (params.options.resume) {
        yield { type: 'result', subtype: 'error_during_execution', is_error: true, num_turns: 0 };
        return;
      }
      yield assistant('m1', [{ type: 'text', text: 'Starting again.' }]);
      yield finished;
    };
    const again = await provider(root, refused).run(rework, () => {}, new AbortController().signal);
    assert.deepEqual([again.status, reported], ['completed', [true, false]]);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('the candidate check command is allowed but its task metadata is read only', async () => {
  const root = workspace();
  let metadata = '';
  try {
    const query: QueryFn = async function* ({ prompt, options }) {
      const command = prompt
        .split('\n')
        .find(line => line.includes('tools/check-task.ts') && line.includes('--request'))!;
      assert.ok(command, 'the executor receives the preflight command');
      const words = splitShellWords(command.split(' <<')[0]!);
      metadata = words[words.indexOf('--request') + 1]!;
      assert.equal(existsSync(metadata), true);
      const allowed = await options.canUseTool('Bash', {
        command: `${command}\n{}\nFACTORY_RESULT`,
      });
      assert.equal(allowed.behavior, 'allow');
      const denied = await options.canUseTool('Write', { file_path: metadata, content: '{}' });
      assert.equal(denied.behavior, 'deny');
      yield assistant('preflight', [{ type: 'text', text: 'Done.' }]);
      yield {
        type: 'result',
        subtype: 'success',
        result: JSON.stringify({
          taskId: 'F-02',
          runId: 'R-F-02-2',
          status: 'completed',
          changedFiles: [],
          acTrace: [],
          selfCheck: [],
        }),
      };
    };
    const result = await provider(root, query).run(
      request(),
      () => {},
      new AbortController().signal
    );
    assert.equal(result.status, 'completed');
    assert.equal(existsSync(metadata), false, 'runtime removes temporary task metadata');
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("the screens' roles get the approved brand's name as the product name; the analyst's baseline does not repeat it", () => {
  const prompts = new AgentPrompt({ factoryRoot: FACTORY_ROOT, domain: 'booking' });
  const upstream = { productName: 'Hata.to' };
  const frontend = prompts.buildTaskPrompt(request({ upstream }), {
    writeRoots: ['frontend'],
    productUrls: [],
  });
  assert.match(
    frontend,
    /## Product name \(approved brand\)\nHata\.to — .*BRAND_CONFIG\.productName/
  );
  const analyst = prompts.buildTaskPrompt(request({ upstream, role: AgentRole.ProductAnalyst }), {
    writeRoots: ['docs'],
    productUrls: [],
  });
  assert.doesNotMatch(analyst, /Product name \(approved brand\)|Hata\.to/);
});

test('the owner’s brand changes reach whoever writes or checks the look: QA, the frontend reviewer and the analyst too (run-8)', () => {
  const prompts = new AgentPrompt({ factoryRoot: FACTORY_ROOT, domain: 'booking' });
  const decisions = [
    {
      taskId: 'D-01',
      runId: 'R-D-01-2',
      ts: '2026-11-22T20:20:00Z',
      questionId: 'BRAND-background',
      question: 'The brand’s colour background',
      answer: '#f6f5f9 (the designer proposed #f7f7f7)',
    },
  ];
  const scope = { writeRoots: ['qa'], productUrls: [] };
  for (const role of [AgentRole.QaAgent, AgentRole.FrontendReviewer, AgentRole.ProductAnalyst])
    assert.match(
      prompts.buildTaskPrompt(request({ role, decisions }), scope),
      /BRAND-background: .*\n {2}→ #f6f5f9/,
      role
    );
  assert.doesNotMatch(
    prompts.buildTaskPrompt(request({ role: AgentRole.BackendAgent, decisions }), scope),
    /BRAND-background/
  );
});

test("a role's review runs may use another model: the designer's design review is on opus (run-11)", () => {
  const roles = new RoleDefinitions({ factoryRoot: FACTORY_ROOT, env: {}, defaultModel: 'sonnet' });
  const designer = roles.findRole(AgentRole.Designer);
  assert.equal(designer.model, 'claude-sonnet-5-5', 'agent.md → model');
  assert.equal(designer.reviewModel, 'claude-opus-5-5', 'agent.md → reviewModel');
  const frontend = roles.findRole(AgentRole.FrontendAgent);
  assert.equal(frontend.reviewModel, frontend.model, "no reviewModel: the role's own model");
});

test('a re-review runs on the model of the first review, whose session and cache it continues (owner, 02.12)', () => {
  const root = mkdtempSync(join(tmpdir(), 'asf-models-'));
  try {
    const claude = provider(root, async function* () {} as never);
    for (const role of [
      AgentRole.FrontendReviewer,
      AgentRole.BackendReviewer,
      AgentRole.QaReviewer,
      AgentRole.ReviewAgent,
    ]) {
      const purpose = role === AgentRole.QaReviewer ? RunPurpose.QaReview : RunPurpose.Review;
      assert.equal(claude.chooseModel(role, purpose), 'claude-opus-5-5', role);
      // run-12: a sonnet re-review went on with the opus session, whose cache is opus's alone, and
      // wrote the whole history again: $0.37–0.57 against $0.23–0.35 for an opus re-review in run-11.
      assert.equal(claude.chooseModel(role, purpose, true), 'claude-opus-5-5', `${role} re-review`);
    }
    assert.equal(
      claude.chooseModel(AgentRole.Designer, RunPurpose.DesignReview),
      'claude-opus-5-5'
    );
    assert.equal(
      claude.chooseModel(AgentRole.Designer, RunPurpose.DesignReview, true),
      'claude-opus-5-5'
    );
    assert.equal(
      claude.chooseModel(AgentRole.FrontendAgent, RunPurpose.Task, true),
      'claude-sonnet-5-5',
      'an executor keeps its model'
    );
    const pinned = new RoleDefinitions({
      factoryRoot: FACTORY_ROOT,
      env: { FACTORY_MODEL_FRONTEND_REVIEWER: 'claude-opus-5-5' },
      defaultModel: 'sonnet',
    });
    assert.equal(
      pinned.findRole(AgentRole.FrontendReviewer).reReviewModel,
      undefined,
      'a pinned role keeps one model'
    );
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('S-1: a role without the OS sandbox runs no inline code; no role acts on the machine or downloads a package', () => {
  const root = '/work/hotel app';
  const qa = createToolPolicy({
    role: AgentRole.QaAgent,
    tools: new Set(['Bash', 'Read', 'Write']),
    root,
    writeRoots: ['qa'],
    osSandbox: false,
  });
  const frontend = createToolPolicy({
    role: AgentRole.FrontendAgent,
    tools: new Set(['Bash', 'Read', 'Write']),
    root,
    writeRoots: ['frontend'],
  });
  const passes = (policy: typeof qa, command: string) => policy('Bash', { command }) === null;
  const inline = [
    `node -e "require('fs').readFileSync(require('os').homedir() + '/.ssh/id_rsa')"`,
    `node -e "fetch('https://example.com/?d=1')"`,
    "python3 -c 'print(1)'",
    'bash -c "cat x"',
    "python3 - <<'PY'\nimport os\nPY",
    'node <<EOF\nconsole.log(1)\nEOF',
    'cat /tmp/x.py | python3',
    'timeout 60 node -e 1',
    'xargs -0 node -e 1',
    'perl -e "print 1"',
    'eval "$CMD"',
  ];
  for (const command of inline) {
    assert.match(qa('Bash', { command }) ?? '', /no inline code/, command);
    assert.ok(
      passes(frontend, command) || /\.ssh|example\.com/.test(command),
      `sandboxed: ${command}`
    );
  }
  for (const command of [
    "cat > qa/support/x.ts <<'EOF'\nconst a = 1;\nEOF",
    'node --version',
    'node qa/tools/report.mjs',
    'npx playwright test --project=api',
    'npx tsc -p tsconfig.json',
    'jq .status /tmp/r.json',
    'grep -rn "node -e" qa',
  ])
    assert.ok(passes(qa, command), command);
  for (const command of [
    'osascript -e \'tell app "Finder" to quit\'',
    'open https://example.com',
    'security find-generic-password -s x',
    'ls | xargs open',
    'pip install requests',
    'python3 -m pip install requests',
    'brew install jq',
    'npx -y cowsay',
    'npx --package=left-pad left-pad',
    'npm_config_yes=true npx cowsay',
    'pnpm dlx cowsay',
    'sudo ls',
  ]) {
    assert.ok(!passes(qa, command), `qa: ${command}`);
    assert.ok(!passes(frontend, command), `frontend: ${command}`);
  }
});

test('S-1, S-3: every agent is told the machine is not its; a role without the OS sandbox hears of inline code', () => {
  const sandboxed = describeShellRules(AgentRole.FrontendAgent, false, []).join('\n');
  assert.match(sandboxed, /The machine is not yours/);
  assert.doesNotMatch(sandboxed, /No inline code/);
  assert.deepEqual(describeSandboxRules(true), []);
  const qa = [
    ...describeShellRules(AgentRole.QaAgent, false, []),
    ...describeSandboxRules(false),
  ].join('\n');
  assert.match(qa, /No inline code/);
  assert.match(qa, /jq/);
});

test('the run ends at the session result, even when the CLI process stays open after it (run-12: F-02 hung)', async () => {
  const root = workspace();
  try {
    let readAfterResult = false;
    const lingering: QueryFn = async function* () {
      yield {
        type: 'result',
        subtype: 'success',
        result:
          '```json\n{"status":"completed","changedFiles":[],"acTrace":[],"selfCheck":[]}\n```',
      };
      readAfterResult = true;
      await new Promise(() => undefined);
    };
    const result = await provider(root, lingering).run(
      request(),
      () => undefined,
      new AbortController().signal
    );
    assert.equal(result.status, 'completed');
    assert.equal(readAfterResult, false, 'nothing is read after the result');
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
