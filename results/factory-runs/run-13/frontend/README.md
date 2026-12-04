# Sandbox — `angular22-primeng-tailwind`

Reference Angular 22 app of the stack profile. It is the minimal app shell the `tpl-*` templates expect (environments, `APP_ROUTES`, PrimeNG preset, Tailwind theme, lint and Prettier config) and the test bed for the stack's skills.

It is **not** a product. `npm run verify:sandbox` (factory root) copies it to a temp dir, scaffolds every scenario from `scaffold/scenarios.mjs`, and runs build, lint, tests and Prettier on the result.

```bash
npm ci        # once
npm run build && npm run lint && npm run test:ci && npm run check:conventions && npm run format:check
```

**Demo.** `feature/stay-search` (with `shared/helpers`, `shared/validators/stay-range.validator.ts`, `shared/ui/booking-status-badge`) shows the stack and the `booking` domain package working together: scaffolded with `tpl-feature-page`, `tpl-list-filter-card`, `tpl-feature-service`, `tpl-model-enum` and `tpl-presentational-component`, then completed following the `booking-*` skills. Its tests are named after the domain rules they verify (`BKG-INV-003: …`).

`styles.css` is copied verbatim from the `fe-tailwind-theme` skill; `fixtures/openapi.yaml` feeds the `tpl-api-types-from-openapi` check.
