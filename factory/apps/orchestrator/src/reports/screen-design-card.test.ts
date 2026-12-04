// The approval card of a screen design (run-7): the mockups' screenshots to look at, where they
// open in the Product preview, and any text the Factory measured too faint on them.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  AgentRole,
  ApprovalGate,
  TaskState,
  type Task,
} from '../../../../packages/contracts/src/index.ts';
import { AgentStatus } from '../runtime/agent-values.ts';
import type { AgentResult } from '../runtime/provider.ts';
import { buildApprovalView } from './approval-view.ts';

const task = {
  id: 'D-03',
  title: 'Screen design: room offers',
  role: AgentRole.Designer,
  kind: 'Screen design',
  state: TaskState.Waiting,
  gate: ApprovalGate.ScreenDesign,
  acceptanceCriteria: [],
} as unknown as Task;

const result: AgentResult = {
  taskId: 'D-03',
  runId: 'R-D-03-1',
  status: AgentStatus.Completed,
  changedFiles: [{ path: 'frontend/public/mockups/room-offers.html' }],
  screenDesign: {
    file: 'docs/design/screens/room-offers.md',
    screens: ['room-offers'],
    mockups: [{ name: 'room-offers', path: '/mockups/room-offers.html' }],
  },
  mockupAudit: {
    shots: [
      {
        screen: 'room-offers',
        theme: 'light',
        width: 375,
        file: 'qa/reports/design/R-D-03-1/room-offers-light-375.png',
      },
    ],
    contrast: [
      {
        screen: 'room-offers',
        theme: 'light',
        width: 375,
        text: 'Забронювати',
        foreground: '#d6196f',
        background: '#cfcbc7',
        ratio: 2.61,
        required: 4.5,
      },
    ],
    errors: [],
  },
} as unknown as AgentResult;

test('screen design card: the owner sees the mockups, where they open and what reads too faint', () => {
  const view = buildApprovalView(task, result);
  assert.ok(view.files.includes('qa/reports/design/R-D-03-1/room-offers-light-375.png'));
  const labels = view.facts.map(fact => fact.label);
  assert.ok(labels.includes('Mockups — open in the Product preview'));
  const faint = view.facts.find(fact => fact.label.startsWith('Text too faint'));
  assert.match(faint?.items[0] ?? '', /"Забронювати" #d6196f on #cfcbc7 — 2\.61:1, needs 4\.5:1/);
  assert.match(view.decision, /send it back with what to change/);
});

test('screen design card: the mockups travel to the card to be opened live, and a mockup the Factory could not photograph says so (run-8)', () => {
  const view = buildApprovalView(task, {
    ...result,
    mockupAudit: {
      shots: [],
      contrast: [],
      errors: [
        'room-offers light 375px: the preview served the app, not /mockups/room-offers.html: its static files are older than the page (rebuild or restart the preview)',
      ],
    },
  } as unknown as AgentResult);
  assert.deepEqual(
    view.mockups,
    [
      { name: 'room-offers', path: '/mockups/room-offers.html' },
      { name: 'index', path: '/mockups/index.html' },
      { name: 'components', path: '/mockups/components.html' },
    ],
    "the task's screens, then the whole prototype and the design system"
  );
  const unseen = view.facts.find(fact => fact.label.startsWith('Not photographed'));
  assert.match(unseen?.items[0] ?? '', /served the app, not \/mockups\/room-offers\.html/);
});
