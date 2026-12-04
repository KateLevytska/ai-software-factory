// The brand's values have one home, product.variables.yaml: what the owner approves at the gate brand
// is written there (the brand task and every brand change), and the console and the agents' prompts
// read the product's name from there (run-12).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  AgentRole,
  ApprovalGate,
  BrandCorners,
  BrandFieldLabels,
  HumanDecisionKind,
  TaskState,
  type NewTaskRequest,
} from '../../../../packages/contracts/src/index.ts';
import { BaselineSource, createFactory, type FactoryOptions } from '../factory.ts';
import { HOTEL_SCENARIOS } from '../seed/hotel-booking.ts';
import type { ApprovedBrand } from '../variables/product-variables-sync.ts';
import { HarmonyScheme } from '../../../../packages/contracts/src/colour.ts';
import { FONTS_DECISION_ID, LOOK_DECISION_ID } from './brand-decisions.ts';

type Factory = ReturnType<typeof createFactory>;

const BRAND_CHANGE: NewTaskRequest = {
  title: 'A brighter primary',
  description: 'The owner finds the primary too dark on the header.',
  role: AgentRole.Designer,
  kind: 'Brand change',
  gate: ApprovalGate.Brand,
  acceptanceCriteria: ['The primary reads brighter on the header'],
};
const MAX_ROUNDS = 10;

/** Runs until the task waits for its gate (or the rounds end). */
async function runUntilWaiting(factory: Factory, taskId: string): Promise<void> {
  factory.orchestrator.start();
  for (let round = 0; round < MAX_ROUNDS; round++) {
    await factory.orchestrator.waitUntilIdle();
    if (factory.store.findTask(taskId)?.state === TaskState.Waiting) return;
  }
}

/** The id the brand change gets in a project seeded so: the next free designer id. */
function findBrandChangeId(options: FactoryOptions): string {
  return createFactory(options).orchestrator.createTask(BRAND_CHANGE).id;
}

test("a brand change's approval writes the brand into product.variables.yaml, the owner's later rename included", async () => {
  const recorded: ApprovedBrand[] = [];
  const productVariables = {
    refresh: async () => null,
    recordBrand: async (brand: ApprovedBrand) => {
      recorded.push(brand);
      return null;
    },
  };
  const options: FactoryOptions = {
    baseline: BaselineSource.Approved,
    agents: [AgentRole.Designer],
  };
  const changeId = findBrandChangeId(options);
  const factory = createFactory({
    ...options,
    productVariables,
    scenarios: { [changeId]: HOTEL_SCENARIOS['D-01']! },
  });
  const change = factory.orchestrator.createTask(BRAND_CHANGE);
  assert.equal(change.id, changeId);
  await runUntilWaiting(factory, change.id);
  assert.equal(factory.store.findTask(change.id)?.state, TaskState.Waiting, 'at the gate brand');
  factory.orchestrator.decide(change.id, {
    kind: HumanDecisionKind.Approve,
    brand: { name: 'Nova Stay' },
  });
  assert.equal(recorded.length, 0, 'a rename goes back to the designer first');
  const correction = factory.store
    .listEventsOfTasks(change.id)
    .map(event => JSON.stringify(event.data))
    .find(data => data.includes('renamed the product'));
  assert.match(correction ?? '', /- name: Nova Stay/, 'the brand to keep names the product too');
  await runUntilWaiting(factory, change.id);
  factory.orchestrator.decide(change.id, { kind: HumanDecisionKind.Approve });
  assert.equal(factory.store.findTask(change.id)?.state, TaskState.Done);
  assert.equal(recorded.length, 1, 'the approval writes the brand, as the brand task’s does');
  assert.equal(
    recorded[0]?.name,
    'Nova Stay',
    'her rename, though the designer returned the old name'
  );
  assert.equal(recorded[0]?.logo, HOTEL_SCENARIOS['D-01']!.brand!.logo);
  assert.equal(
    factory.orchestrator.parts.backlog.readUpstream().productName,
    'Nova Stay',
    'without a product repository the prompts take the approved brand as she chose it'
  );
});

