import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { CODE_MAP_REF, ContextBuilder, type ContextSource } from './context-builder.ts';
import { FACTORY_ROOT } from '../factory.ts';
import { HOTEL_TASKS } from '../seed/hotel-booking.ts';
import {
  AgentRole,
  ArtifactType,
  type ArtifactVersion,
} from '../../../../packages/contracts/src/index.ts';

test('executors receive referenced conventions and the review standard before writing code', () => {
  const builder = new ContextBuilder({
    factoryRoot: FACTORY_ROOT,
    stacks: {
      [AgentRole.FrontendAgent]: 'angular22-primeng-tailwind',
      [AgentRole.BackendAgent]: 'fastify-postgres',
      [AgentRole.QaAgent]: 'qa-playwright',
    },
    domain: 'booking',
    project: 'hotel-booking',
  });
  for (const id of ['F-02', 'B-02', 'Q-01']) {
    const task = HOTEL_TASKS.find(candidate => candidate.id === id)!;
    const context = builder.build(task);
    const sources = context.sources.filter(candidate => candidate.file?.includes('/conventions/'));
    assert.ok(sources.length > 0, id);
    assert.ok(
      sources.some(
        source => source.file && readFileSync(source.file, 'utf8').includes('— Code quality')
      ),
      id
    );
    assert.equal(new Set(sources.map(source => source.file)).size, sources.length);
  }
});

test('a new screen loads the data, generated-model and state skills its canonical example relies on', () => {
  const builder = new ContextBuilder({
    factoryRoot: FACTORY_ROOT,
    stacks: { [AgentRole.FrontendAgent]: 'angular22-primeng-tailwind' },
    domain: 'booking',
    project: 'hotel-booking',
  });
  const task = {
    ...HOTEL_TASKS.find(candidate => candidate.id === 'F-02')!,
    kind: 'New routed screen',
  };
  const context = builder.build(task);
  for (const skill of ['fe-data-access', 'fe-api-models', 'fe-state-signals'])
    assert.ok(context.skills.includes(skill), skill);
});

test('a screen reads its pattern’s build and the design system, not the designer’s own pattern skill (run-12)', () => {
  const builder = new ContextBuilder({
    factoryRoot: FACTORY_ROOT,
    stacks: { [AgentRole.FrontendAgent]: 'angular22-primeng-tailwind' },
    domain: 'booking',
    project: 'hotel-booking',
  });
  const task = {
    ...HOTEL_TASKS.find(candidate => candidate.id === 'F-02')!,
    kind: 'New routed screen',
  };
  const context = builder.build(task);
  assert.ok(context.skills.includes('fe-ui-patterns'));
  assert.ok(context.skills.includes('fe-design-system'), 'how the approved design is built');
  // run-6 gave the frontend the designer's skill for a self-check against the design; since the
  // approved mockup is the design (DEF-DS-07), no frontend run of run-12 named it as used.
  assert.ok(!context.skills.includes('screen-patterns'));
  assert.ok(!context.skills.includes('screen-design'));
});

test('static children and data services receive the skills of their work, while screens retain their API prerequisites', () => {
  const builder = new ContextBuilder({
    factoryRoot: FACTORY_ROOT,
    stacks: {
      [AgentRole.FrontendAgent]: 'angular22-primeng-tailwind',
      [AgentRole.QaAgent]: 'qa-playwright',
    },
    domain: 'booking',
    project: 'hotel-booking',
  });
  const seed = HOTEL_TASKS.find(task => task.id === 'F-02')!;
  const child = builder.build({ ...seed, kind: 'New presentational component', domainRules: [] });
  for (const skill of ['fe-data-access', 'fe-api-models', 'fe-state-signals'])
    assert.ok(!child.skills.includes(skill), skill);
  assert.ok(child.skills.includes('fe-component-signals'));
  const manifest = child.sources.find(source => source.ref === 'fe-skill-index')!;
  assert.match(manifest.content ?? '', /New presentational component/);
  assert.doesNotMatch(manifest.content ?? '', /New routed screen/);
  assert.ok(manifest.file, 'the full index stays available as a read-only reference');
  const service = builder.build({ ...seed, kind: 'Reading data from the API', domainRules: [] });
  assert.ok(!service.skills.includes('fe-component-signals'));
  for (const skill of ['fe-data-access', 'fe-api-models', 'fe-state-signals'])
    assert.ok(service.skills.includes(skill), skill);
  const qa = HOTEL_TASKS.find(task => task.role === AgentRole.QaAgent)!;
  const api = builder.build({ ...qa, kind: 'API acceptance suite' });
  assert.ok(api.skills.includes('qa-api-tests'));
  assert.ok(!api.skills.includes('qa-e2e-playwright'));
  const regression = builder.build({ ...qa, kind: 'Regression after a defect' });
  assert.ok(regression.skills.includes('qa-api-tests'));
  assert.ok(regression.skills.includes('qa-e2e-playwright'));
});

