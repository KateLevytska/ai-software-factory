// Each shared code-quality check against a pair (run-3 review, case 72): code it must reject, and
// similar code it must let pass — a check that also fires on the near miss blocks good work.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  identifierSets,
  impurities,
  literalUnions,
  mappingSwitches,
  nounNamedFunctions,
  publicState,
  shortTemplateNames,
  skippedTests,
  unguardedImages,
} from './code-quality.mjs';

const names = found => found.map(item => item.name);

test('identifierSets: a closed set of ids as an object; texts and mixed objects pass', () => {
  assert.deepEqual(
    names(identifierSets("export const ROLE = { admin: 'ADMIN', guest: 'GUEST' } as const;")),
    ['ROLE']
  );
  assert.deepEqual(
    identifierSets("export const ROLE_LABELS = { admin: 'ADMIN', guest: 'GUEST' } as const;"),
    []
  );
  assert.deepEqual(identifierSets('export const LIMITS = { nights: 30, guests: 4 } as const;'), []);
  assert.deepEqual(
    identifierSets("export const COPY = { title: 'Find a room', cta: 'Book now' } as const;"),
    []
  );
  assert.deepEqual(
    identifierSets("const ROLE = { admin: 'ADMIN', guest: 'GUEST' };"),
    [],
    'not exported, not as const'
  );
});

test('literalUnions: ids joined by | and a tuple read as (typeof X)[number]; keys, sentences and plain lists pass (case 66)', () => {
  assert.deepEqual(names(literalUnions("export type Role = 'CUSTOMER' | 'ADMIN';")), [
    'CUSTOMER | ADMIN',
  ]);
  assert.deepEqual(names(literalUnions('function act(kind: "start" | "stop"): void {}')), [
    'start | stop',
  ]);
  assert.deepEqual(
    names(
      literalUnions(
        "export const STATES = ['pending', 'paid'] as const;\nexport type State = (typeof STATES)[number];"
      )
    ),
    ['STATES']
  );
  assert.deepEqual(
    literalUnions("export type Note = Pick<Booking, 'id' | 'status'>;"),
    [],
    'keys of a type'
  );
  assert.deepEqual(
    literalUnions("type Rest = Omit<Booking, 'id' | 'status'>;"),
    [],
    'keys of a type'
  );
  assert.deepEqual(literalUnions("type Greeting = 'Good morning' | 'Good night';"), [], 'texts');
  assert.deepEqual(
    literalUnions("export const ORIGINS = ['a', 'b'] as const;"),
    [],
    'a list never read as a union'
  );
  assert.deepEqual(literalUnions("const ok = kind === 'a' || kind === 'b';"), [], 'comparisons');
  assert.deepEqual(literalUnions("// type Old = 'A' | 'B';"), [], 'comments');
});

test('publicState: public mutable fields and public writable signals; hidden, readonly and nested code pass (case 61)', () => {
  const source = [
    'export class CartState {',
    '  items = [];',
    '  readonly count = signal(0);',
    '  readonly total = computed(() => 1);',
    '  protected readonly open = signal(false);',
    '  private draft = signal(0);',
    '  #secret = 1;',
    '  readonly label = input<string>();',
    '  add(item) {',
    '    const copy = { items: [] };',
    '    this.items = [...this.items, item];',
    '  }',
    '}',
    'const plain = { items: [], count: signal(0) };',
  ].join('\n');
  assert.deepEqual(
    publicState(source).map(found => `${found.name}:${found.kind}`),
    ['items:mutable', 'count:signal']
  );
});

