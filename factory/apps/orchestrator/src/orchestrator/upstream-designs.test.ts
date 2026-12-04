import { test } from 'node:test';
import assert from 'node:assert/strict';
import { AgentRole, type Task } from '../../../../packages/contracts/src/index.ts';
import { HOTEL_TASKS } from '../seed/hotel-booking.ts';
import type { AgentResult } from '../runtime/provider.ts';
import { listUpstreamDesigns, listVerifiedDesigns, type DesignSource } from './upstream-designs.ts';

const base = HOTEL_TASKS[0]!;
const makeTask = (
  id: string,
  shape: { role: AgentRole; kind: string },
  dependsOn: string[] = []
): Task => ({ ...base, id, ...shape, dependsOn });
const designResult = (file: string, mockups: string[]): AgentResult =>
  ({
    taskId: 'x',
    runId: 'x',
    status: 'completed',
    summary: '',
    changedFiles: [],
    acTrace: [],
    selfCheck: [],
    screenDesign: { file, screens: [], mockups: mockups.map(path => ({ path })) },
  }) as unknown as AgentResult;

// The run-12 shape: the design system, two screen designs in a chain, the build waiting for the
// last one, and two screens each naming its own design and the build.
const system = makeTask('D-02', { role: AgentRole.Designer, kind: 'Design system' });
const login = makeTask('D-03', { role: AgentRole.Designer, kind: 'Screen design' }, ['D-02']);
const hotels = makeTask('D-05', { role: AgentRole.Designer, kind: 'Screen design' }, ['D-03']);
const build = makeTask('F-06', { role: AgentRole.FrontendAgent, kind: 'Design system build' }, [
  'D-05',
]);
const hotelList = makeTask('F-13', { role: AgentRole.FrontendAgent, kind: 'New routed screen' }, [
  'D-05',
  'F-06',
]);
const signIn = makeTask('F-09', { role: AgentRole.FrontendAgent, kind: 'Form' }, ['D-03', 'F-06']);
const endpoint = makeTask('B-13', { role: AgentRole.BackendAgent, kind: 'Read endpoint' });
const results: Record<string, AgentResult> = {
  'D-02': designResult('docs/design/components.md', [
    '/mockups/components.html',
    '/mockups/index.html',
  ]),
  'D-03': designResult('docs/design/screens/login.md', ['/mockups/login.html']),
  'D-05': designResult('docs/design/screens/hotels.md', ['/mockups/hotels.html']),
};
const source: DesignSource = {
  tasks: [system, login, hotels, build, hotelList, signIn, endpoint],
  findLatestResult: id => results[id],
};

test('a screen reads its own screen design and the design system, not the screens reached through the build (run-12, F-13)', () => {
  assert.deepEqual(listUpstreamDesigns(hotelList, source), [
    'docs/design/components.md',
    'frontend/public/mockups/components.html',
    'docs/design/screens/hotels.md',
    'frontend/public/mockups/hotels.html',
  ]);
});

test('a design system build reads the design system alone', () => {
  assert.deepEqual(listUpstreamDesigns(build, source), [
    'docs/design/components.md',
    'frontend/public/mockups/components.html',
  ]);
});

test('QA reads the designs of the screens it verifies; an API verification reads none (run-12)', () => {
  assert.deepEqual(listVerifiedDesigns([endpoint], source), []);
  const designs = listVerifiedDesigns([signIn], source);
  assert.ok(designs.includes('frontend/public/mockups/login.html'));
  assert.ok(!designs.includes('frontend/public/mockups/hotels.html'));
});
