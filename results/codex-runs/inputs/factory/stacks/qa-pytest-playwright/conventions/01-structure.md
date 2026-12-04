# QA-STRUCT — Structure

[Index](README.md) · [QA-BOX →](02-black-box.md)

Stack `qa-pytest-playwright` · 3 rules (2 auto, 1 review). Legend and terms: [Index](README.md#legend).

```
qa/
  pyproject.toml | uv.lock | package.json | playwright.config.ts | tsconfig.json   # protected
  api/
    conftest.py                 # api client (API_URL), users and tokens through the public API, data factories
    _factories.py               # helpers start with "_"
    <feature>/test_<topic>.py   # one feature per folder
  e2e/
    app.fixtures.ts             # signed-in pages, data seeded through the API
    <screen>.page.ts            # page objects: locators by role and label only
    <journey>.spec.ts           # one user journey per file
  reports/                      # JUnit written by the suites (generated)
```

### QA-STRUCT-01 · auto

`api/` holds only `conftest.py`, helper modules starting with `_` and `test_*.py`; `e2e/` holds only `*.spec.ts`, `*.fixtures.ts` and `*.page.ts`.

### QA-STRUCT-02 · auto

No focused or silently skipped tests: no `test.only`, `describe.only`, `.only(`, and every `skip` names its reason with a defect or task id (`@pytest.mark.skip(reason="D-3: …")`, `test.skip(true, 'B-02: …')`).

### QA-STRUCT-03 · review

One user journey per E2E spec and one feature per API folder; a test checks one behaviour.
