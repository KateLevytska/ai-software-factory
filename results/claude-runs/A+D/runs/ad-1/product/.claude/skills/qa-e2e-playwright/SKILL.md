---
name: qa-e2e-playwright
description: Shows how the QA Agent writes end-to-end browser tests on the qa-playwright stack - one journey per spec, page objects with role and label locators, web-first assertions, data seeded through the API, task-AC titles with rule tags, one test per clause, tables over pages and widths, negatives with a witness, states in time, network and layout checks, and the role sessions the design review signs in with. Use when a QA task verifies what a user sees and does.
---

# Browser journeys with Playwright

Rules: QA-STRUCT-01 … QA-STRUCT-03, QA-BOX-01, QA-BOX-03, QA-TRACE-01, QA-TRACE-02, QA-TRACE-04, QA-DATA-01, QA-DATA-04, QA-UI-01 … QA-UI-04, QA-CQ-03.

## Time

A browser test never moves the product's clock (QA-DATA-04): the QA agent of the backend may pin it for its API tests while you run. Take every date from the data the test creates, through `support/dates.ts`, and assert what the page shows for that data, not what today is.

## Files

- `support/fixtures.ts`: the same fixtures as the API tests (a customer, a free room created through the API on `API_URL`); the `e2e` project sets `baseURL` to `BASE_URL`.
- `e2e/<screen>.page.ts`: page objects that expose locators found **as a user finds them** (QA-UI-01).
- `e2e/<journey>.spec.ts`: one journey per file (QA-STRUCT-03).

## Role sessions for the design review

The Factory photographs the screens a frontend task changed before QA verifies them, and a screen behind sign-in opens only for its role (DEF-SEC-04): without a session the photo would be the sign-in page. So the suite keeps one file that signs one user of each role in, and the design review opens those screens with the browser states it saves.

- `sessions/roles.setup.ts`, the `sessions` project of `playwright.config.ts` (`*.setup.ts`, `BASE_URL`): one `setup` per role a person signs in with (the specification's roles, the contract's `Role`, not the visitor). Each creates its user through test support with what the role's area needs (a receptionist's hotel), signs in through the sign-in page object as a user does, waits until the page has left sign-in, and saves `page.context().storageState({ path: '.auth/<role>.json' })`, the role in lower case.
- These users are kept for the photos: not registered for `test/cleanup`; their e-mails are of the test domain, so the sweep removes them, and the next design review signs in anew.
- It is set-up, not a test of an AC: titles name the role (`'sign in as receptionist'`), no task id, no assertion beyond what signing in needs.
- The QA task of kind `Role sessions` writes it, planned right after signing in and the test-support user creation (`POST /test/users`) exist; until it is done the Factory holds the design review of the other screens (the photos would be the sign-in page). It runs only the `sessions` project and verifies no other task: its own AC are traced to `sessions/roles.setup.ts`, `verified` stays empty. A role whose area comes later gets its `setup` in the QA task of that area. Run it with `npx playwright test --project=sessions`: `.auth/` then holds one file per role.

```ts
import { test as setup } from '@playwright/test';
import { createKeptUser, Role } from '../support/accounts.ts';
import { SignInPage } from '../e2e/sign-in.page.ts';

const SIGNED_IN_ROLES = [Role.Customer, Role.Receptionist, Role.Admin] as const;

for (const role of SIGNED_IN_ROLES) {
  setup(`sign in as ${role.toLowerCase()}`, async ({ page, request }) => {
    const user = await createKeptUser(request, { role });
    const signIn = new SignInPage(page);
    await signIn.open();
    await signIn.signIn(user);
    await page.context().storageState({ path: `.auth/${role.toLowerCase()}.json` });
  });
}
```

## A journey

```ts
test('F-04 AC-1: each offer shows the price per night and for the stay @BKG-INV-001', async ({ page, freeRoom }) => {
  const search = new StaySearchPage(page);
  await page.goto('/');
  await search.chooseStay(freeRoom.checkIn, freeRoom.checkOut);
  await search.search().click();

  const card = page.getByRole('article', { name: freeRoom.title });
  await expect(card.getByText(`${freeRoom.pricePerNight} per night`)).toBeVisible();
  await expect(card.getByText(`${freeRoom.total} for 2 nights`)).toBeVisible();
});
```

- Title starts with task and AC; the rule is a tag (QA-TRACE-01, QA-TRACE-02).
- `await expect(locator).toBeVisible()` retries until the UI settles; never `expect(await locator.isVisible())` and never `waitForTimeout` (QA-UI-02, QA-DATA-01).
- A text with a variable (DEF-DS-06: the mockup marks it `<data value>`) is asserted with the test's own value (`${freeRoom.total}`, the e-mail the test registered), never the mockup's sample; the sample on the screen is a defect.
- No `.only` and no `test.skip` / `test.fixme`: a known defect keeps its test failing and goes into `defects`; an AC that cannot be checked yet is `deferred` (QA-STRUCT-02, QA-CQ-04).

## One clause, one test (QA-TRACE-04, QA-STRUCT-03)

