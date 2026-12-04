---
name: tpl-page-preloader
description: Scaffolds the page-level loading state on the angular22-primeng-tailwind stack (reference-frontend shared/components/preloader) - the brand's own logo pulsing, shown only when loading lasts past a short delay, kept for a minimum, faded out as the content fades in, still under reduced motion, announced with a status role. Use when a page reads data before it can show.
---

# Page preloader

Rules: FE-ERR-02, FE-TEXT-01. Factory default: DEF-UI-12 (skill `factory-defaults`).

`$SCAFFOLD` is `stack.yaml → commands.scaffold`; the prefix comes from `project.yaml → frontend.prefix` (examples use `acme`).

## Run

Run from the frontend root (`stack.yaml → paths.root`) so the project's Prettier formats the result:

```bash
$SCAFFOLD tpl-page-preloader --prefix acme
```

The command prints JSON: `created` (paths relative to `src/app`) goes into `changedFiles` with `scaffoldedBy: "tpl-page-preloader"`; `next` lists the follow-up edits. It never overwrites a file: when its files exist, use them.

## Options

None.

## Creates

```
shared/
  ui/preloader/                         Preloader: loading input; wraps the page's content
  ui/motion-duration/                   MotionDuration: an animation's and transition's duration from config
  services/preloader-phase-service/     Idle → Waiting → Showing → Leaving, one per preloader
  config/preloader.config.ts            showDelayMs 200, minVisibleMs 400, fadeMs 300, pulseMs; the logo and its size from PRODUCT_CONFIG.brand
  models/                               PreloaderPhase and the label
```

## Requires

The brand's logo, `PRODUCT_CONFIG.brand.logo` and `logoSize` (product.variables.yaml, recorded by the Factory at the brand gate): the preloader pulses the file itself, so a new logo needs no change of code — never copy its paths or its viewBox into code. The animation tokens `animate-preloader-pulse` and `animate-preloader-in` (skill `fe-tailwind-theme`).

## On a page

```html
<acme-preloader [loading]="hotelView() === view.Loading">
  <!-- what the page shows once loaded -->
</acme-preloader>
```

- Every page that reads data before it can show uses it — the profile, a resource's page, the staff desk (DEF-UI-12). A bare "Loading…" line is not a loading state.
- A list or a grid of cards shows skeleton cards in its own place instead; a button that sends shows its own busy state (`[loading]` of `p-button`).
- A quick answer (under `showDelayMs`) shows nothing; a shown preloader stays `minVisibleMs`, so it never flickers. While it shows, the content is `inert` and invisible.

Generated code passes build, lint, tests and Prettier as is (checked by `verify-sandbox.mjs`). Keep it that way: extend, do not delete, the generated tests.
