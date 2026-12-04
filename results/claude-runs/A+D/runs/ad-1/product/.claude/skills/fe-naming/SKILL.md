---
name: fe-naming
description: Gives the exact file, folder, class and selector names for every kind of Angular artifact on the angular22-primeng-tailwind stack. Use whenever creating or renaming a component, service, model, util, config, guard, interceptor or test.
---

# Naming

Rules: FE-NAME-01 … FE-NAME-09. Names are deterministic: two agents creating the same artifact must produce the same paths.

Examples use the prefix `acme` (take the real one from `project.yaml`) and a feature called `order-history`.

| Artifact            | Path                                                                                                                | Export                                                                                |
| ------------------- | ------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| Routed page         | `feature/order-history/order-history-page.ts` (+ `.html`, `.spec.ts`)                                               | `class OrderHistoryPage`, selector `acme-order-history-page`                          |
| Child component     | `feature/order-history/components/order-card/order-card.ts`                                                         | `class OrderCard`, selector `acme-order-card`                                         |
| Shared UI component | `shared/ui/empty-state/empty-state.ts`                                                                              | `class EmptyState`, selector `acme-empty-state`                                       |
| Service             | `feature/order-history/services/orders-service/orders-service.ts`                                                   | `class OrdersService`                                                                 |
| Model               | `feature/order-history/models/order.model.ts`                                                                       | `interface Order`, `interface OrderViewModel`                                         |
| Enum                | `feature/order-history/models/order-status.enum.ts`                                                                 | `enum OrderStatus { Pending = 'PENDING' }`                                            |
| Constants / UI text | `feature/order-history/models/order-history.constants.ts`                                                           | `const ORDER_HISTORY_TEXT = { … } as const`                                           |
| Util                | `feature/order-history/utils/count-nights.util.ts` (one feature); `shared/utils/count-nights.util.ts` (2+ features) | `function countNights` (named export)                                                 |
| Settings            | `feature/hotel-list/hotel-list.config.ts`                                                                           | `const HOTEL_LIST_CONFIG = { pageSize: PRODUCT_CONFIG.domain.pages.hotels } as const` |
| Validator           | `shared/validators/date-range.validator.ts`                                                                         | `function dateRange`                                                                  |
| Guard               | `core/auth/role.guard.ts`                                                                                           | `function roleGuard`                                                                  |
| Interceptor         | `core/http/auth.interceptor.ts`                                                                                     | `const authInterceptor: HttpInterceptorFn`                                            |
| Directive           | `shared/ui/autofocus/autofocus.directive.ts`                                                                        | `class AutofocusDirective`, selector `[acmeAutofocus]`                                |
| Test                | next to the file: `order-card.spec.ts`                                                                              | —                                                                                     |

## Checklist

- kebab-case files and folders; **no** `.component` file suffix and **no** `Component` class suffix (FE-NAME-01, FE-NAME-02).
- Routed pages end with `Page`; services with `Service`; directives with `Directive`.
- Interfaces carry a role suffix: `*Request`, `*Response`, `*Params`, `*ViewModel`; no `I` prefix (FE-NAME-06).
- Enums PascalCase with PascalCase members; constant objects `SCREAMING_CASE` with `as const` (FE-NAME-07).
- A value of the product — a page size, a limit, a period — is read from `PRODUCT_CONFIG`, never written as a number in a feature's config (FE-CQ-19, DEF-VAR-01): its one home is the defaults (`domain.pages.*` for page sizes); a new one is a new variable there, not a constant here.
- Never reuse an Angular API name for a class: no `Input`, `Output`, `Select`, `Router` (FE-NAME-08).
- Spell-check names before creating them; a typo becomes permanent API (`normilize`, `moData` in the reference).

## Don't

```ts
// cart-component/cart-component.ts
export class CartComponent {} // FE-NAME-02: drop the suffix
// shared/components/input/input.ts
export class Input {} // FE-NAME-08: shadows Angular's input API
// models/enum.ts, models/enums.ts      // FE-NAME-05: use <name>.enum.ts
```
