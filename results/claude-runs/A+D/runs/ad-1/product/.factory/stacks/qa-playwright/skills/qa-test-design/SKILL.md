---
name: qa-test-design
description: Explains how the QA Agent turns acceptance criteria and domain scenarios into black-box test cases - one test per behaviour, boundaries, invalid input, roles and races - and how it splits them between API and browser tests. Use before writing any QA test.
---

# Designing acceptance tests

Rules: QA-TRACE-01 … QA-TRACE-04, QA-DATA-02, QA-STRUCT-03, QA-API-01, QA-API-02, QA-CQ-03, QA-CQ-04, QA-CQ-09, QA-BOX-03, QA-BOX-04, QA-UI-01 … QA-UI-04, QA-CQ-10, QA-CQ-11.

## From criteria to cases

For every AC of every verified task, write down the cases that would **fail if the AC were wrong**:

| Ask                            | Example (hotel, B-02 AC-2 "an overlapping stay is rejected")                                        |
| ------------------------------ | --------------------------------------------------------------------------------------------------- |
| The main positive case         | free room, valid stay → 201                                                                         |
| The boundary on each side      | stay ending on the check-in day of another booking → 201 (touching)                                 |
| The negative the AC names      | stay overlapping by one night → 409, rule `BKG-INV-001`                                             |
| Who may do it                  | another customer cannot see or cancel it (if the task names roles)                                  |
| What happens under concurrency | two parallel requests for the same free stay → exactly one 201                                      |
| Can the web client call it     | the browser's preflight for `PATCH /me` from `BASE_URL` is allowed (`qa-api-tests`, Browser access) |

**Concurrency and load tests stay small.** A race shows with 2–10 parallel requests: never more than **10**, and give such a test its own `test.setTimeout(30_000)`. A 500 or a timeout under that load is a defect of the product (report it with the counts), not a reason to run the test again or to raise the numbers.

**A `Design system build` task: test behaviour only.** In a task of kind `Design system build` ("Built design system: …"), a clause about a component's tag, elements, classes, variants or states as its approved template draws them, or about the theme's tokens (colours, radii, fonts, spacing), is checked by the Factory before you: the `design-system` gate against `components.html` and the design review against the approved mockups. Report such a clause `internal` with that reason and no test; write no test of classes, tokens or computed styles. Test what only a person using it sees: keyboard and focus, roles and names for assistive technology, validation and its messages, timings, what an action does.

Then add every case listed under **Scenario** in `invariants.md` for the rules the task touches. They are the minimum.

**The look is a variable.** Colours, fonts and the brand's pictures are set once, from the approved brand and the owner's changes to it, in the theme's tokens (`--color-background` for the page background, `--color-primary`, `--font-heading` …). Assert that an element uses its token — the computed colour equals the token read from the same page — and never a hex copied from an AC or a document: the owner may change a colour when she approves the brand, and the theme carries her value from `product.variables.yaml`, the brand values' one home.

## Plan before code

Before the first test, write the plan as a table (in your notes, not in a file): one row per **clause** of each AC (QA-TRACE-04) — each page, width, role and data case it names, each state in time, each part joined by "and".

| AC    | Clause                                | Case (input, page, width)           | Witness: what would differ if it broke            | Exact value asserted                        | Test title                                                    |
| ----- | ------------------------------------- | ----------------------------------- | ------------------------------------------------- | ------------------------------------------- | ------------------------------------------------------------- |
| AC-3  | a dim layer covers the photo          | /login, /register                   | the dim layer is visible over the photo           | the overlay colour of the theme, visible    | `F-02 AC-3: the dim layer covers the photo on /register`      |
| AC-13 | the line turns red only after leaving | confirmation differs, still focused | no error colour before blur                       | no `aria-invalid`, then `aria-invalid=true` | `F-03 AC-13: a differing confirmation is not red while typed` |
| AC-14 | the show button never submits         | e-mail empty, password filled       | a submit would show «Введіть e-mail» under e-mail | «Введіть e-mail» absent                     | `F-02 AC-14: the show button does not submit the form`        |
| AC-2  | an overlapping stay is refused        | one night overlaps                  | a second booking would be 201                     | 409 and `rule` `BKG-INV-001`                | `B-12 AC-2: an overlapping stay is refused`                   |

A row without a witness is not a test yet: find what the broken behaviour would change (QA-UI-04, QA-API-02). Rows that differ only by input become one table in the spec (QA-CQ-03).

