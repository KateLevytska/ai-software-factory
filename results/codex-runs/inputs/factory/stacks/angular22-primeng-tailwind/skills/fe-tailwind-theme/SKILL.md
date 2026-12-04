---
name: fe-tailwind-theme
description: Provides the single global stylesheet of this stack - Tailwind v4 entry, PrimeUI plugin, the @theme tokens (typography, motion, container) migrated from the reference grid and the layout utilities; every colour and every surface's on-surface utility is the block the Factory generates from product.variables.yaml. Use when creating the app shell or styles.css, adding a design token or changing a token's value.
---

# Theme and tokens

Rules: FE-TW-01 … FE-TW-06, FE-PRIME-01.

`src/styles.css` is the only global stylesheet (FE-TW-01). Tokens below are the stack defaults migrated from the reference (`_variables.scss`, `_typography.scss`, `_containers.scss`). A project never changes the token names, and writes no colour or font in it by hand: every colour — the page's, the palette's, every surface's and its `on-<surface>` utility — and the fonts (`--font-sans`, `--font-heading`, from `brand.fonts`) are the block the Factory generates at its end from `product.variables.yaml` (the Factory's defaults until the brand gate).

## `src/styles.css`

```css
@import 'tailwindcss';
@plugin 'tailwindcss-primeui';
/* The designer's mockups are drawn with the theme's classes too (screen-design, FE-TW-01). */
@source '../public/mockups/*.html';

@theme {
  /* Tones the brand does not name, read from its colours (the generated block below) */
  --color-danger-soft: color-mix(in oklab, var(--color-danger) 10%, var(--color-canvas));
  --color-success-soft: color-mix(in oklab, var(--color-success) 12%, var(--color-canvas));
  --color-warning-soft: color-mix(in oklab, var(--color-warning) 14%, var(--color-canvas));
  --color-info-soft: color-mix(in oklab, var(--color-primary) 10%, var(--color-canvas));

  /* Typography (reference .p-12 … .main-title) */
  --text-body-sm: 0.75rem;
  --text-body-sm--line-height: 1rem;
  --text-body: 0.875rem;
  --text-body--line-height: 1.5rem;
  --text-lead: 1.125rem;
  --text-lead--line-height: 2rem;
  --text-subtitle: 1.5rem;
  --text-subtitle--line-height: 2rem;
  --text-title: 1.5rem;
  --text-title--line-height: 2.5rem;
  --text-display: 3rem;
  --text-display--line-height: 3rem;

  /* Motion: the entrance of the home banner (pattern home-showcase, reference reference-landing) */
  --animate-rise-in: rise-in 350ms ease-out both;
  --animate-fade-up: fade-up 500ms ease-out both;

  @keyframes rise-in {
    from {
      opacity: 0;
      transform: translateY(0.75rem);
    }
  }

  @keyframes fade-up {
    from {
      opacity: 0;
      transform: translateY(1rem);
    }
  }

  /* Motion: the page preloader (tpl-page-preloader); its durations come from PRELOADER_CONFIG */
  --animate-preloader-pulse: preloader-pulse ease-in-out infinite;
  --animate-preloader-in: preloader-in ease-out;

  @keyframes preloader-pulse {
    50% {
      opacity: 0.25;
    }
  }

  @keyframes preloader-in {
    from {
      opacity: 0;
    }
  }
}

body {
  background-color: var(--color-background);
  color: var(--color-text);
  font-family: var(--font-sans);
  font-size: var(--text-body);
  line-height: var(--text-body--line-height);
}

/* <product-variables> generated from product.variables.yaml: never edit by hand */
@theme {
  --color-text: #232323; /* … the page's colours, the palette, the surfaces' backgrounds … */
}

@utility on-canvas {
  --color-text: #232323; /* … every role the brand measured on the surface … */
}
/* </product-variables> */
```

Base styles use plain CSS with the tokens; `@apply` is not used anywhere (FE-TW-07).

## From the brand