test('mappingSwitches: a switch that only returns values; one with logic passes', () => {
  const mapping = `function label(state) {
  switch (state) {
    case 'A': return 'Active';
    case 'B': return 'Blocked';
    default: return 'Other';
  }
}`;
  const logic = `function apply(state) {
  switch (state) {
    case 'A': start(); return 'started';
    case 'B': return 'Blocked';
  }
}`;
  const single = `switch (state) { case 'A': return 1; }`;
  assert.equal(mappingSwitches(mapping).length, 1);
  assert.deepEqual(mappingSwitches(logic), []);
  assert.deepEqual(mappingSwitches(single), [], 'one case is no mapping');
  assert.deepEqual(
    mappingSwitches(`// switch (x) { case 1: return 1; case 2: return 2; }`),
    [],
    'comments are not code'
  );
});

test('skippedTests: skip, only, fixme and x/f variants; ordinary tests and words pass', () => {
  assert.equal(
    skippedTests("it.skip('a', () => {});\nxit('b', () => {});\ntest.only('c', () => {});").length,
    3
  );
  assert.deepEqual(
    skippedTests("it('skips weekends', () => {});\nconst skip = 1;\n// it.skip('old')"),
    []
  );
});

test('shortTemplateNames: one-letter @let, @for and as; i and long names pass', () => {
  const bad = '@let c = card();\n@for (t of tasks(); track t.id) {}\n@if (user(); as u) {}';
  const good =
    '@let card = card();\n@for (task of tasks(); track task.id; let i = $index) {}\n@if (user(); as user) {}';
  assert.deepEqual(names(shortTemplateNames(bad)), ['c', 't', 'u']);
  assert.deepEqual(shortTemplateNames(good), []);
});

test('impurities: the clock, randomness, module state; a clock passed in passes', () => {
  const bad = 'let issued = 0;\nexport const code = () => `${Date.now()}-${Math.random()}`;';
  const good =
    'export const code = (now: Date, seed: number): string => `${now.getTime()}-${seed}`;\nconst LIMIT = 3;\nexport const parse = (iso: string): Date => new Date(iso);';
  assert.deepEqual(
    impurities(bad).map(found => found.what),
    [
      'keeps module state (module-level let)',
      'reads the clock (Date.now())',
      'reads randomness (Math.random())',
    ]
  );
  assert.deepEqual(impurities(good), []);
  assert.deepEqual(
    impurities('// Date.now() is read by the caller\nexport const id = 1;'),
    [],
    'comments are not code'
  );
});

test('nounNamedFunctions: functions named after a thing; verbs, hooks and values pass', () => {
  const bad = `export function reviewerFor(task) {}
const commandsOf = (text: string) => text;
class Board {
  status(): string {
    return 'ok';
  }
}`;
  const good = `export function findReviewer(task) {}
const listCommands = (text: string) => text;
const isReady = () => true;
const toTask = item => item;
class Board {
  readonly status = computed(() => 'ok');
  ngOnInit(): void {}
  protected onSubmit(): void {}
  describeStatus(): string {
    if (ready) {
      return 'ok';
    }
    return 'no';
  }
}
export async function up(db) {}`;
  assert.deepEqual(names(nounNamedFunctions(bad)), ['reviewerFor', 'commandsOf', 'status']);
  assert.deepEqual(nounNamedFunctions(good), []);
});

test('unguardedImages: an image without @if or (error); one inside @if that hides itself passes', () => {
  const bad =
    '<a routerLink="/">\n  <img ngSrc="brand/logo.svg" width="180" height="32" alt="Logo" />\n</a>';
  const noHide =
    '@if (logo(); as logo) {\n  <img [ngSrc]="logo" width="180" height="32" alt="Logo" />\n}';
  const inElse =
    '@if (loading()) { <p>…</p> } @else {\n  <img [ngSrc]="logo()" (error)="hideLogo()" alt="Logo" />\n}';
  const good =
    '@if (logo(); as logo) {\n  <img [ngSrc]="logo" width="180" height="32" alt="Logo" (error)="hideLogo()" />\n}';
  const inList =
    '@for (asset of items(); track asset.name) {\n  @if (asset.shown; as src) {\n    <img [ngSrc]="src" alt="" (error)="hide(src)" />\n  }\n}';
  assert.deepEqual(
    unguardedImages(bad).map(found => [found.guarded, found.hides]),
    [[false, false]]
  );
  assert.deepEqual(
    unguardedImages(noHide).map(found => [found.guarded, found.hides]),
    [[true, false]]
  );
  assert.deepEqual(
    unguardedImages(inElse).map(found => [found.guarded, found.hides]),
    [[false, true]]
  );
  assert.deepEqual(unguardedImages(good), []);
  assert.deepEqual(unguardedImages(inList), []);
  assert.deepEqual(
    unguardedImages('<p>{{ "<img>" }}</p>\n<!-- <img src="x"> -->'),
    [],
    'text and comments are not images'
  );
});

