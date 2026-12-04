---
name: fe-routing
description: Defines routing on this stack - one AppRoute enum, lazy loadComponent routes, route params bound to component inputs, and guards from core/auth. Use when adding a screen, a link, a redirect or reading route parameters.
---

# Routing

Rules: FE-ROUTE-01 … FE-ROUTE-04, FE-AUTH-03.

## Paths (`core/routing/app-route.enum.ts`)

```ts
export enum AppRoute {
  Home = '',
  Login = 'login',
  Orders = 'orders',
  OrderDetails = 'orders/:orderId',
}
```

```ts
// core/routing/build-route-url.util.ts: the one place that builds a URL string.
export function buildRouteUrl(route: AppRoute): string {
  return `/${route}`;
}

/** The URL of one order, where a string is needed (a return URL). */
export function buildOrderDetailsUrl(orderId: string): string {
  return `${buildRouteUrl(AppRoute.Orders)}/${encodeURIComponent(orderId)}`;
}
```

Every `routerLink`, `router.navigate` and guard redirect uses `AppRoute` as a command array — `['/', AppRoute.Orders]`, with a parameter `['/', AppRoute.Orders, order.id]`, in templates `[routerLink]="['/', route.Orders]"`; no string literal and no concatenation, in TypeScript and in templates (FE-ROUTE-02, FE-CQ-01).

Where code needs the URL as a string — comparing `location.path()`, a `returnUrl` — call `buildRouteUrl(AppRoute.X)` from `core/routing/`; a template string or `'/' +` anywhere else is reported by the check.

The home page is `['/']` — in the logo, the menu and every guard's redirect. `AppRoute.Home` is `''`, and `['/', AppRoute.Home]` adds an empty segment that no route matches, while the link's `href` still reads `/`: a test of the `href` passes and the click stays on the page. A link's test clicks it with the real router and reads `router.url`.

## Routes (`app.routes.ts`)

```ts
export const routes: Routes = [
  {
    path: AppRoute.Orders,
    canActivate: [roleGuard(UserRole.Customer, UserRole.Admin)],
    loadComponent: () =>
      import('./feature/order-history/order-history-page').then(module => module.OrderHistoryPage),
  },
  {
    path: AppRoute.OrderDetails,
    loadComponent: () =>
      import('./feature/order-details/order-details-page').then(module => module.OrderDetailsPage),
  },
  { path: '**', redirectTo: AppRoute.Home }, // a route's path; links and guards use ['/'] (FE-ROUTE-02)
];
```

- Every feature route is lazy (FE-ROUTE-01). A feature with sub-pages uses `loadChildren` with its own `*.routes.ts`.
- `provideRouter(routes, withComponentInputBinding())` in `app.config.ts`.

## Reading params (FE-ROUTE-03)

```ts
export class OrderDetailsPage {
  readonly orderId = input.required<string>(); // bound from :orderId
}
```

No `ActivatedRoute.snapshot` reads in pages; no `ActivatedRoute` at all in children (FE-SPLIT-02).

## Don't

- Commented-out routes or guards (FE-ROUTE-04); delete them, history is in git.
- Hard-coded `'/login'` redirects; use `AppRoute.Login` (FE-AUTH-03).