**Before you write the result, fill the last two columns from the tests you wrote**, not from the plan: for each clause the test that proves it and the exact value it asserts (a status _and_ the rule or field, the exact text, the exact count, which item comes back). A clause with no test, or with a value that also holds when the behaviour is broken (`length <= 20`, `toContain('1')`, the status alone), is the work the QA reviewer returns most (QA-TRACE-04, QA-API-02). Write it now; one more test is cheaper than another QA round.

**Prices** are asserted in the product's currency, the owner's setting: read `PRODUCT_CONFIG.identity.currency` and `PRODUCT_CONFIG.identity.locale` (`support/product.ts`, generated from the product's variables) and format the expected price as the UI does (`Intl.NumberFormat(locale, { style: 'currency', currency })`); every limit, length and page size a test expects comes from `PRODUCT_CONFIG` too; never copy a symbol from an AC, never accept another currency (DEF-PRC-01).

## API or browser?

- **API test** when the AC is about data, rules, codes or concurrency. Fast, precise, no flakiness from rendering.
- **Browser test** when the AC is about what a user sees or does: messages, disabled actions, navigation, the whole journey. Keep them few and end-to-end (search → book → see it in "my bookings").
- One behaviour per test; the title starts with task and AC (`'B-02 AC-2: touching stays are allowed'`).

## Work in this order (it keeps a QA run short)

1. **Behaviour from the contract and the AC** in your context, not from trying the API: `curl "$API_URL/health"` once to see the product runs, nothing more by hand. What `qa/` already has comes from `run.mjs --helpers` (every helper of `support/` and every page object, with its parameters and what it does), not from opening its files.
2. **Write the tests of your task**, then run **only them** while you work: `npx playwright test --project=api api/b-05-hotels.spec.ts` (or `-g "B-05"`).
3. **Your task's tests once more, at the end** — never a whole project: the Factory's gates run the applicable suite once after you, its existing regression tests included (`api` for `API acceptance suite`, `e2e` for `User journey`, both for `Acceptance suite` and unqualified `Regression after a defect`), and a regression of another task reaches you as their result. Run them once after you write them and once after each fix; more runs only while they fail and you are fixing your own tests — never a repeat to see whether a test is flaky, never a rerun after a format- or lint-only change. An intermittent failure keeps its evidence (`qa-defect-reports`); a test that passes alone and fails only beside other specs is reported as flaky with the spec that disturbs it, and you finish.
4. **Other tasks' tests are not yours.** Change one only when this task broke it; then say so in the result. In `support/` add to the file of the topic (`dates.ts`, `clock.ts`); never a second helper for the same thing. Several QA runs work in parallel on their own branches, and every one that edits the same file pays a merge run later. So:
   - **Use what shared files export; do not edit them.** `http.ts`, `accounts.ts`, `fixtures.ts` change only when nothing else works, and then by appending.
   - **A new helper goes into the module of its domain**: `support/bookings.ts`, `support/hotels.ts`, `support/profile.ts` — create it if it is missing. In a module that exists, add at its end; never reorder, rename or reformat what is there, so two runs that both add merge without a conflict.
   - **New fixtures go into a fixture file of the domain** (`support/fixtures/bookings.ts`, built with `test.extend` from `../fixtures`), and the spec that needs them combines them with Playwright's `mergeTests(base, bookings)`; the shared `fixtures.ts` is not edited for one domain.

## Checklist before you finish

Go through every test file once against **skill `qa-review-standard`**: the one table the QA reviewer judges your tests by, row by row, with its severity. The reviewer returns the work for these more than for anything else.

## What the automatic checks flag, and how to pass them

The Factory runs these checks on your files before the QA reviewer sees them; a failed one sends the run back. The message names the rule and the fix: this table is all you need, never read the Factory's check code to understand one.

| Rule         | Flags                                                           | Pass it by                                                                                                                                                    |
| ------------ | --------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| QA-TRACE-01  | a test title that does not start with task and AC               | `'B-02 AC-2: …'`                                                                                                                                              |
| QA-STRUCT-01 | a file in the wrong folder                                      | `api/*.spec.ts`, `e2e/*.spec.ts` and `*.page.ts`, helpers only in `support/`                                                                                  |
| QA-STRUCT-02 | `.only`, `.skip`, `.fixme`                                      | remove it; a clause that cannot run now is `deferred` in the result                                                                                           |
| QA-STRUCT-04 | an import cycle                                                 | move what both files use into a `support/` file both import                                                                                                   |
| QA-BOX-01/02 | an import of product code or a database client                  | go through the API or the browser                                                                                                                             |
| QA-BOX-03    | a hard-coded URL or a password literal                          | `baseURL` from `API_URL`/`BASE_URL`; a user the test creates                                                                                                  |
| QA-API-01    | a request whose status is not asserted                          | `expect(res.status()).toBe(…)`, or a helper that throws with the body                                                                                         |
| QA-API-04    | a 409/422 checked by its status alone                           | also its `rule` or `field` (`readProblem`)                                                                                                                    |
| QA-UI-01     | a CSS or XPath selector                                         | `getByRole`, `getByLabel`, `getByText`                                                                                                                        |
| QA-UI-02     | `expect(await …)`: a one-shot assertion                         | a web-first `expect(locator)…`                                                                                                                                |
| QA-DATA-01   | `waitForTimeout`, `setTimeout`                                  | wait for an observable condition (`expect(…)`, `expect.poll`)                                                                                                 |
| QA-DATA-03   | a literal date, `new Date()`, `Date.now()`                      | `support/dates.ts`                                                                                                                                            |
| QA-DATA-04   | a browser test that moves the product clock                     | only API tests move it; a browser test takes its dates from the data it creates                                                                               |
| QA-DATA-05   | a sleep through `timers/promises`                               | `expect.poll` or `toPass`                                                                                                                                     |
| QA-DATA-06   | an e-mail literal; test data built when the module loads        | `generateEmail()`; build data inside the test or a fixture                                                                                                    |
| QA-DATA-07   | a helper that creates data nothing deletes                      | push what it made into the `made` fixture; its teardown calls `POST /test/cleanup`; names start `QA `                                                         |
| QA-CQ-02     | a closed set as `as const` object or a union                    | a string `enum`                                                                                                                                               |
| QA-CQ-06     | a function name that does not start with a verb                 | start with a common verb: `build`, `create`, `read`, `take`, `release`, `lock`, `wait`, `sign`… (`buildStay`, `signIn`, `takeSignInLock`); `hold…` is not one |
| QA-CQ-08     | a public writable field                                         | `private` or `readonly`                                                                                                                                       |
| QA-CQ-09     | an export no other file uses                                    | drop the export; for a later task say so above it: `// TODO(<task id>): …`                                                                                    |
| QA-CQ-10/11  | copied code (≥ 6 lines) or the same steps repeated across tests | a helper in `support/` or a page-object method; the same check over inputs is one table loop                                                                  |
| QA-CQ-13     | a set-up request a `support/` helper makes, written out         | call the helper                                                                                                                                               |
| QA-CQ-14     | a constant, function or type defined again in a second file     | define it once in `support/` and import it; a different meaning gets its own name                                                                             |

Lint and format are the stack's own (`npm run lint`, `npx prettier --write`); a type error names the file and line.

## Learn a page as a user would

You test the product as a black box: what a client sees is all you read. Do not open the product's code (`frontend/`, `backend/`) or the Factory's files to find out how a page works; the AC, the contract and the page itself tell you.

- **One scratch script per page, once:** open it with Playwright and print `await page.locator('main').ariaSnapshot()` (and the same after the one action you need to understand). Names, roles and texts in that snapshot are the locators your tests use (QA-UI-01). Delete the script before you finish.
- **The API answers what the contract says:** read `contracts/openapi.yaml` for bodies, codes and problem fields; call the API by hand only to see that it runs.
- **A page that does not match the AC** is a finding to report, not a reason to read the code.

## Record the mapping

Every AC of every verified task goes into `verified` with its test files and the outcome of this run.

**An AC has one outcome: that of its weakest clause.** It is `passed` only when every clause has a passing black-box test. When your tests prove some clauses and one cannot be reached from outside now, the whole AC is `deferred` (a later task makes it reachable) or `internal` (the verified task's own tests prove it): `tests` lists your tests and the verified task's test for that clause, and `reason` names the clauses your tests prove and the clause they cannot, with why ("AC-3: wrong and used codes tested in b-03-confirmation.spec.ts; the expired code is internal: the contract has no test clock, backend password-reset.test.ts proves it"). An AC reported `passed` with a clause no test proves is the finding the QA reviewer returns most.

Use `internal` with the verified task's existing passing tests and a reason for a property with no externally observable outcome. Use `deferred` with the known prerequisite task in `until` and a reason when an external check becomes possible later. An ambiguous or contradictory requirement is a handback to `product-analyst`. An AC marked `verifiedBy: qa` requires a black-box check and cannot be `internal`; absence of evidence is not internal verification.
