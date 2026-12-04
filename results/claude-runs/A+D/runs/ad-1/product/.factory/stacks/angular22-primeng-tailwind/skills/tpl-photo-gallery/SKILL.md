---
name: tpl-photo-gallery
description: Scaffolds the photo gallery of an item's page on the angular22-primeng-tailwind stack (pattern resource-details) - one large and two small photos, "Photos · N" opening every photo full screen in PrimeNG Galleria with thumbnails, arrows and Esc. Use for a hotel's or a room's photos.
---

# Photo gallery

Rules: FE-UI-01, FE-UI-03, FE-TEXT-01, FE-PERF-05. Factory defaults: DEF-UI-06, DEF-UI-11.

`$SCAFFOLD` is `stack.yaml → commands.scaffold`; the prefix comes from `project.yaml → frontend.prefix` (examples use `acme`).

## Run

Run from the frontend root (`stack.yaml → paths.root`) so the project's Prettier formats the result:

```bash
$SCAFFOLD tpl-photo-gallery --prefix acme
```

The command prints JSON: `created` (paths relative to `src/app`) goes into `changedFiles` with `scaffoldedBy: "tpl-photo-gallery"`; `next` lists the follow-up edits. It never overwrites a file: when its files exist, use them.

## Options

None.

## Creates

```
shared/
  ui/photo-gallery/     PhotoGallery: photos and texts inputs; the mosaic and the full-screen view
  ui/cover-photo/       CoverPhoto (shared with tpl-account-profile and others: written once, kept)
  models/               GalleryPhoto, GalleryTile, PhotoGalleryTexts, GalleryLook and GalleryTileLook
```

## Requires

The colour token `scrim` and its generated `on-scrim` (the scrim's colours for what lies on a photo), with `scrim-chip`; the icon `images` of the brand's folder.

## Use

```html
<acme-photo-gallery [photos]="hotel.photos" [texts]="text.gallery" [placeholder]="brand.placeholderSrc" />
```

```ts
gallery: {
  allPhotos: (count: number) => `Усі фото · ${count}`,
  photoAlt: (position: number, count: number) => `Forest Lodge, фото ${position} з ${count}`,
  viewerLabel: 'Фото готелю',
  thumbnails: 'Мініатюри',
},
```

- The photos come in the API's order; the first is the large one and the page's largest picture (loaded first).
- The mosaic follows the number of photos (DEF-UI-06): one or none — one place the full width; two — the large one and the upper small one, no empty place; three or more — one large, two small. The brand's default picture shows only where there is no photo at all, never beside a photo (DEF-UI-11).
- Every photo of the mosaic is a button that opens the full-screen view at itself (named by its place, "фото 2 з 8"), as "Photos · N" opens it at the first. The view keeps the photo inside the screen and shows its thumbnails on the right, switched on by "Мініатюри".
- A photo that does not load shows the default picture in the mosaic and is left out of the full-screen view.
- A room's details dialog uses the same gallery for the room's photos.

Generated code passes build, lint, tests and Prettier as is (checked by `verify-sandbox.mjs`). Keep it that way: extend, do not delete, the generated tests.