test('context projections keep every review rule intact and keep the full conventions accessible', () => {
  const builder = new ContextBuilder({
    factoryRoot: FACTORY_ROOT,
    stacks: {
      [AgentRole.FrontendAgent]: 'angular22-primeng-tailwind',
      [AgentRole.BackendAgent]: 'fastify-postgres',
      [AgentRole.QaAgent]: 'qa-playwright',
    },
    domain: 'booking',
    project: 'hotel-booking',
  });
  for (const role of [AgentRole.FrontendAgent, AgentRole.BackendAgent, AgentRole.QaAgent]) {
    const task = HOTEL_TASKS.find(candidate => candidate.role === role)!;
    const context = builder.build(task);
    let originalSize = 0,
      selectedSize = 0;
    for (const source of context.sources.filter(candidate =>
      candidate.file?.includes('/conventions/')
    )) {
      const full = readFileSync(source.file!, 'utf8');
      originalSize += full.length;
      selectedSize += source.content?.length ?? full.length;
      assertReviewRulesIncluded(source, full);
      assert.ok(source.file, 'projection does not remove the full reference');
    }
    assert.ok(selectedSize < originalSize, role);
  }
});

function assertReviewRulesIncluded(source: ContextSource, full: string): void {
  for (const block of full.matchAll(
    /^### (?:FE|BE|QA)-[A-Z]+-\d+ · review\s*\n[\s\S]*?(?=^### |\n---\n|$(?![\s\S]))/gm
  ))
    assert.ok(source.content?.includes(block[0].trim()), block[0].split('\n')[0]);
}

test('a task that spans several kinds gets the skills of every row (case 45)', () => {
  const builder = new ContextBuilder({
    factoryRoot: FACTORY_ROOT,
    stacks: { [AgentRole.FrontendAgent]: 'angular22-primeng-tailwind' },
    domain: 'booking',
    project: 'hotel-booking',
  });
  const seed = HOTEL_TASKS.find(task => task.id === 'F-02')!;
  const form = builder.build({ ...seed, kind: 'Form', domainRules: [] });
  assert.ok(!form.skills.includes('tpl-feature-service'));
  const writingForm = builder.build({
    ...seed,
    kind: 'Form',
    additionalKinds: ['Writing data (create / update / delete)'],
    domainRules: [],
  });
  for (const skill of [
    'tpl-signal-form',
    'tpl-feature-service',
    'fe-data-access',
    'fe-code-quality',
  ])
    assert.ok(writingForm.skills.includes(skill), skill);
  const manifest = writingForm.sources.find(source => source.ref === 'fe-skill-index')!;
  assert.match(manifest.content ?? '', /Kind: Form \+ Writing data/);
});

test('a reviewer gets the skills and checklists the executor worked with (case 46)', () => {
  const builder = new ContextBuilder({
    factoryRoot: FACTORY_ROOT,
    stacks: { [AgentRole.BackendAgent]: 'fastify-postgres' },
    domain: 'booking',
    project: 'hotel-booking',
  });
  const task = HOTEL_TASKS.find(candidate => candidate.role === AgentRole.BackendAgent)!;
  const reviewed = {
    taskId: task.id,
    runId: 'R-1',
    status: 'completed',
    summary: '',
    changedFiles: [],
  };
  const context = builder.buildReview(
    { task, reviewed: reviewed as never },
    [],
    AgentRole.BackendReviewer
  );
  const checklists = context.sources.find(source => source.ref === 'executor checklists')!;
  assert.match(checklists.content ?? '', /Skills the executor worked with: .*be-code-quality/);
  assert.match(
    checklists.content ?? '',
    /## be-code-quality\n[\s\S]*- \[ \] Nothing you wrote already exists/
  );
  assert.ok(checklists.file?.endsWith('be-skill-index/SKILL.md'));
});