test('unusedExports: a value export no other file mentions; tests and templates count as use, types are free (run-4)', async () => {
  const { unusedExports } = await import('./code-quality.mjs');
  const files = {
    'room.util.ts': [
      'export function formatRoom() {}',
      'export const ROOM_LIMIT = 4;',
      'export function orphan() {}',
      '// orphanInComment is only a comment',
      'export interface RoomView { id: string }',
      'export type UnusedShape = { id: string };',
      'const helper = 1;',
      'export { helper as renamedHelper };',
      'export default function main() {}',
    ].join('\n'),
    'room.util.spec.ts': "import { formatRoom } from './room.util';",
    'page.ts': "import { RoomView } from './room.util';\n// orphan mentioned only in a comment",
    'page.html': '{{ ROOM_LIMIT }}',
  };
  const found = unusedExports({
    checked: ['room.util.ts'],
    users: Object.keys(files),
    read: file => files[file],
  });
  assert.deepEqual(
    found.map(entry => `${entry.name}:${entry.line}`),
    ['orphan:3', 'renamedHelper:8']
  );
});

test('unusedExports: a TODO with a task id keeps an export for that task, and is reported once it is used (run-4)', async () => {
  const { unusedExports, ExportProblem } = await import('./code-quality.mjs');
  const files = {
    'booking.service.ts': [
      '// TODO(F-03): the booking list reads it',
      'export const PAGE_SIZE = 20;',
      '/**',
      ' * Cancels a booking.',
      ' * TODO(B-07): the cancel endpoint calls it',
      ' */',
      '@Service()',
      'export class BookingCanceller {}',
      'export function listBookings() {} // TODO(F-04)',
      '// TODO: no task id keeps nothing',
      'export function orphan() {}',
      '// TODO(F-05): used already',
      'export function formatBooking() {}',
    ].join('\n'),
    'booking-list.ts': "import { formatBooking } from './booking.service';",
  };
  const found = unusedExports({
    checked: ['booking.service.ts'],
    users: Object.keys(files),
    read: file => files[file],
  });
  assert.deepEqual(
    found.map(entry => `${entry.name}:${entry.problem}`),
    [`orphan:${ExportProblem.Unused}`, `formatBooking:${ExportProblem.StaleTodo}`]
  );
  assert.equal(found[1].plannedFor, 'F-05');
});

test('nounNamedFunctions: a function named after its framework role is exempt when the stack names the role (run-4)', async () => {
  const { nounNamedFunctions } = await import('./code-quality.mjs');
  const source = [
    'export const authGuard: CanActivateFn = () => true;',
    'export function roleGuard(role: Role): CanActivateFn { return () => true; }',
    'export const errorInterceptor: HttpInterceptorFn = (request, next) => next(request);',
    'export function interceptor() {}',
    'export function reviewerFor() {}',
  ].join('\n');
  const angular = { roleSuffixes: ['Guard', 'Interceptor', 'Resolver', 'Matcher'] };
  assert.deepEqual(
    nounNamedFunctions(source, angular).map(found => found.name),
    ['interceptor', 'reviewerFor']
  );
  assert.ok(
    nounNamedFunctions(source).some(found => found.name === 'roleGuard'),
    'other stacks name no roles'
  );
});
