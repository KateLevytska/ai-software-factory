---
name: qa-e2e-playwright
description: Shows how the QA Agent writes end-to-end browser tests on the qa-pytest-playwright stack - one journey per spec, page objects with role and label locators, web-first assertions, data seeded through the API and task-AC titles with rule tags. Use when a QA task verifies what a user sees and does.
---

# Browser journeys with Playwright

Rules: QA-STRUCT-01, QA-STRUCT-02, QA-BOX-01, QA-BOX-03, QA-TRACE-01, QA-TRACE-02, QA-DATA-01, QA-UI-01 … QA-UI-03.

## Files

- `e2e/app.fixtures.ts`: extends `test` with a signed-in page and data created through the API (`request` fixture on `API_URL`).
- `e2e/<screen>.page.ts`: page objects that expose locators found **as a user finds them** (QA-UI-01).
- `e2e/<journey>.spec.ts`: one journey per file (QA-STRUCT-03). `baseURL` comes from `playwright.config.ts` (`BASE_URL`).

## A journey

```ts
test('F-04 AC-1: each offer shows the price per night and for the stay', { tag: '@BKG-INV-001' }, async ({ page, freeRoom }) => {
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
- No `.only`; a known defect is `test.skip(true, 'D-3: …')` with its id (QA-STRUCT-02).

## Locators, in order of preference

`getByRole` → `getByLabel` → `getByText` / `getByPlaceholder` → `getByTestId`. A test that needs a CSS selector found a missing accessible name: report it as a defect of the frontend task (accessibility), do not work around it.