test('an executor gets the code map of its layer on main; without a product there is none (case 43)', () => {
  const product = mkdtempSync(join(tmpdir(), 'product-'));
  const write = (path: string, text: string): void => {
    mkdirSync(dirname(join(product, path)), { recursive: true });
    writeFileSync(join(product, path), text);
  };
  try {
    write(
      'backend/src/core/stays.ts',
      'export function countNights(checkIn: string, checkOut: Record<string, unknown>): number {\n  return 0;\n}\n'
    );
    write(
      'backend/src/core/db-schema.ts',
      "export enum Role {\n  Customer = 'CUSTOMER',\n  Admin = 'ADMIN',\n}\n"
    );
    write('backend/test/core/stays.test.ts', 'export const unused = 1;\n');
    write('backend/migrations/0001_init.ts', 'export async function up(): Promise<void> {}\n');
    const options = {
      factoryRoot: FACTORY_ROOT,
      stacks: { [AgentRole.BackendAgent]: 'fastify-postgres' },
      domain: 'booking',
      project: 'hotel-booking',
    };
    const task = HOTEL_TASKS.find(candidate => candidate.role === AgentRole.BackendAgent)!;
    const map = new ContextBuilder({ ...options, productRoot: product })
      .build(task)
      .sources.find(source => source.ref === CODE_MAP_REF)!;
    assert.match(map.content ?? '', /src\/core\/stays\.ts: countNights\(checkIn, checkOut\)/);
    assert.match(map.content ?? '', /src\/core\/db-schema\.ts: enum Role \{ Customer, Admin \}/);
    assert.doesNotMatch(map.content ?? '', /stays\.test|0001_init/);
    assert.ok(
      !new ContextBuilder(options).build(task).sources.some(source => source.ref === CODE_MAP_REF)
    );
  } finally {
    rmSync(product, { recursive: true, force: true });
  }
});

test('QA and its reviewer judge the tests by one standard: both have qa-review-standard (24.11)', () => {
  const builder = new ContextBuilder({
    factoryRoot: FACTORY_ROOT,
    stacks: { [AgentRole.QaAgent]: 'qa-playwright' },
    domain: 'booking',
    project: 'hotel-booking',
  });
  const task = HOTEL_TASKS.find(candidate => candidate.role === AgentRole.QaAgent)!;
  const standard = (sources: readonly ContextSource[]) =>
    sources.some(
      source =>
        source.file?.endsWith('qa-review-standard/SKILL.md') &&
        readFileSync(source.file, 'utf8').includes('QA-DEF-03')
    );
  assert.ok(standard(builder.build(task).sources), 'the QA agent');
  const review = builder.buildReview(
    {
      task,
      reviewed: { changedFiles: [{ path: 'qa/api/b-01.spec.ts' }] },
    } as unknown as Parameters<typeof builder.buildReview>[0],
    [],
    AgentRole.QaReviewer
  );
  assert.ok(standard(review.sources), 'the QA reviewer');
});

test('a screen task is told which approved design files it builds (run-8: F-09 guessed the path)', () => {
  const builder = new ContextBuilder({
    factoryRoot: FACTORY_ROOT,
    stacks: { [AgentRole.FrontendAgent]: 'angular22-primeng-tailwind' },
    domain: 'booking',
    project: 'hotel-booking',
  });
  const task = HOTEL_TASKS.find(candidate => candidate.id === 'F-02')!;
  const designs = ['docs/design/components.md', 'docs/design/screens/stay-search.md'];
  const refs = builder.build(task, [], { designs }).sources.map(source => source.ref);
  for (const design of designs)
    assert.ok(
      refs.some(ref => ref.startsWith(design)),
      design
    );
});

