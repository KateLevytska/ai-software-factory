# FE-CODE — General hygiene

[← FE-TEST](16-testing.md) · [Index](README.md) · [FE-CQ →](18-code-quality.md)

Stack `angular22-primeng-tailwind` · 6 rules (5 auto, 1 review). Legend and terms: [Index](README.md#legend).

### FE-CODE-01 · auto

TypeScript `strict` plus `noImplicitOverride`, `noPropertyAccessFromIndexSignature`, `noImplicitReturns`, `noFallthroughCasesInSwitch`; Angular `strictTemplates`, `strictInjectionParameters`, `strictInputAccessModifiers`.

- **Kept:** from the reference tsconfig.

### FE-CODE-02 · auto

No `any` (use `unknown` + narrowing), no non-null `!` except in tests.

### FE-CODE-03 · auto

No commented-out code, no `TODO` without a task id.

### FE-CODE-04 · review

Public services, guards and utils carry a one-paragraph TSDoc.

- **Kept:** Compodoc JSDoc.

### FE-CODE-05 · auto

Lint (`ng lint`, flat ESLint config with angular-eslint) and Prettier pass with no disabled rules in source.

- **Fixed:** lint config missing, stray `eslint-disable`.

### FE-CODE-06 · auto

Types check what syntax cannot. ESLint runs with type information (`projectService`) and fails on a promise nobody awaits or handles (`no-floating-promises`: write `await`, return it, or mark a deliberate fire-and-forget with `void`), on an async function where a plain callback is expected (`no-misused-promises`: an `addEventListener`, `forEach` or `subscribe` that would drop its promise), and on `any` spreading through an assignment or a return (`no-unsafe-assignment`, `no-unsafe-return`: narrow `unknown` with a type guard instead). In tests the `any` rules are off — Angular types `fixture.nativeElement` as `any` — but promises are still checked.

- **Fixed (run-3 review, case 70):** the frontend and the Factory's own code were linted with plain `recommended`, so a forgotten `await` passed.

---

[← FE-TEST](16-testing.md) · [Index](README.md) · [FE-CQ →](18-code-quality.md)