test("the product's name comes from product.variables.yaml: the console shows it and the prompts carry it", () => {
  const repo = mkdtempSync(join(tmpdir(), 'product-name-'));
  try {
    const factory = createFactory({ repositoryRoot: repo, baseline: BaselineSource.Approved });
    assert.equal(
      factory.orchestrator.buildSnapshot().project.name,
      'hotel-booking',
      'the project id until the repository names the product'
    );
    writeFileSync(
      join(repo, 'product.variables.yaml'),
      'version: 1\nidentity:\n  name: Nova Stay\n'
    );
    assert.equal(
      factory.orchestrator.buildSnapshot().project.name,
      'Nova Stay',
      'a rename on the brand card shows at once'
    );
    assert.equal(factory.orchestrator.parts.backlog.readUpstream().productName, 'Nova Stay');
  } finally {
    rmSync(repo, { recursive: true, force: true });
  }
});

/** A factory whose brand change waits at its gate, and the brands its approvals record. */
async function createWaitingBrandChange(): Promise<{
  factory: Factory;
  changeId: string;
  recorded: ApprovedBrand[];
}> {
  const recorded: ApprovedBrand[] = [];
  const productVariables = {
    refresh: async () => null,
    recordBrand: async (brand: ApprovedBrand) => {
      recorded.push(brand);
      return null;
    },
  };
  const options: FactoryOptions = {
    baseline: BaselineSource.Approved,
    agents: [AgentRole.Designer],
  };
  const changeId = findBrandChangeId(options);
  const factory = createFactory({
    ...options,
    productVariables,
    scenarios: { [changeId]: HOTEL_SCENARIOS['D-01']! },
  });
  factory.orchestrator.createTask(BRAND_CHANGE);
  await runUntilWaiting(factory, changeId);
  return { factory, changeId, recorded };
}

test("the owner's fonts on the brand card are a binding decision, written into product.variables.yaml and kept over a rework (DEF-DS-08)", async () => {
  const { factory, changeId, recorded } = await createWaitingBrandChange();
  const choice = factory.orchestrator.describeApproval(changeId).fontChoice;
  assert.ok(
    choice?.options.some(option => option.family === 'Lora'),
    "the card offers the Factory's list"
  );
  assert.match(choice?.stylesheet ?? '', /^https:\/\/fonts\.googleapis\.com\/css2\?family=/);
  factory.orchestrator.decide(changeId, {
    kind: HumanDecisionKind.Approve,
    brand: { name: 'Nova Stay', fonts: { heading: 'lora', body: 'Inter' } },
  });
  const decision = factory.store
    .listDecisions()
    .find(saved => saved.questionId === FONTS_DECISION_ID);
  assert.match(
    decision?.answer ?? '',
    /^heading Lora, body Inter \(the product owner changed them from Montserrat \/ Inter\)/
  );
  const correction = factory.store
    .listEventsOfTasks(changeId)
    .map(event => JSON.stringify(event.data))
    .find(data => data.includes('renamed the product'));
  assert.match(
    correction ?? '',
    /- fonts: heading Lora, body Inter/,
    'the brand to keep names her fonts'
  );
  await runUntilWaiting(factory, changeId);
  factory.orchestrator.decide(changeId, { kind: HumanDecisionKind.Approve });
  assert.equal(recorded.length, 1);
  assert.deepEqual(
    recorded[0]?.fonts,
    { heading: 'Lora', body: 'Inter' },
    'her fonts, as the list names them, though the designer returned the old ones'
  );
});

test('a font outside the list is refused on the card, and nothing is recorded', async () => {
  const { factory, changeId, recorded } = await createWaitingBrandChange();
  assert.throws(
    () =>
      factory.orchestrator.decide(changeId, {
        kind: HumanDecisionKind.Approve,
        brand: { fonts: { heading: 'Comic Sans MS', body: 'Inter' } },
      }),
    /a font must be a family of the Factory's font list, got Comic Sans MS/
  );
  assert.equal(factory.store.findTask(changeId)?.state, TaskState.Waiting);
  assert.equal(recorded.length, 0);
  factory.orchestrator.decide(changeId, {
    kind: HumanDecisionKind.Approve,
    brand: { fonts: { heading: 'Playfair Display', body: 'Inter' } },
  });
  assert.equal(factory.store.findTask(changeId)?.state, TaskState.Done, 'fonts need no rework');
  assert.deepEqual(recorded[0]?.fonts, { heading: 'Playfair Display', body: 'Inter' });
});

