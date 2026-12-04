# FE-NAME — Naming

[← FE-STRUCT](01-structure.md) · [Index](README.md) · [FE-COMP →](03-components.md)

Stack `angular22-primeng-tailwind` · 9 rules (8 auto, 1 review). Legend and terms: [Index](README.md#legend).

### FE-NAME-01 · auto

Files and folders are kebab-case. Components use **no** `.component` suffix: `room-card.ts`, `room-card.html`.

- **Kept:** Angular style guide since v20.

### FE-NAME-02 · auto

Component classes are PascalCase with **no** `Component` suffix: `RoomSearchPage`, `RoomCard`. Routed pages end with `Page`.

- **Fixed:** `CartComponent`, `SelectComponent`, `NumberComponent`.

### FE-NAME-03 · auto

Component selectors are `<prefix>-<file-name>`; directive selectors are `[<prefix>PascalName]`.

- **Kept:** `gt-` prefix on 57/59 selectors.

### FE-NAME-04 · auto

Services: folder and file `<name>-service/<name>-service.ts`, class `<Name>Service`.

- **Kept:** `cart-service/cart-service.ts`.
- **Fixed:** `local-storage.ts` → `LocalStorageService`, `*.service.ts` dot style.

### FE-NAME-05 · auto

Model files: `<name>.model.ts` (interfaces/types), `<name>.enum.ts`, `<name>.constants.ts`.

- **Fixed:** `enum.ts` vs `enums.ts` vs `location.enum.ts`.

### FE-NAME-06 · review

Interfaces have no `I` prefix and use suffixes by role: `*Request`, `*Response`, `*Params`, `*ViewModel`.

- **Lint:** the `I` prefix (`@typescript-eslint/naming-convention`); the role suffix is the reviewer's.
- **Kept** from the reference.

### FE-NAME-07 · auto

Enums are PascalCase with PascalCase members (`AppRoute.Search`, `UserRole.Customer`). A closed set of identifiers — routes, API paths, roles, states — is always an enum, never a constant object (FE-CQ-01). Constant objects (`SCREAMING_CASE`, `as const`) are kept for texts and settings only.

- **Fixed:** mixed `ROUTES.LOGIN` / `ButtonText.Login`.

### FE-NAME-08 · auto

Never name a class after an Angular API (`Input`, `Output`, `Component`, `Router`).

- **Fixed:** `export class Input` in `shared/components/input/input.ts`.

### FE-NAME-09 · auto

Utils: a kebab-case `<name>.util.ts` in `shared/utils/` named after its single named export (`count-nights.util.ts` → `countNights`). No default exports anywhere.

- **Fixed:** `formatTableData.ts` default export; typo `normilizeAmPmLabel.ts`.
- **Fixed (run-3, case 59):** `shared/helpers/countNights.ts` → `shared/utils/count-nights.util.ts`.

---

[← FE-STRUCT](01-structure.md) · [Index](README.md) · [FE-COMP →](03-components.md)