The brand's values have **one home**: `product.variables.yaml` → `brand` (the approved brand, the owner's choices on the card included; `PRODUCT_CONFIG.brand` in code). The Factory generates from it the block `/* <product-variables> … */` at the end of `styles.css` — the page's colours and the palette (`brand.colors`), every surface's background and `on-<surface>` utility (`brand.surfaces`), the fonts, the radii, the control height, the blur — and writes it again after every merge: the theme task never writes or copies these values, and a colour value (hex, `rgb()`, `white`) is never written elsewhere in `styles.css`. Until the brand gate the values are the Factory's defaults (`factory-defaults` → `brand.colors`, `brand.surfaces`). The brand's `scrim` is `--color-scrim`, the overlay over every photo (FE-UI-03); its `background` is `--color-background`, the page background the owner may change (DEF-UI-04); and its fonts are `--font-heading` and `--font-sans`: each a family of the Factory's font list with the fallback of its kind (DEF-DS-08), loaded from the Google Fonts CDN by the links the Factory generates in the head of `src/index.html` (a block between `<!-- <product-variables> -->` markers, like `<html lang>`). No task adds a font file, an `@font-face`, a font `@import` or a font `<link>`, and the production build keeps the links as they are (`optimization.fonts: false` in `angular.json`: a build never fetches the CDN). A colour the brand does not name keeps the Factory's default. `docs/brand/brand.md` explains the brand (the scheme, why a colour is where it is): read it for the reasons, never for a value.

## Surfaces: the brand decides what is readable where, the Factory writes it

