# QA-CQ — Code quality

[← QA-DEF](07-defects.md) · [Index](README.md)

Stack `qa-playwright` · 13 rules (12 auto, 1 review). Legend and terms: [Index](README.md#legend). Sources: Clean Code for TypeScript (labs42io), Google TypeScript Style Guide, eslint-plugin-sonarjs rules; added after run-3 (cases 44, 49–53).

### QA-CQ-01 · auto

Small, flat test code: block nesting at most 2, functions nested at most 2 inside a test (`test.describe` and `test` are the frame; a deeper callback becomes a named helper), no nested ternary, at most 3 parameters (an options object beyond), cyclomatic complexity at most 10. A test reads as arrange, act, assert.

### QA-CQ-02 · auto

A closed set of identifiers in test support (roles, states, paths) is a string `enum` (`export enum TestRole { Customer = 'customer', Admin = 'admin' }`), used by member. Never a string-literal union (`'customer' | 'admin'`), a tuple `as const` read as `(typeof X)[number]`, or an object `as const` that maps names to the same strings. A value the product answers with stays a literal in the assertion (`status: 'CONFIRMED'`): it is the expected data, not a set the suite owns.

- **Fixed (run-3 review, case 66):** the rule asked for a union tuple because the suites were type-checked with `erasableSyntaxOnly`; Playwright transforms enums, so the rule matches the frontend and the backend again.

### QA-CQ-03 · review

No duplication: the same request, sign-in or setup twice becomes one helper in `support/` or a page object, and a step that a helper or page object already does is called, not written out again (`readMe`, `changeHotel`, `signInThroughForm`); another task's AC is tested in its own spec, not again. The same check over several inputs — values, pages, widths, roles — is best one table with one test per row (``for (const row of ROWS) test(`… ${row.name}`, …)``), never a loop of checks inside one test (QA-STRUCT-03).

- **Severity:** a written-out step a helper does, a helper copied, another task tested again — `major`. Several tables or named tests that could be one table — `minor` at most: each test still names one behaviour and fails alone, and merging them changes nothing a defect would show.
- **Fixed (run-5 review):** three QA rounds (R-B-05-2, R-B-08-2, and a merge of loops) were spent only on merging tables; table-merging became `minor`, while a step written out next to its helper stays `major`.
- **Checks:** verbatim copies are QA-CQ-10 and repeated names, enums and texts QA-CQ-11; this rule is what they cannot see: the same request or check written twice in different words.

### QA-CQ-04 · auto

A skipped test verifies nothing: an AC that cannot be checked yet is reported `deferred` in the result (QA verification), never covered by `test.skip` or a test that waits for a variable the Factory does not give.

### QA-CQ-05 · auto

A name says what it holds: `page`, `booking`, `response`, `user`, never one letter, also in callbacks (`rows.map(row => …)`). The only one-letter names are `i` and `j` for an index, `x` and `y` for coordinates and `_` for a parameter that is not used.

### QA-CQ-06 · auto

A function is named after what it does, so its name starts with a verb: `buildStay`, `signIn`, `readApiUrl`, `listOfferIds` — never `stay`, `apiUrl`, `offerIds`. A test runner's `setup` and `teardown` keep their names.

- **Fixed (run-3, case 68):** `stay` → `buildStay`, `today` → `getToday`, `plusDays` → `addDays`.

### QA-CQ-07 · auto

No magic numbers in `support/` and page objects: a number there is a named constant or an enum member (`HttpStatus.Created`, `SHORT_ID_LENGTH`). A spec states the numbers it checks (`toBe(201)`, `total: '360.00'`): they are the expectation. Enforced by `@typescript-eslint/no-magic-numbers` on `support/**` and `e2e/**/*.page.ts`.

### QA-CQ-08 · auto

Encapsulation in support code and page objects: locators and helpers of a page object are `readonly`; a class's state is private and changed through its methods. No `public` keyword. Enforced by `checks` and ESLint (`explicit-member-accessibility: no-public`, `prefer-readonly`).

- **Fixed (run-3, case 61):** the locators of `stay-search.page.ts` were writable fields.

### QA-CQ-09 · auto

No unused exports: whatever a helper or page object exports, a spec or another helper uses. What only its own file uses is not exported; what nobody uses is deleted. A fixture a later journey will use carries `// TODO(<task id>): <what will use it>` right above it and passes until that task uses it; that task removes the TODO.

### QA-CQ-10 · auto

No copied code: one run of at least 75 tokens over 6 lines in two places of `api/`, `e2e/` or `support/` — in two files or twice in one — becomes one helper, a page object method or a table-driven loop. The threshold is higher than in the product layers because a test repeats its arrange steps on purpose.

### QA-CQ-11 · auto

One name, one definition: a name the suite exports is defined in one file (`test` and `expect`, extended per fixture file, aside); an enum never repeats the values of another enum; a sentence the suite sends or expects is written once, in `support/`.

### QA-CQ-12 · auto

A domain rule an assertion expects is named through the generated `RuleId` (`support/rule-id.ts`, from the domain's invariants.md, the same enum the backend throws with): `expect(problem.rule).toBe(RuleId.BkgInv001)`. A tag in the title stays text (`'B-02 AC-2: … @BKG-INV-001'`): the `domain-trace` gate reads it.

- **Why:** run-8: the rule ids were written by hand in the product and in the tests; a typo on either side reads as a defect of the other.

### QA-CQ-13 · auto

The checked part of QA-CQ-03: a spec never writes out a set-up request of test support (`/test/*`) that a helper of `support/` already makes — the same method and path (`POST /test/users` when `createUser` does it) — it calls the helper. A product request may be written out where the test needs the raw answer a helper would throw on (a 401); that stays QA-CQ-03, judged by the reviewer.

- **Why:** run-11: QA-CQ-03 came back 14 times from the paid QA review, most of them a helper's request written out again in a spec.

### QA-CQ-14 · auto

The checked part of QA-CQ-03 for names: a constant, function, class or type a spec or helper defines for itself (not exported) is not defined in another QA file too — `VALID_EMAIL`, `NIGHTS`, `UUID_PATTERN` or a `buildPasswordOfLength` copied into a second spec. It is defined once in `support/` and imported; a value that only shares the name gets a name of its own. Exported names defined twice are QA-CQ-11.

- **Why:** run-12: QA-CQ-03 came back 25 times from the paid QA review, most of them a constant or helper a second spec wrote again under the same name.

---

[← QA-DEF](07-defects.md) · [Index](README.md)
