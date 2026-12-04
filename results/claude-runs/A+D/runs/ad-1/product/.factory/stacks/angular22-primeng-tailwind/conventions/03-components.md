# FE-COMP — Components

[← FE-NAME](02-naming.md) · [Index](README.md) · [FE-SPLIT →](04-smart-presentational.md)

Stack `angular22-primeng-tailwind` · 10 rules (8 auto, 2 review). Legend and terms: [Index](README.md#legend).

### FE-COMP-01 · auto

Standalone components only; do not write `standalone: true` (default).

- **Fixed:** 11 redundant flags.

### FE-COMP-02 · auto

Rely on the Angular 22 default change detection (`OnPush`): do not set `changeDetection` at all. `ChangeDetectionStrategy.Eager` (formerly `Default`) is forbidden; an explicit `OnPush` is redundant and is removed.

- **Fixed:** 0 OnPush components in the reference (Angular 20 defaulted to eager checking).

### FE-COMP-03 · auto

Inputs/outputs only via `input()`, `input.required<T>()`, `output<T>()`, `model<T>()`; never `@Input`/`@Output`/`EventEmitter`. Every `input.required` is typed.

- **Kept:** 165 signals, 0 `@Output`.
- **Fixed:** `@Input() visible` in `modal.ts`; untyped `input.required()`.

### FE-COMP-04 · review

Component state is signals (`signal`, `computed`, `linkedSignal`); no plain mutable fields read by the template.

- **Fixed:** `availableTables: TableDetails[] = []` in `book-table-page.ts`.

### FE-COMP-05 · auto

Dependencies via `inject()`; a constructor exists only to register `effect()`.

- **Kept** from the reference.
- **Fixed:** `@Inject(WINDOW)` constructor DI.

### FE-COMP-06 · auto

Templates use `@if`, `@for` (always with `track`), `@switch`, `@defer`; class bindings via `[class.x]`.

- **Kept** from the reference.

### FE-COMP-07 · auto

One `styleUrl` at most; prefer no component stylesheet (Tailwind in template).

### FE-COMP-08 · auto

A component `.ts` stays under `maxComponentLines` and its template under `maxTemplateLines` (stack.yaml); split into child components otherwise.

- **Fixed:** `reservations-list.ts` 478 lines, ~30 signals, 5 services.

### FE-COMP-09 · review

`effect()` only for side effects outside Angular (storage, focus, analytics), never to copy one signal into another (use `computed`/`linkedSignal`).

### FE-COMP-10 · auto

A component shows and delegates. Its methods react to the user (set a signal, emit an output, call a service) and its derived values are `computed`; a method with a loop, a pipeline over data (`map`, `filter`, `reduce`, `sort`), a `switch` or more than two `if`s computes, and that belongs in a service or a feature-local `utils/*.util.ts` with its own test; move the util to `shared/utils/` when two or more features use it (FE-STRUCT-10).

- **Fixed (run-3, case 59):** seven console components: request headers, toggling a filter, the approval payload, the changed colours and the upload loop went to utils and the preview service.

---

[← FE-NAME](02-naming.md) · [Index](README.md) · [FE-SPLIT →](04-smart-presentational.md)
