import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FACTORY_ROOT } from '../factory.ts';
import { GateOutcome } from '../../../../packages/contracts/src/index.ts';
import { checkQuestionScope, findDecidingEntry, readDefaultsCatalog } from './consistency-gates.ts';

const catalog = readDefaultsCatalog(FACTORY_ROOT);

/** Questions agents asked the owner in run 5, with the entry that answers each, or null. */
const RUN_5_QUESTIONS: readonly [string, string | null][] = [
  [
    "How long must a password be, both when a customer registers and when an admin sets a receptionist's first password?",
    'DEF-ACC-02',
  ],
  [
    "Which phone numbers does the customer's account page accept? The phone is optional.",
    'DEF-ACC-10',
  ],
  [
    'How does a customer prove that the e-mail they register with is theirs, and how do they sign in?',
    'DEF-ACC-07',
  ],
  [
    "A receptionist 'changes the bookings of their hotel'. What exactly may they change in a booking?",
    null,
  ],
  ['In which currency are room prices set and shown?', null],
  [
    'When an admin creates a receptionist account, how does the receptionist get their password?',
    null,
  ],
];

test('factory defaults: the catalogue lists entries with keywords', () => {
  assert.ok(catalog.length >= 20);
  assert.ok(
    catalog.every(entry => entry.keywords.length > 0),
    'every entry has keywords'
  );
  assert.equal(new Set(catalog.map(entry => entry.id)).size, catalog.length);
});

/**
 * Questions of run-7 and run-8: a look the Factory decided is never asked; who does what with the
 * data shown on such a screen is the owner's (run-8: A-01 asked who enters a new staff member's
 * name and was sent back by DEF-UI-09 because the question said "staff table").
 */
const RUN_8_QUESTIONS: readonly [string, string | null][] = [
  [
    "When an admin adds a receptionist or another admin on the Staff page, the specification asks only for the e-mail, the role and the hotel. The staff table and the front desk greeting show the person's name. Who enters the first and last name of a new staff member?",
    null,
  ],
  [
    "In the hotels report for a period, which bookings count toward 'bookings created', 'nights' and 'revenue'? The report table shows them per hotel.",
    null,
  ],
  ['Which events should appear in the notification bell and be sent by e-mail?', null],
  ['May an admin toggle whether a hotel is visible in the search?', null],
  ['Should the password field have a show and hide password toggle?', 'DEF-FLD-03'],
  ['What columns does the staff table have, and does it allow bulk actions on staff?', 'DEF-UI-09'],
];

test("question-scope: a decided look is not asked, but who does what with its data is the owner's (run-8)", () => {
  for (const [question, expected] of RUN_8_QUESTIONS)
    assert.equal(findDecidingEntry(question, catalog)?.id ?? null, expected, question);
});

test('question-scope: technical questions of run 5 are answered by the catalogue, business ones are not', () => {
  for (const [question, expected] of RUN_5_QUESTIONS)
    assert.equal(findDecidingEntry(question, catalog)?.id ?? null, expected, question);
});

test('question-scope: a result that asks about a default fails and names the entry', () => {
  const verdict = checkQuestionScope(
    {
      questions: [
        { id: 'Q-1', text: 'What is the format of the e-mail on the sign-in page?' },
        { id: 'Q-3', text: 'Which regex should the phone field use?' },
        { id: 'Q-2', text: 'May a customer cancel a booking?' },
      ],
    },
    catalog
  );
  assert.equal(verdict.outcome, GateOutcome.Fail);
  assert.match(verdict.detail, /Q-1 is decided already: DEF-ACC-01/);
  assert.match(verdict.detail, /Q-3 is decided already: DEF-ACC-10/);
  assert.doesNotMatch(verdict.detail, /Q-2/);
});

test('question-scope: a keyword matches whole words only', () => {
  assert.equal(findDecidingEntry('Should guests see a hashtag of the hotel?', catalog), null);
});
