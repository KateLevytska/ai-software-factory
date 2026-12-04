---
name: fe-performance
description: Lists the performance defaults of the angular22-primeng-tailwind stack - signals with default OnPush, pure templates, @defer for heavy blocks, optimized images, lazy routes and debounced search. Use when building lists, heavy widgets, image-rich views or when a task reports slowness.
---

# Performance

Rules: FE-PERF-01 … FE-PERF-04, plus FE-COMP-02, FE-COMP-04, FE-ROUTE-01.

## Defaults that already give most of the win

- Change detection is `OnPush` by default (Angular 22) and state is signals, so views update only when a read signal changes. Do not reintroduce mutable fields (FE-COMP-04).
- Every route is lazy via `loadComponent` (FE-ROUTE-01).

## Templates

- Templates read reactive state through signals, immutable text and configuration through `readonly` fields, and call pure pipes; no method calls that compute (`{{ formatTotal(order) }}` → a `computed` or a pipe) (FE-PERF-01).
- `@for` always has `track` on a stable id, never `$index` for data that can reorder.
- Use `@let` to read a signal once in a block instead of calling it repeatedly.

## Heavy or below-the-fold blocks (FE-PERF-02)

```html
@defer (on viewport) {
  <acme-reviews-list [items]="reviews()" />
} @placeholder {
  <div class="h-40 rounded-control bg-background"></div>
}
```

Use `on idle` for non-visual heavy work and `on interaction` for things behind a click.

## Images (FE-PERF-03)

```html
<img [ngSrc]="photo().url" width="320" height="200" [alt]="photo().alt" />
```

`NgOptimizedImage` with explicit size; `priority` only for the single largest above-the-fold image.

## Search inputs (FE-PERF-04)

Debounce 300 ms before requesting (see `fe-state-signals`), or use the Signal Forms `debounce()` rule on the field.

## Don't

- Load a chart or gallery eagerly on a page that is mostly a form.
- Subscribe in a template-bound getter.
- Re-fetch on every keystroke.
