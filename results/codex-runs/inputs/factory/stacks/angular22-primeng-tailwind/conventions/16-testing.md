# FE-TEST — Tests

[← FE-PERF](15-performance.md) · [Index](README.md) · [FE-CODE →](17-code-hygiene.md)

Stack `angular22-primeng-tailwind` · 7 rules (4 auto, 3 review). Legend and terms: [Index](README.md#legend).

### FE-TEST-01 · auto

Vitest via the Angular CLI unit-test builder; tests run zoneless, matching the app.

- **Fixed:** Karma + 40 specs with `provideZoneChangeDetection()` against a zoneless app.

### FE-TEST-02 · auto

Every component, service, guard, interceptor, validator and helper has a sibling `*.spec.ts`.

- **Kept:** 91 specs.
- **Fixed:** `waiter.guard.ts` had none.

### FE-TEST-03 · review

Component tests set inputs with `fixture.componentRef.setInput()` and assert outputs and rendered DOM, not private fields.

- **Kept** from the reference.

### FE-TEST-04 · review

Service tests use `provideHttpClient()` + `provideHttpClientTesting()` + `HttpTestingController`, with `httpMock.verify()` in `afterEach`.

- **Kept** from the reference.

### FE-TEST-05 · review

A test title has the one format of skill `ac-traceability`: `<task id> AC-<n>: <behaviour> @<rule id>`, e.g. `it('F-04 AC-3: shows an error when check-out is before check-in @BKG-INV-003')`; the task and AC where the test proves an AC, the rule where it exercises one.

- **Decided (21.11, RC-003):** a presentational component's test asserts what the component does — what it renders and what it emits. That a submit sends no request is not its to assert: it injects no HTTP client; the page's or the service's test owns requests.

### FE-TEST-06 · auto

Specs stay under `maxSpecLines`; shared fixtures go to `testing/` builders.

- **Fixed:** 3801-line `reservations-list.spec.ts`.

### FE-TEST-07 · auto

Coverage gates from `stack.yaml` are enforced, not echoed.

- **Fixed:** `test:coverage` was `echo 'Skipping test coverage'`, gate 50%.

---

[← FE-PERF](15-performance.md) · [Index](README.md) · [FE-CODE →](17-code-hygiene.md)
