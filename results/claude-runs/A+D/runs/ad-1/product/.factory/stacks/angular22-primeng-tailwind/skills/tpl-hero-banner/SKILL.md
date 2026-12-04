---
name: tpl-hero-banner
description: Scaffolds the banner of the home page (pattern home-showcase) - the brand photo with an overlay, a heading whose letters rise one after another, a lead and the page's actions that follow it - on the angular22-primeng-tailwind stack. Use when a task builds the home page.
---

# Hero banner

Rules: FE-UI-01, FE-UI-02, FE-UI-03, FE-TW-07, FE-PERF-05.

`$SCAFFOLD` is `stack.yaml → commands.scaffold`; the prefix comes from `project.yaml → frontend.prefix` (examples use `acme`).

## Run

Run from the frontend root (`stack.yaml → paths.root`) so the project's Prettier formats the result:

```bash
$SCAFFOLD tpl-hero-banner --prefix acme
```

The command prints JSON: `created` (paths relative to `src/app`) goes into `changedFiles` with `scaffoldedBy: "tpl-hero-banner"`; `next` lists the follow-up edits. It never overwrites a file: when `shared/ui/hero-banner/` exists, use it.

## Options

None: one banner per product.

## Creates

```
shared/
  ui/hero-banner/hero-banner.ts          HeroBanner, inputs heading and lead; projects the page's actions
  ui/hero-banner/hero-banner.html        photo, overlay (dim + gradient), h1 of rising letters, lead, actions
  ui/hero-banner/hero-banner.config.ts   HERO_BANNER_CONFIG: photoSrc, photoFocus and the entrance timing
  ui/hero-banner/hero-banner.spec.ts
  ui/entrance-delay/entrance-delay.ts    EntranceDelay: [acmeEntranceDelay]="ms" delays an entrance animation
  models/hero-word.model.ts              HeroWord, HeroLetter
  utils/split-heading.util.ts            splitHeading: words of letters with their delays
  ui/cover-photo/                        CoverPhoto, PhotoFocus, toPhotoFocus: the photo and its fallback (kept when another template wrote it)
```

## Requires

The colour token `scrim` and its generated `on-scrim` (the scrim's colours for what lies on a photo) and the motion tokens `animate-rise-in` and `animate-fade-up` in `styles.css` (skill `fe-tailwind-theme`).

## How it enters (reference reference-landing)

| Part    | When                                   | How                              |
| ------- | -------------------------------------- | -------------------------------- |
| Letters | from 200 ms, each 45 ms after the last | rise 0.75rem and fade in, 350 ms |
| Lead    | at 1.8 s                               | rise 1rem and fade in, 500 ms    |
| Actions | at 2.3 s                               | rise 1rem and fade in, 500 ms    |

- The timing lives in `HERO_BANNER_CONFIG`, the motion in the theme tokens; the directive `EntranceDelay` sets each delay (templates have no inline styles, FE-TW-01).
- Screen readers get the heading once (`sr-only`); the letters are `aria-hidden`.
- `motion-reduce:animate-none`: with reduced motion everything is there at once.
- No parallax layers: the reference's moon and mountains belong to its theme, not to the pattern.

## After scaffolding

1. `photoSrc` and `photoFocus` read `PRODUCT_CONFIG.brand.photos` → `hero-background` (`product.variables.yaml`, the brand's one home): never type them. Match the overlay to its `contentSide`: `left` keeps `bg-linear-to-r`; `right` takes `bg-linear-to-l` and `md:ml-auto` on the content.
2. The heading, the lead and the action labels come from the page's text constants (FE-TEXT-01).
3. Project the actions: the task's primary action as a filled link button, the other as an outlined one in the scrim's colours of the banner's `on-scrim` (skill `fe-ui-patterns` → home-showcase).

Generated code passes build, lint, tests and Prettier as is (checked by `verify-sandbox.mjs`). Keep it that way: extend, do not delete, the generated tests.
