# QA-STRUCT — Structure

[Index](README.md) · [QA-BOX →](02-black-box.md)

Stack `qa-playwright` · 4 rules (3 auto, 1 review). Legend and terms: [Index](README.md#legend).

```
qa/
  package.json | package-lock.json | playwright.config.ts | tsconfig.json | eslint.config.js | .prettierrc   # protected
  support/
    fixtures.ts                 # test.extend: api client on API_URL, a registered customer, data factories
    dates.ts                    # stays computed from today in the location zone
    env.ts                      # readRequiredEnv: API_URL, BASE_URL, never a default (QA-BOX-03)
    http-status.ts              # the status codes by name
    rule-id.ts                  # generated: the domain's rules (QA-CQ-12)
    product.ts                  # generated: PRODUCT_CONFIG, the product's variables
  teardown/
    global-teardown.ts          # protected: POST /test/sweep after every run (QA-DATA-07)
  api/
    <feature>.spec.ts           # Playwright project "api": request context, no browser
  e2e/
    <screen>.page.ts            # page objects: locators by role and label only
    <journey>.spec.ts           # Playwright project "e2e": one user journey per file
  sessions/
    roles.setup.ts              # Playwright project "sessions": signs one user of each role in, saves .auth/<role>.json
  .auth/                        # the role sessions' browser states (generated, ignored by git)
  reports/                      # JUnit written by the suites (generated)
```

### QA-STRUCT-01 · auto

`api/` holds only `*.spec.ts`; `e2e/` holds only `*.spec.ts` and `*.page.ts`; `sessions/` holds only `*.setup.ts`; `support/` holds helpers and never a spec.

### QA-STRUCT-02 · auto

No focused tests: no `test.only` or `describe.only`. No skipped tests either (QA-CQ-04): a known defect keeps its test failing and is reported as a defect; an AC that cannot be checked yet is `deferred`.

### QA-STRUCT-03 · review

One user journey per E2E spec and one API feature per API spec; a test checks one behaviour.

### QA-STRUCT-04 · auto

No import cycles: two files never load each other, directly or through other files; what both need moves into a `support/` file they both import. Type-only imports do not count, and imports resolve through the `tsconfig.json` aliases.
