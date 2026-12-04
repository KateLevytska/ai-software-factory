---
name: tpl-showcase-grid
description: Scaffolds a section of photo cards in a mosaic (pattern home-showcase) - heading with an accent word, a link to the full list, loading, empty and failed states - and the photo card (photo with an overlay, a badge, the item's facts, an arrow to its page) on the angular22-primeng-tailwind stack. Use when a page shows a few highlighted items as cards, such as the popular hotels of the home page.
---

# Showcase grid

Rules: FE-UI-01, FE-UI-02, FE-UI-03, FE-TW-07, FE-PERF-05.

`$SCAFFOLD` is `stack.yaml → commands.scaffold`; the prefix comes from `project.yaml → frontend.prefix` (examples use `acme`).

## Run

Run from the frontend root (`stack.yaml → paths.root`) so the project's Prettier formats the result:

```bash
$SCAFFOLD tpl-showcase-grid --prefix acme
```

The command prints JSON: `created` (paths relative to `src/app`) goes into `changedFiles` with `scaffoldedBy: "tpl-showcase-grid"`; `next` lists the follow-up edits. It never overwrites a file: when `shared/ui/photo-card/` exists, use it.

## Options

None: the section and the card are shared; a feature only fills them.

## Creates

```
shared/
  ui/showcase-section/          ShowcaseSection: h2 with accent, link to the full list, mosaic of the
                                projected cards; placeholders (loading), message (empty), alert with
                                retry (failed); SHOWCASE_SECTION_CONFIG
  ui/photo-card/                PhotoCard: the whole card links to the item; photo under a gradient,
                                badge slot (cardBadge), h3, facts (content), arrow; span in the mosaic
  models/                       LoadStatus, MosaicSpan enums; ShowcaseTexts
  utils/choose-mosaic-span.util.ts   the card's columns by its position
```

## Requires

The colour token `scrim` and its generated `on-scrim` (the scrim's colours for what lies on a photo) (skill `fe-tailwind-theme`) and the icon `arrow-right` in the brand's icon set.

## The mosaic (reference reference-landing)

From `md` the grid has 10 columns: two equal cards (5 + 5), then a narrow and a wide one (4 + 6), repeated. Below `md` the cards stack at full width. A card is at least `min-h-72` high, rises by `-translate-y-1` on hover and its photo zooms slightly; with reduced motion neither moves.

## After scaffolding

1. The page computes one `LoadStatus` from its resource (loading, failed, empty, ready) and passes it with its texts; `retry` reloads the resource.
2. One `<acme-photo-card>` per item, `[span]="item.span"`: the page's `computed` view model sets `span: chooseMosaicSpan(index)` once per item (a template calls no method, FE-PERF-01); `heading`, `photo`, `link` from the item. The badge goes into an element marked `cardBadge`; the facts (chips, a status) into the card's content (skill `fe-ui-patterns` → home-showcase shows the markup).
3. Texts (heading, accent, the link to all, the states) come from the page's text constants (FE-TEXT-01).

Generated code passes build, lint, tests and Prettier as is (checked by `verify-sandbox.mjs`). Keep it that way: extend, do not delete, the generated tests.
