# FE-ROUTE — Routing

[← FE-FORM](09-forms.md) · [Index](README.md) · [FE-AUTH →](11-auth-roles.md)

Stack `angular22-primeng-tailwind` · 4 rules (4 auto, 0 review). Legend and terms: [Index](README.md#legend).

### FE-ROUTE-01 · auto

Every feature route is lazy via `loadComponent` (or `loadChildren` for a feature with sub-routes).

- **Kept** from the reference.

### FE-ROUTE-02 · auto

Paths come from one `AppRoute` **enum** (`core/routing/app-route.enum.ts`); navigation, redirects and `routerLink` use it as a command array (`['/', AppRoute.Search]`), never a string literal or a concatenation — in TypeScript and in templates. Where a URL string is needed — comparing the current path, a return URL — it comes from `buildRouteUrl(AppRoute.X)` in `core/routing/`, the one place that builds one.

- **Kept:** `ROUTES` enum.
- **Fixed (run-3):** the first statement of this rule asked for a constant object, and templates (`routerLink="/"`, `'/' + routes.search`) were not checked.
- **Fixed:** guards redirected to a literal `'/login'`.
- **Fixed (run-6):** `['/', AppRoute.Home]` with `Home = ''` — an empty segment no route matches, while the `href` reads `/`; the logo did not lead home. Home is `['/']`; the check reports the empty command.
- **Fixed (run-4, case 11):** the check let `` `/${AppRoute.X}` `` pass while the rule and the reviewer refused it; it reported 6 review findings in two runs.

### FE-ROUTE-03 · auto

Route data and params are read with `input()` via `withComponentInputBinding()`.

### FE-ROUTE-04 · auto

No commented-out routes or code.

- **Fixed:** commented social login, guards, URLs.

---

[← FE-FORM](09-forms.md) · [Index](README.md) · [FE-AUTH →](11-auth-roles.md)
