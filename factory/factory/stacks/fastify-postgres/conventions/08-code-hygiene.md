# BE-CODE — General hygiene

[← BE-TEST](07-testing.md) · [Index](README.md) · [BE-CQ →](09-code-quality.md)

Stack `fastify-postgres` · 5 rules (5 auto, 0 review). Legend and terms: [Index](README.md#legend).

### BE-CODE-01 · auto

`npx eslint .` passes with the stack's `eslint.config.js` (`typescript-eslint` strict, no floating promises).

### BE-CODE-02 · auto

`npx prettier --check` passes.

### BE-CODE-03 · auto

`npx tsc --noEmit` passes with `strict` and `noUncheckedIndexedAccess`; exported functions have explicit return types.

### BE-CODE-04 · auto

No `console.` in `src/`; log through the Fastify logger (`app.log`, `request.log`).

### BE-CODE-05 · auto

Suppressions say what and why: no `@ts-ignore`; `@ts-expect-error` and `eslint-disable` name the rule and give a reason (`// eslint-disable-next-line no-await-in-loop -- migrations run in order`).