test('a reviewer reads the defaults of the layer it reviews and of every reviewer, not the whole catalogue (run-11)', () => {
  const builder = new ContextBuilder({
    factoryRoot: FACTORY_ROOT,
    stacks: { [AgentRole.BackendAgent]: 'fastify-postgres' },
    domain: 'booking',
    project: 'hotel-booking',
  });
  const task = HOTEL_TASKS.find(candidate => candidate.role === AgentRole.BackendAgent)!;
  const reviewed = {
    taskId: task.id,
    runId: 'R-1',
    status: 'completed',
    summary: '',
    changedFiles: [],
  };
  const context = builder.buildReview(
    { task, reviewed: reviewed as never },
    [],
    AgentRole.BackendReviewer
  );
  const defaults = context.sources.find(source => source.ref === 'factory-defaults')!;
  assert.match(defaults.content ?? '', /### DEF-SEC-06 · Password storage/);
  assert.doesNotMatch(
    defaults.content ?? '',
    /DEF-FLD-03/,
    "the frontend's toggle is not the backend reviewer's"
  );
  assert.ok(
    defaults.tokens < 6000,
    `run-11: 14 thousand tokens of the whole catalogue; now ${defaults.tokens}`
  );
});

test('a task given its own designs reads them instead of every mockup of the product (run-12, F-13)', () => {
  const builder = new ContextBuilder({
    factoryRoot: FACTORY_ROOT,
    stacks: { [AgentRole.FrontendAgent]: 'angular22-primeng-tailwind' },
    domain: 'booking',
    project: 'hotel-booking',
  });
  const task = HOTEL_TASKS.find(candidate => candidate.role === AgentRole.FrontendAgent)!;
  const version = (type: ArtifactType, path: string): ArtifactVersion => ({
    id: `${path}@1`,
    type,
    path,
    version: 1,
    taskId: 'D-05',
    runId: 'R-D-05-1',
    createdAt: '2026-12-01T00:00:00.000Z',
  });
  const artifacts = [
    version(ArtifactType.ApiContract, 'contracts/openapi.yaml'),
    version(ArtifactType.Mockups, 'frontend/public/mockups/hotels.html'),
    version(ArtifactType.Mockups, 'frontend/public/mockups/login.html'),
  ];
  const refs = builder
    .build(task, [], { artifacts, designs: ['frontend/public/mockups/hotels.html'] })
    .sources.map(source => source.ref);
  assert.ok(refs.includes('contracts/openapi.yaml@1'), 'other artifacts stay');
  assert.ok(!refs.some(ref => ref.includes('login.html')), 'no other screen');
  assert.equal(refs.filter(ref => ref.includes('hotels.html')).length, 1, 'its own screen once');
  const all = builder.build(task, [], { artifacts }).sources.map(source => source.ref);
  assert.ok(
    all.some(ref => ref.includes('login.html')),
    'without designs the role reads them all'
  );
});

test('the designer reads the defaults it draws, not the analyst’s question index (run-12: 19 000 tokens)', () => {
  const builder = new ContextBuilder({
    factoryRoot: FACTORY_ROOT,
    stacks: {},
    domain: 'booking',
    project: 'hotel-booking',
  });
  const task = { ...HOTEL_TASKS[0]!, role: AgentRole.Designer, kind: 'Screen design' };
  const defaults = builder.build(task).sources.find(source => source.ref === 'factory-defaults')!;
  const content = defaults.content ?? '';
  assert.ok(content.includes('DEF-DS-07'), 'its own defaults');
  assert.ok(content.includes('DEF-FLD-03'), 'the frontend fields its mockup shows');
  assert.ok(content.includes('DEF-UI-03'), 'the layouts of the screens');
  assert.ok(!content.includes('DEF-SEC-06'), 'no backend-only default');
  assert.ok(!content.includes('- Keywords:'), 'no question index');
});

const ALL_STACKS = {
  [AgentRole.FrontendAgent]: 'angular22-primeng-tailwind',
  [AgentRole.BackendAgent]: 'fastify-postgres',
  [AgentRole.QaAgent]: 'qa-playwright',
};

test('a screen built on an approved design does not load the templates of components the design system has (run-12)', () => {
  const builder = new ContextBuilder({
    factoryRoot: FACTORY_ROOT,
    stacks: ALL_STACKS,
    domain: 'booking',
    project: 'hotel-booking',
  });
  const screen = {
    ...HOTEL_TASKS.find(candidate => candidate.role === AgentRole.FrontendAgent)!,
    kind: 'New routed screen',
    ui: { pattern: 'resource-catalog' },
  } as (typeof HOTEL_TASKS)[number];
  const scaffolded = builder.build(screen).skills;
  assert.ok(scaffolded.includes('tpl-search-panel'), 'without a design the pattern scaffolds them');
  const designed = builder.build(screen, [], {
    designs: ['frontend/public/mockups/hotels.html'],
  }).skills;
  assert.ok(!designed.includes('tpl-search-panel') && !designed.includes('tpl-date-range-field'));
  assert.ok(designed.includes('tpl-feature-page'), "the kind's own templates stay");
  assert.ok(designed.includes('fe-ui-patterns') && designed.includes('fe-design-system'));
  assert.ok(
    !designed.includes('screen-patterns'),
    "the designer's pattern skill is not the frontend's"
  );
});

test('QA of an API reads the defaults QA shares with the backend; a backend review reads no mockup rule (run-12)', () => {
  const builder = new ContextBuilder({
    factoryRoot: FACTORY_ROOT,
    stacks: ALL_STACKS,
    domain: 'booking',
    project: 'hotel-booking',
  });
  const backend = HOTEL_TASKS.find(candidate => candidate.role === AgentRole.BackendAgent)!;
  const frontend = HOTEL_TASKS.find(candidate => candidate.role === AgentRole.FrontendAgent)!;
  const qaOf = (verified: (typeof HOTEL_TASKS)[number]) => ({
    ...verified,
    role: AgentRole.QaAgent,
    kind: verified.role === AgentRole.BackendAgent ? 'API acceptance suite' : 'User journey',
  });
  const readDefaults = (verified: (typeof HOTEL_TASKS)[number]): string =>
    builder
      .build(qaOf(verified), [verified])
      .sources.find(source => source.ref === 'factory-defaults')?.content ?? '';
  const api = readDefaults(backend);
  const screens = readDefaults(frontend);
  assert.ok(api.includes('DEF-ACC-01') && screens.includes('DEF-ACC-01'), 'what both layers share');
  assert.ok(screens.includes('### DEF-FLD-10'), 'the submit button is checked on a screen');
  assert.ok(!api.includes('### DEF-FLD-10'), 'and is no part of an API test');
  assert.ok(api.length < screens.length);
  const reviewed = {
    taskId: backend.id,
    runId: 'R-1',
    status: 'completed',
    summary: '',
    changedFiles: [],
    acTrace: [],
    selfCheck: [],
  };
  const review = builder.buildReview(
    { task: backend, reviewed: reviewed as never },
    [],
    AgentRole.BackendReviewer
  );
  const defaults = review.sources.find(source => source.ref === 'factory-defaults')?.content ?? '';
  assert.ok(!defaults.includes('DEF-DS-07'), 'no mockup rule in a backend review');
});

test('the designer reads the frontend stack’s profile, so it may run the script that lists a library component’s parts', () => {
  const builder = new ContextBuilder({
    factoryRoot: FACTORY_ROOT,
    stacks: ALL_STACKS,
    domain: 'booking',
    project: 'hotel-booking',
  });
  const task = { ...HOTEL_TASKS[0]!, role: AgentRole.Designer, kind: 'Design system' };
  const stack = builder
    .build(task)
    .sources.find(source => source.ref === 'stacks/angular22-primeng-tailwind/stack.yaml');
  assert.ok(stack?.file?.endsWith('angular22-primeng-tailwind/stack.yaml'));
  const frontend = HOTEL_TASKS.find(candidate => candidate.role === AgentRole.FrontendAgent)!;
  const refs = builder.build(frontend).sources.filter(source => source.ref === stack?.ref);
  assert.equal(refs.length, 1, 'the frontend reads its own profile once');
});