/** The designer's colour of the seed's brand (D-01), and the one the owner puts in its place. */
const DESIGNERS_PRIMARY = HOTEL_SCENARIOS['D-01']!.brand!.palette['primary'];
const OWNERS_PRIMARY = '#e0e000';
const OWNERS_LOOK = {
  corners: BrandCorners.Square,
  backdropBlurPx: 4,
  fieldLabels: BrandFieldLabels.Hidden,
};

test('her colours, scheme and look hold over a rework that turns them back: the card shows them and the approval writes them', async () => {
  const { factory, changeId, recorded } = await createWaitingBrandChange();
  factory.orchestrator.decide(changeId, {
    kind: HumanDecisionKind.Approve,
    brand: {
      name: 'Nova Stay',
      palette: { primary: OWNERS_PRIMARY },
      scheme: HarmonyScheme.Triadic,
      look: OWNERS_LOOK,
    },
  });
  assert.ok(
    factory.store.listDecisions().some(saved => saved.questionId === LOOK_DECISION_ID),
    'her look is a binding decision too'
  );
  await runUntilWaiting(factory, changeId);
  const returned = factory.store.findLatestResult(changeId)?.brand;
  assert.equal(
    returned?.palette['primary'],
    DESIGNERS_PRIMARY,
    'the rework returned the old colour'
  );
  const card = factory.orchestrator.describeApproval(changeId);
  const brand = card.brand!;
  assert.equal(brand.palette['primary'], OWNERS_PRIMARY, 'the card shows her colour');
  assert.equal(brand.harmony?.scheme, HarmonyScheme.Triadic, 'and her scheme');
  assert.deepEqual(card.brandLook, OWNERS_LOOK, 'and her look');
  assert.equal(brand.name, 'Nova Stay');
  factory.orchestrator.decide(changeId, { kind: HumanDecisionKind.Approve });
  assert.equal(factory.store.findTask(changeId)?.state, TaskState.Done);
  assert.equal(recorded.length, 1);
  assert.equal(
    recorded[0]?.palette['primary'],
    OWNERS_PRIMARY,
    'the approval writes what the card showed'
  );
  assert.equal(recorded[0]?.scheme, HarmonyScheme.Triadic);
  assert.deepEqual(recorded[0]?.look, OWNERS_LOOK);
});

test("she sets the designer's colour back after changing it: a decision of its own, the later one wins", async () => {
  const { factory, changeId, recorded } = await createWaitingBrandChange();
  factory.orchestrator.decide(changeId, {
    kind: HumanDecisionKind.Approve,
    brand: { name: 'Nova Stay', palette: { primary: OWNERS_PRIMARY } },
  });
  await runUntilWaiting(factory, changeId);
  factory.orchestrator.decide(changeId, {
    kind: HumanDecisionKind.Approve,
    brand: { palette: { primary: DESIGNERS_PRIMARY! } },
  });
  const colours = factory.store
    .listDecisions()
    .filter(saved => saved.questionId === 'BRAND-primary')
    .map(saved => saved.answer);
  assert.equal(
    colours.length,
    2,
    'the designer’s value back differs from the card: no "no change"'
  );
  assert.match(
    colours[1] ?? '',
    new RegExp(`^${DESIGNERS_PRIMARY} \\(the product owner changed it from ${OWNERS_PRIMARY}\\)`)
  );
  assert.equal(factory.store.findTask(changeId)?.state, TaskState.Done);
  assert.equal(recorded[0]?.palette['primary'], DESIGNERS_PRIMARY);
  assert.equal(
    factory.orchestrator.describeApproval(changeId).brand?.palette['primary'],
    DESIGNERS_PRIMARY,
    'the card reads the later decision too'
  );
});
