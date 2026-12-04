// Each duplication check against a pair: code it must reject, and similar code it must let pass —
// a check that also fires on the near miss blocks good work (run-3 review, case 72).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  RepeatKind,
  SourceKind,
  describeCopy,
  describeRepeat,
  findCopies,
  findRepeatedDefinitions,
  tokenize,
} from './duplication.mjs';

const ADD_DAYS = `export function addDays(date: string, days: number): string {
  const day = new Date(\`\${date}T00:00:00Z\`);
  day.setUTCDate(day.getUTCDate() + days);
  return day.toISOString().slice(0, ISO_DATE_LENGTH);
}
`;
const COUNT_NIGHTS = `export function countNights(checkIn: string, checkOut: string): number {
  const start = Date.parse(\`\${checkIn}T00:00:00Z\`);
  return Math.round((Date.parse(\`\${checkOut}T00:00:00Z\`) - start) / MS_PER_DAY);
}
`;
const FIELD_ERRORS = `<div class="flex flex-col gap-1 text-body-sm text-danger" role="alert">
  @for (error of clientErrors(); track error) {
    <p class="m-0">{{ error }}</p>
  }
  @if (serverError(); as message) {
    <p class="m-0 font-medium">{{ message }}</p>
  }
</div>
`;

const readFrom = files => file => files[file];
const script = file => ({ file, kind: SourceKind.Script });
const template = file => ({ file, kind: SourceKind.Template });

test('tokenize: comments and import lines are not tokens; lines are kept', () => {
  const tokens = tokenize("import { a } from './a';\n// note\nconst b = a;\n", SourceKind.Script);
  assert.deepEqual(
    tokens.map(token => token.text),
    ['const', 'b', '=', 'a', ';']
  );
  assert.equal(tokens[0].line, 3);
});

test('findCopies: a helper copied into another feature is reported on both files', () => {
  const files = {
    'src/features/hotels/service.ts': `import { x } from 'y';\n${ADD_DAYS}`,
    'src/features/offers/service.ts': `const LIMIT = 3;\n\n${ADD_DAYS}`,
  };
  const found = findCopies({ sources: Object.keys(files).map(script), read: readFrom(files) });
  assert.deepEqual(
    found.map(copy => [copy.file, copy.lines.from, copy.copyOf.file]),
    [
      ['src/features/hotels/service.ts', 2, 'src/features/offers/service.ts'],
      ['src/features/offers/service.ts', 3, 'src/features/hotels/service.ts'],
    ]
  );
});

test('findCopies: two different helpers of the same shape and a short repeated call pass', () => {
  const files = {
    'src/core/dates.ts': ADD_DAYS,
    'src/core/nights.ts': COUNT_NIGHTS,
    'src/features/a.ts': 'await bookings.create(buildStay(hotel.today, 1, 2), 2);\n',
    'src/features/b.ts': 'await bookings.create(buildStay(hotel.today, 1, 2), 2);\n',
  };
  assert.deepEqual(
    findCopies({ sources: Object.keys(files).map(script), read: readFrom(files) }),
    []
  );
});

test('findCopies: the same markup block in two templates; one use of it passes', () => {
  const copied = {
    'feature/sign-in/sign-in-form.html': `<form>\n${FIELD_ERRORS}</form>\n`,
    'feature/password/password-form.html': `<section>\n<h1>Пароль</h1>\n${FIELD_ERRORS}</section>\n`,
  };
  const found = findCopies({ sources: Object.keys(copied).map(template), read: readFrom(copied) });
  assert.equal(found.length, 2);
  const single = {
    'shared/ui/field-messages.html': FIELD_ERRORS,
    'feature/a.html': '<app-field-messages />\n',
  };
  assert.deepEqual(
    findCopies({ sources: Object.keys(single).map(template), read: readFrom(single) }),
    []
  );
});

test('findCopies: a stack may raise the threshold (QA arrange steps)', () => {
  const files = { 'api/a.spec.ts': ADD_DAYS, 'api/b.spec.ts': ADD_DAYS };
  const strict = { [SourceKind.Script]: { minTokens: 200, minLines: 6, minNames: 15 } };
  assert.deepEqual(
    findCopies({
      sources: Object.keys(files).map(script),
      read: readFrom(files),
      thresholds: strict,
    }),
    []
  );
});

