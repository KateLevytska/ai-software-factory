---
name: fe-tailwind-usage
description: Sets how Tailwind utilities are written in component templates on this stack - semantic tokens only, no arbitrary values or @apply, mobile-first responsive classes, sorted class lists and extraction when a class list grows. Use whenever writing or reviewing template markup.
---

# Writing Tailwind in templates

Rules: FE-TW-03, FE-TW-05, FE-TW-07, FE-TW-08, FE-COMP-07.

## Do

```html
<section class="flex flex-col gap-6 md:flex-row">
  <acme-order-filter class="md:w-72 md:shrink-0" … />
  <ul class="grid flex-1 grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
    @for (order of orders(); track order.id) {
      <li><acme-order-card [order]="order" /></li>
    }
  </ul>
</section>
```

- Colours only from semantic tokens: `text-text-secondary`, `bg-canvas`, `border-border`, `bg-danger-soft` (FE-TW-03).
- Spacing, sizes and breakpoints from the default scale; mobile-first (`flex-col md:flex-row`).
- Layout container comes from the shell; pages do not repeat `mx-auto px-4 md:px-10` (FE-TW-05).
- State styling through variants: `hover:`, `focus-visible:`, `disabled:`, `aria-selected:`.
- Conditional classes with `[class.x]="cond()"`, one class per binding.

## Don't

```html
<!-- FE-TW-07: arbitrary values; add a token instead -->
<div class="w-[37px] text-[#00ad0c]"></div>

<!-- FE-TW-03/04: raw palette colours with a dark pair -->
<div class="text-green-600 dark:text-green-400"></div>

<!-- FE-COMP-06: use [class.x] bindings -->
<div [ngClass]="{ 'p-4': a, 'p-2': !a }"></div>
```

```css
/* FE-TW-07: no @apply in components */
.order-card {
  @apply flex gap-2 p-4;
}
```

## When a class list grows

More than about 12 utilities on one element, or the same list on three elements, means a component is missing (FE-TW-08). Extract a presentational component (`tpl-presentational-component`) rather than a CSS class.

## Ordering

Do not hand-sort classes; `prettier-plugin-tailwindcss` sorts them and `formatCheck` fails otherwise (FE-TW-08).

## PrimeNG components

Style PrimeNG through the preset and the `pt` (pass-through) API, adding utilities to the parts it exposes — never by overriding `.p-*` classes (see `fe-primeng`).
