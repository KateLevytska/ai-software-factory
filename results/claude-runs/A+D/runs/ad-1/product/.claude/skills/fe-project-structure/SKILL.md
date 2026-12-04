---
name: fe-project-structure
description: Decides where every frontend file goes (core, shared, feature) and which imports are allowed between them on the angular22-primeng-tailwind stack. Use before creating, moving or importing any file in src/app.
---

# Project structure

Rules: FE-STRUCT-01 … FE-STRUCT-08, FE-CODE-01 … FE-CODE-05.

## Layout

```
src/app/
  core/       app-wide singletons, used once: http/, auth/, routing/, layout/, errors/
  shared/     reused by 2+ features; knows nothing about features
    ui/<name>/              presentational components and form controls
    services/<name>-service/
    models/  utils/  validators/  config/
                            utils: pure functions, <name>.util.ts; config: shared settings
    api/generated/          OpenAPI types, generated, never edited
  feature/<feature>/
    <feature>-page.ts|html|spec.ts    the routed page
    components/<child>/               feature-local presentational components
    services/<name>-service/          feature-local services
    models/
    utils/<name>.util.ts             pure functions used only by this feature, with sibling specs
    <feature>.config.ts               the feature's settings: limits, rules, delays (FE-STRUCT-11)
```

Each kind of code has one place (FE-STRUCT-10): logic and data access in services, pure functions in `feature/<name>/utils/*.util.ts` when only that feature uses them, and in `shared/utils/*.util.ts` when two or more features use them, settings in `*.config.ts`. A component shows and delegates (FE-COMP-10): a loop, a pipeline over data or a chain of branches in a component method moves to a service or a util. A base class only where a component or service is meant to be extended, e.g. an abstract table that children fill with their columns (FE-CQ-14). Nothing exported goes unused (FE-CQ-15).

## Where does this file go?

1. Is it used exactly once for the whole app (interceptor, guard, session, route paths, shell, global error handler)? → `core/`.
2. Is it used by one feature only? → that `feature/<feature>/`. This is the default for new code.
3. Is it already used by another feature? → move it to `shared/` in the same change, and update both importers.
4. Is it a type from the API? → it is generated into `shared/api/generated/`; never write it by hand.

## Allowed imports

| From → To   | `core/`     | `shared/` | `feature/x` | `feature/y` |
| ----------- | ----------- | --------- | ----------- | ----------- |
| `core/`     | yes         | yes       | **no**      | **no**      |
| `shared/`   | models only | yes       | **no**      | **no**      |
| `feature/x` | yes         | yes       | yes         | **no**      |

Two features that need the same thing share it through `shared/`, never by importing each other (FE-STRUCT-03, FE-STRUCT-04). Cross-folder imports use `@core/*`, `@shared/*`, `@env/*` (FE-STRUCT-08).

A barrel (`index.ts` with `export … from`) counts as the files it re-exports: `shared/index.ts` that re-exports a feature component breaks FE-STRUCT-03, and every feature importing that barrel breaks FE-STRUCT-04. Two files never import each other, directly or through others (FE-STRUCT-09): what both need moves to a third file. `import type` and a lazy `import()` do not count.

## Hygiene that applies to every file

- No mock or demo data outside `*.spec.ts` and `testing/` (FE-STRUCT-06).
- No `any`, no `!` outside tests, no commented-out code, no `TODO` without a task id (FE-CODE-02, FE-CODE-03).
- No default exports; one exported concept per file.
- Lint and Prettier pass with no disabled rules (FE-CODE-05).

## Checklist

- [ ] Every new file sits where the decision list above puts it.
- [ ] `checkConventions` reports no FE-STRUCT or FE-CODE findings.