test('findRepeatedDefinitions: one name in two features, one enum under two names, one message twice', () => {
  const files = {
    'src/features/auth/repository.ts': 'export type Executor = Kysely<Database>;\n',
    'src/features/rooms/repository.ts': 'export type Executor = Kysely<Database>;\n',
    'src/core/security.ts': "export enum Role { Customer = 'CUSTOMER', Admin = 'ADMIN' }\n",
    'src/core/db-schema.ts': "export enum UserRole { Admin = 'ADMIN', Customer = 'CUSTOMER' }\n",
    'src/features/offers/service.ts':
      "throw new InvalidInput('checkOut', 'Виїзд має бути пізніше за заїзд.');\n",
    'src/features/support/service.ts':
      "throw new InvalidInput('checkOut', 'Виїзд має бути пізніше за заїзд.');\n",
  };
  const found = findRepeatedDefinitions({ checked: Object.keys(files), read: readFrom(files) });
  assert.deepEqual(
    found.map(repeat => [repeat.kind, repeat.file, repeat.name]),
    [
      [RepeatKind.EnumValues, 'src/core/db-schema.ts', 'UserRole'],
      [RepeatKind.EnumValues, 'src/core/security.ts', 'Role'],
      [RepeatKind.Name, 'src/features/auth/repository.ts', 'Executor'],
      [RepeatKind.Text, 'src/features/offers/service.ts', 'Виїзд має бути пізніше за заїзд.'],
      [RepeatKind.Name, 'src/features/rooms/repository.ts', 'Executor'],
      [RepeatKind.Text, 'src/features/support/service.ts', 'Виїзд має бути пізніше за заїзд.'],
    ]
  );
});

test('findRepeatedDefinitions: one feature layering a name, framework names, keys and one-word texts pass', () => {
  const files = {
    'src/features/rooms/service.ts': "export function listRooms() {}\nconst KEY = 'room-type';\n",
    'src/features/rooms/repository.ts':
      "export function listRooms() {}\nconst KEY = 'room-type';\n",
    'migrations/0001.ts': 'export async function up() {}\nexport async function down() {}\n',
    'migrations/0002.ts': 'export async function up() {}\nexport async function down() {}\n',
    'src/features/hotels/schemas.ts':
      'export const HotelParams = Type.Object({});\nexport type HotelParams = Static<typeof HotelParams>;\n',
  };
  const homeOf = file => /^src\/features\/[^/]+\//.exec(file)?.[0] ?? null;
  assert.deepEqual(
    findRepeatedDefinitions({
      checked: Object.keys(files),
      read: readFrom(files),
      ignoredNames: ['up', 'down'],
      homeOf,
    }),
    []
  );
});

test('findRepeatedDefinitions: a short label in two texts files is reported, class lists and keys never (run-8)', () => {
  const files = {
    'feature/profile/models/profile.constants.ts':
      "export const PROFILE_TEXT = { retry: 'Спробувати ще раз', look: 'flex gap-2', key: 'retry' };\n",
    'feature/reception/models/reception.constants.ts':
      "export const RECEPTION_TEXT = { retry: 'Спробувати ще раз', look: 'flex gap-2', key: 'retry' };\n",
  };
  const found = findRepeatedDefinitions({ checked: Object.keys(files), read: readFrom(files) });
  assert.deepEqual(
    found
      .filter(repeat => repeat.kind === RepeatKind.Text)
      .map(repeat => [repeat.file, repeat.name]),
    [
      ['feature/profile/models/profile.constants.ts', 'Спробувати ще раз'],
      ['feature/reception/models/reception.constants.ts', 'Спробувати ще раз'],
    ]
  );
});

test('findRepeatedDefinitions: a copy of a generated enum is reported, the generated file never', () => {
  const files = {
    'shared/api/generated/api-models.ts':
      "export enum Role { Customer = 'CUSTOMER', Admin = 'ADMIN' }\n",
    'core/auth/user-role.enum.ts':
      "export enum UserRole { Customer = 'CUSTOMER', Admin = 'ADMIN' }\n",
  };
  const found = findRepeatedDefinitions({
    checked: ['core/auth/user-role.enum.ts'],
    known: ['shared/api/generated/api-models.ts'],
    read: readFrom(files),
  });
  assert.deepEqual(
    found.map(repeat => [repeat.file, repeat.others]),
    [['core/auth/user-role.enum.ts', ['shared/api/generated/api-models.ts:1 (Role)']]]
  );
});

test('describeCopy and describeRepeat say where the other copy is and where shared code goes', () => {
  const copy = {
    file: 'a.ts',
    lines: { from: 2, to: 7 },
    copyOf: { file: 'b.ts', lines: { from: 10, to: 15 } },
    tokens: 44,
  };
  assert.equal(
    describeCopy(copy, { rule: 'BE-CQ-15', home: 'src/core/' }),
    'lines 2-7 repeat b.ts:10-15 (44 tokens): keep one copy — src/core/ — and use it in both places (BE-CQ-15)'
  );
  const repeat = { kind: RepeatKind.Name, name: 'Executor', others: ['b.ts:5'] };
  assert.equal(
    describeRepeat(repeat, { rule: 'BE-CQ-16', home: 'src/core/' }),
    'Executor is also defined in b.ts:5: define it once and import it — src/core/ (BE-CQ-16)'
  );
});