Split each AC into its clauses before writing (`qa-test-design` → Plan before code). The title names the clause, not the whole AC: `'F-02 AC-3: the dim layer covers the photo'`, `'F-02 AC-3: the page has no theme switch'` — never `'… text is light and there is no theme switch'`. A clause the AC states for several pages or widths is checked on each of them.

## The same check on several pages or widths (QA-CQ-03)

One table and **one test per row**: a failure names the row, and nothing is copied.

```ts
const AUTH_PAGES = [
  { route: AuthRoute.SignIn, heading: TEXT.signInHeading },
  { route: AuthRoute.Register, heading: TEXT.registerHeading },
] as const;

for (const row of AUTH_PAGES) {
  test(`F-02 AC-1: ${row.route} is shown without the shell header`, async ({ page }) => {
    await new AuthPage(page, row.route).open();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(row.heading);
    await expect(page.getByRole('navigation')).toHaveCount(0);
  });
}
```

Never a loop of checks inside one test (it stops at the first failing row and hides the rest), never one copy per page.

## A negative needs a witness (QA-UI-04)

"Does not submit", "sends nothing", "does not navigate" pass trivially unless the test sets up a state in which the forbidden action **would leave a trace**. Ask: if the behaviour broke, what would the user see? Assert that it is absent.

```ts
test('F-02 AC-14: the show button does not submit the sign-in form', async ({ page }) => {
  const auth = new AuthPage(page, AuthRoute.SignIn);
  await auth.open();
  await auth.password.fill(buildValidPassword()); // e-mail left empty on purpose
  await auth.showPassword.click();
  await expect(auth.password).toHaveAttribute('type', 'text'); // the click did its own job
  await expect(auth.form.getByText(TEXT.emailRequired)).toHaveCount(0); // a submit would show it
});
```

- Valid fields and an empty request list prove nothing on a form that sends nothing: a submit would leave no trace there.
- Requests: record them with `recordApiRequests(page)` from `support/network.ts` — every method, only to the API's origin — and read them **after** a web-first assertion on the settled page (the unchanged URL, the button still enabled), never right after the click. `support/network.ts` is one file: add to it, do not write a recorder in a page object.

```ts
// support/network.ts — readApiUrl lives in support/fixtures.ts: export it there, never a second copy
import type { Page } from '@playwright/test';
import { readApiUrl } from './fixtures.ts';

export function recordApiRequests(page: Page): string[] {
  const apiOrigin = new URL(readApiUrl()).origin;
  const requests: string[] = [];
  page.on('request', request => {
    if (new URL(request.url()).origin === apiOrigin) requests.push(`${request.method()} ${request.url()}`);
  });
  return requests;
}
```

## States in time

An AC that says when something shows ("as soon as", "only after the field is left", "while empty") has a test per moment: before any input, while typing with the focus still in the field, after the field is left (`blur`). The moment before is the one most often forgotten, and the one that proves "only after".

## A saved change shows at once

A write the page makes (a new photo, new names, a cancelled booking) is visible **right after the success message, without a reload**, everywhere the page shows it: the card, the header's avatar and name, the list. Assert the new state, and a witness that the old one is gone:

```ts
const before = await profile.photo.getAttribute('src');
await profile.choosePhoto(PHOTO_PNG);
await expect(profile.savedToast).toBeVisible();
await expect(profile.photo).not.toHaveAttribute('src', before ?? '');
await expect(profile.photo).toHaveJSProperty('naturalWidth', PHOTO_PNG_WIDTH); // the new image loaded, not a broken one
await expect(shell.avatar).toHaveAttribute('src', (await profile.photo.getAttribute('src')) ?? '');
```

Then one reload proves it was stored. A change that appears only after a reload is a defect of the frontend task that owns the page.

## Layout and decorative layers

- Sizes and places come from `boundingBox()` compared with the viewport set by the test (`page.setViewportSize`); the widths come from `support/viewports.ts`.
- "No sideways scroll" is `document.documentElement.scrollWidth <= innerWidth`, read through one helper in `support/layout.ts`.
- A decorative layer (a photo, a dim layer, a gradient) has no role or label: locate it by its `data-testid`. When it has none, the AC is not verifiable as a user would: ask for the test id in `notes` and do not read classes or computed styles of anonymous elements (QA-UI-01, QA-UI-03).
- A colour clause ("light text", "a red dot") is asserted with `toHaveCSS` on the element the user reads, waiting for it (QA-UI-02).

## Semantic page checks

For each page this task adds or changes, check its settled, assembled DOM: one visible `h1`, meaningful non-empty headings and no skipped levels while descending (returning to a lower number is allowed). Include child-component headings. Text serving as a page/section title uses native `h1`–`h6`, not a styled `span` or `div`; inspect this as part of the page's AC. Static lint checks `alt`, button type, link targets and obvious heading markup; QA checks their rendered values and meaning, keyboard access and focus (the frontend's semantic HTML and heading rules).

## Locators, in order of preference

`getByRole` → `getByLabel` → `getByText` / `getByPlaceholder` → `getByTestId`. A locator choice alone does not prove an accessibility defect. For non-interactive layout or decorative elements, use a stable test ID when no user-facing locator fits. If it is absent, request a test ID rather than inventing a missing accessible name. CSS/XPath remain disallowed by QA-UI-01. Check the actual accessibility of controls and semantic headings independently.
