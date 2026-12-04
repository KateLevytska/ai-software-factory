# FE-STRUCT — Project structure

[Index](README.md) · [FE-NAME →](02-naming.md)

Stack `angular22-primeng-tailwind` · 11 rules (8 auto, 3 review). Legend and terms: [Index](README.md#legend).

```
src/
  app/
    app.ts | app.html | app.config.ts | app.routes.ts
    core/                      # app-wide singletons, used once
      http/                    # interceptors
      auth/                    # session service, roleGuard, UserRole
      routing/                 # AppRoute enum and buildRouteUrl
      layout/                  # shell, header, footer
      errors/                  # global error handler, error mapping, request state
      config/                  # app-wide settings: product.config.ts and rule-id.enum.ts (generated), brand.config.ts
      theme/                   # PrimeNG preset, pass-through, field labels
      media/                   # photo encoding for uploads
    shared/                    # reused by 2+ features, no feature knowledge
      ui/<name>/               # presentational components and form controls
      services/<name>-service/
      models/                  # cross-feature models, enums, constants
      utils/                   # pure functions, one per file: <name>.util.ts
      config/                  # settings shared by features: <topic>.config.ts
      validators/
      api/generated/           # OpenAPI types (generated, never edited)
    feature/<feature>/
      <feature>-page.ts|html|spec.ts      # routed page (smart)
      components/<child>/                 # feature-local presentational components
      services/<name>-service/            # feature-local services
      models/
      <feature>.config.ts                 # the feature's settings (limits, rules, delays)
  environments/
  styles.css                   # Tailwind entry + @theme tokens
```

### FE-STRUCT-01 · review

Every routed screen lives in `feature/<feature>/` with its page at the feature root.

- **Kept:** from `feature/book-table-page/`.

### FE-STRUCT-02 · review

Code used by one feature lives in that feature; it moves to `shared/` only when a second feature needs it.

- **Kept:** `cart-service` and `reports-service` were moved into their features.

### FE-STRUCT-03 · auto

`shared/` and `core/` never import from `feature/`.

- **Fixed:** `shared/services/auth-service/auth-service.ts` imported `CartService` from a feature; 11 files did this.

### FE-STRUCT-04 · auto

A feature never imports from another feature; shared needs go to `shared/`.

- **Fixed:** `table-card.ts` imported `MakeReservationForm` from `reservations-page`.

### FE-STRUCT-05 · review

App-wide singletons (interceptors, guards, session, layout, global error handling) live in `core/`.

- **Fixed:** the reference had no `core/` and spread these across `shared/`.

### FE-STRUCT-06 · auto

No mock or demo data in `src/app` outside `*.spec.ts` and `testing/`.

- **Fixed:** `models/moData.ts`, `reports-page/models/mockData.ts`, `shared/models/mockTimeSlots.ts`.

### FE-STRUCT-07 · auto

`shared/api/generated/` is produced by `generateApiTypes` (the Factory runs it after every contract change) and never edited by hand.

### FE-STRUCT-08 · auto

Imports across top-level folders use the path aliases `@core/*`, `@shared/*` and `@env/*` from `tsconfig.json`; relative imports are used only inside one feature or one `core`/`shared` sub-folder. This keeps templates independent of folder depth.

- **Fixed:** five-level relative `@use` and import paths in the reference.

### FE-STRUCT-09 · auto

No import cycles: two files never load each other, directly or through other files. Move what they share into a third file both import, or pass it in. A type-only import (`import type`, `{ type X }`) and a lazy `import()` load nothing at start and do not count. FE-STRUCT-03 and FE-STRUCT-04 read the same import graph: an import resolves through the `tsconfig.json` aliases, and a barrel (`export … from`) counts as the files it re-exports.

- **Fixed:** `shared/services/session/session-store.ts` and `session-events.ts` imported each other.

### FE-STRUCT-10 · auto

Each kind of code has one place (clean code: logic in services, functions in utils, configuration in `.config`). A pure function used only by one feature lives in `feature/<name>/utils/<name>.util.ts`; a function used by two or more features lives in `shared/utils/<name>.util.ts`. Keep one exported function per file and its spec beside it; there is no `helpers/` folder. Move a feature util to shared when adding the second feature consumer, updating both imports in that change. Do not make one feature import another feature's utils (FE-STRUCT-04). Business logic and data access live in services; a component shows and delegates (FE-COMP-10).

- **Fixed (run-3, case 59):** `shared/helpers/` of the sandbox and the console became `shared/utils/*.util.ts`.

### FE-STRUCT-11 · auto

Settings — limits, rules, delays, intervals, timeouts, URLs, times in ms — live in a `*.config.ts`: the feature's own (`feature/stay-search/stay-search.config.ts`), `shared/config/<topic>.config.ts` when more than one feature reads them, or `core/config/` for what the whole app reads once (the generated `product.config.ts`, the brand's `brand.config.ts`). A constant named as a setting (`MAX_…`, `…_LIMIT`, `…_RULES`, `…_MS`) anywhere else is a finding. Texts stay in `*.constants.ts`, units (`MS_PER_SECOND`) are not settings, and environment values stay in `environments/`.

- **Fixed (run-3, case 59):** `STAY_RULES` in the stay search constants; `PREVIEW_POLL_MS`, `TICK_MS`, `MAX_RECENT_EVENTS` and four more spread over the console's services and components.

---

[Index](README.md) · [FE-NAME →](02-naming.md)