The designer owns colours: `brand.surfaces` names every surface content lies on, by the stack's names: `page`, `canvas` (a card, a dialog and the mobile drawer: one surface), `glass-on-photo-dark` and `glass-on-photo-light` (a glass card over a photo's darkest and lightest tone), `scrim`, `header`, `footer` and the colour of each role there, and the gate has measured every pair. At the approval the Factory writes every surface other than the page, as hex, into `product.variables.yaml` → `brand.surfaces.<surface>` (`PRODUCT_CONFIG.brand.surfaces`), and generates from it, inside the generated block of `styles.css`, one utility per surface that sets the role tokens for what lies on it — `--color-text`, `--color-text-secondary`, `--color-link`, `--color-primary` (the filled action), `--color-text-inverse` (its label), `--color-border`, `--color-danger` —, its focus ring `--color-focus` (the designer's `focus`), the hover `--color-primary-hover` of its own filled action, and the PrimeNG variables PrimeNG resolves at the root (every button's focus ring, the filled button's fill, edge and label, the outlined button's label, edge and fills — the designer's `outlined-action`). `--color-text-inverse` is the label on a filled action only: text on a photo lies on `bg-scrim on-scrim` and is `text-text`. **No task writes an `on-<surface>` utility, a surface's colour or a `--p-*` colour by hand**: a template puts the surface's background and its `on-<surface>` together, never a colour of its own.

How the Factory names them (one rule, `apps/orchestrator/src/variables/surface-utilities.ts`):

- The utility is `on-` + the surface's name without the tone of the photo it was measured over: `canvas` → `on-canvas`, `scrim` → `on-scrim`, `footer` → `on-footer`. The designer gives a glass card over a photo twice, over its darkest and its lightest tone (`glass-on-photo-dark`, `glass-on-photo-light`): both are the one `on-glass`, with per role the colour that reads best on both.
- A surface's background is the token `--color-<surface>` (`bg-canvas`, `bg-footer`), except the page (`--color-background`), the scrim (the palette's `--color-scrim`) and glass (translucent: `glass-card` fills it with the canvas at 70 %).
- A surface of the stack the brand does not name (`page`, `header`, `footer`, `canvas`, `glass`, `scrim`; until the brand gate the Factory's defaults name canvas, header, footer and scrim) lies on the page: the page's colours (`brand.colors`), its background token `var(--color-background)`. A surface the brand names replaces the default of its utility whole.
- A role a surface does not name keeps the page's colour only where it reads there as well as on the page; else it is derived from the surface's own colours — a secondary text and a border are its text faded toward its background as far as their contrast floor allows, a link, an error and the filled action the page's hue made readable on it. A dark surface never shows the page's grey or blue.
- The focus ring and the outlined button take the surface's `focus` and `outlined-action`, else its `primary`, else its `text` (white on the scrim).

```html
<article class="glass-card on-glass flex flex-col gap-4 p-5">…</article>
<section class="on-scrim flex flex-col gap-8">…</section>
<div class="bg-canvas on-canvas rounded-card">…</div>
```

- A translucent background (`bg-canvas/70`) or content over a photo without its `on-<surface>` reads colours made for the page and may be unreadable there — the design review sends it back.
- A colour a surface does not name is not used on it: an outlined accent button on a glass card the brand gives only a filled action is a defect, even when the class is a token.
- A colour that does not read on its surface, or a surface the brand lacks, is a brand change (the designer's), never a value or a utility written in `styles.css`.

## The skeleton's layout utilities (DEF-DS-05)

The skeleton's `styles.css` has the utilities that are not colours; the colours of each are the generated `on-<surface>` used with it:

| Utility                        | Where                                                                                  |
| ------------------------------ | -------------------------------------------------------------------------------------- |
| `glass-card` + `on-glass`      | a 70 % card over a photo: its canvas, blur, corners and shadow; `on-glass` its colours |
| `surface-header` + `on-header` | the shell's header on the brand's header surface (`--color-header`)                    |
| `surface-footer` + `on-footer` | the shell's footer on the brand's footer surface (`--color-footer`)                    |
| `panel-host`                   | a card holding a field whose panel opens: over the sections after it while open        |
| `page-outlet`                  | the shell's `main`: the routed page fills it down to the footer                        |
| `scrim-chip`                   | a small action over a photo ("Photos · N")                                             |

The generated block adds every `on-<surface>` (`on-page`, `on-header`, `on-footer`, `on-canvas`, `on-glass`, `on-scrim` and any other surface the brand names; a dialog and a drawer lie on `bg-canvas on-canvas`, like a card), each setting every role the theme reads — a role the brand does not name on a surface is the page's where it reads there, else derived readable from the surface's own text — and the surface's filled and outlined PrimeNG buttons, focus ring and `--color-primary-hover`, the fonts, `rounded-control`/`-card`/`-badge`, `h-control`, `blur-backdrop` and the menu's breakpoints `drawer:` and `nav:` from the product's variables.

## Grid mapping (FE-TW-02, FE-TW-05)

| Reference                                                  | Tailwind                                                          |
| ---------------------------------------------------------- | ----------------------------------------------------------------- |
| `$space-4 … $space-120` (4 px steps)                       | default scale `1 … 30` (`p-4` = 16 px)                            |
| `$space-14`, `$space-18`                                   | `3.5`, `4.5`                                                      |
| `.container { padding: 24px 40px }`, `0 16px` below 768 px | `mx-auto w-full px-4 py-6 md:px-10`, set once in the layout shell |
| `@media (max-width: 475px)` title shrink                   | `text-title sm:text-display` (mobile-first)                       |
| `.p-12` / `.p-14` / `.p-18` / `.p-24`                      | `text-body-sm` / `text-body` / `text-lead` / `text-title`         |

Weights stay utilities: `font-light` for body text, `font-medium` for lead and titles, as in the reference.

## No dark theme (FE-TW-04)

The product has one, light theme unless its specification asks for a dark one: no `.dark` block, no `dark:` variant and no theme switch until then (FE-CQ-18). A specification with a dark theme gets the variant, the overrides and the switch in one task.

## Shared looks are utilities, not repeated class sets (FE-CQ-05)

What several controls share — the focus ring of links, a page title's size and weight, errors on the scrim — is one token or one `@utility` here, used by name, never the same set of utility classes copied into each template (the same link classes in the header and on the sign-in page, one title's size and weight on every page). `on-scrim` is such a utility (generated): a form laid directly on the photo overlay (`tpl-auth-layout`) puts it on its column, so `text-danger` there reads the scrim's own danger from `brand.surfaces`.

## Adding a token

Add it to `@theme`, use it as a utility (`bg-warning-soft`), and record it in FE-TW-03 in the same change. Do not reuse the plugin's `primary-*` and `surface-*` names. A new colour token reads the brand's tokens (`color-mix(in oklab, var(--color-danger) 10%, var(--color-canvas))`); a colour of its own is a brand change, recorded in `product.variables.yaml` by the Factory, never a value here.
