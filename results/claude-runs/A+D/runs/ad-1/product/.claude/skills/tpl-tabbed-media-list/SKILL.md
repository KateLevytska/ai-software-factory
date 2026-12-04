---
name: tpl-tabbed-media-list
description: Scaffolds a list split by tabs on a photo page on the angular22-primeng-tailwind stack (pattern account-profile) - segment tabs (a pill switch on phones, an underlined row from md, arrow keys) and a media card with the item's photo, heading, facts and an aside for state, price and action. Use for a customer's bookings and similar tabbed lists of items with photos.
---

# Tabbed media list

Rules: FE-UI-01, FE-UI-02, FE-UI-03, FE-TW-07, FE-PERF-05.

`$SCAFFOLD` is `stack.yaml → commands.scaffold`; the prefix comes from `project.yaml → frontend.prefix` (examples use `acme`).

## Run

Run from the frontend root (`stack.yaml → paths.root`) so the project's Prettier formats the result:

```bash
$SCAFFOLD tpl-tabbed-media-list --prefix acme
```

The command prints JSON: `created` (paths relative to `src/app`) goes into `changedFiles` with `scaffoldedBy: "tpl-tabbed-media-list"`; `next` lists the follow-up edits. It never overwrites a file: when its files exist, use them.

## Options

None.

## Creates

```
shared/
  ui/segment-tabs/      SegmentTabs: tablist, [(selected)], arrow keys, roving tabindex; TabTone classes
  ui/media-card/        MediaCard: photo (top on phones, left from md), h3, facts, aside (cardAside);
                        openable: the heading is a button covering the card, (opened)
                        (shared with tpl-filter-bar: written once, kept)
  ui/cover-photo/       CoverPhoto (shared with tpl-account-profile: written once, kept)
  models/               TabOption, TabTone
```

## Requires

The colour tokens `primary`, `canvas`, `scrim` with the generated `on-canvas` (the pill switch on phones) and `on-scrim` (the row on the photo from md), `text-inverse` (the selected pill's label on `primary`).

## A booking (domain booking, skill `booking-status-display`)

```html
<acme-segment-tabs [tabs]="tabs" [(selected)]="tab" [label]="text.bookings" />
@for (booking of bookings(); track booking.id) {
  <acme-media-card [heading]="booking.hotelName" [photo]="booking.photoUrl">
    <p class="flex items-center gap-2"><acme-icon name="map-marker" />{{ booking.place }}</p>
    <p class="flex items-center gap-2"><acme-icon name="calendar" />{{ booking.dates }}</p>
    <p class="flex items-center gap-2"><acme-icon name="user" />{{ booking.guestsAndNights }}</p>
    <div cardAside class="flex flex-col gap-3">
      <div class="flex items-center justify-between gap-2 md:flex-col md:items-start">
        <acme-booking-state [state]="booking.state" [reason]="booking.reason" />
        <p class="font-heading text-subtitle font-medium">{{ booking.price }}</p>
      </div>
      <button pButton type="button" [outlined]="true" class="w-full" aria-haspopup="dialog" (click)="openDetails(booking)">{{ text.details }}</button>
      @if (booking.canReview) {
        <button pButton type="button" class="w-full" (click)="openReview(booking)">{{ text.leaveReview }}</button>
      } @else if (booking.hasReview) {
        <p class="flex items-center gap-2 text-success"><acme-icon name="check" />{{ text.reviewLeft }}</p>
      }
    </div>
  </acme-media-card>
}
```

- The selected tab is a parameter of the list's resource: the server filters (upcoming, past, cancelled).
- The state shows its label and tone; a rejected booking's reason is its tooltip, on hover and on focus.
- Details opens the booking's dialog (DEF-UI-05): the hotel and the room with a photo, the dates and nights, the guests, the state, the price, a rejection's reason and when it was made, and a link to the hotel's page — never the hotel's page instead (`GET /bookings/{id}`, the owner's own, BKG-AUTH-001). The same dialog is where a notification about the booking opens.

## After scaffolding

1. Tabs and texts from the page's constants (FE-TEXT-01).
2. Loading, empty and failed states of the list as for any list (`fe-ui-patterns`).

Generated code passes build, lint, tests and Prettier as is (checked by `verify-sandbox.mjs`). Keep it that way: extend, do not delete, the generated tests.
