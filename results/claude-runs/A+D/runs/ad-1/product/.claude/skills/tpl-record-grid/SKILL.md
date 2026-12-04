---
name: tpl-record-grid
description: Scaffolds the record cards of a work list on the angular22-primeng-tailwind stack (pattern staff-desk, reference-frontend reservation-card) - a card with its heading, its state in the corner, fact lines with icons and its actions at the foot, for a grid of one, two and three columns. Use for a receptionist's bookings and similar lists that staff act on.
---

# Record grid

Rules: FE-UI-01, FE-UI-02, FE-TEXT-01, FE-SPLIT-02. Factory default: DEF-UI-08 (skill `factory-defaults`).

`$SCAFFOLD` is `stack.yaml → commands.scaffold`; the prefix comes from `project.yaml → frontend.prefix` (examples use `acme`).

## Run

Run from the frontend root (`stack.yaml → paths.root`) so the project's Prettier formats the result:

```bash
$SCAFFOLD tpl-record-grid --prefix acme
```

The command prints JSON: `created` (paths relative to `src/app`) goes into `changedFiles` with `scaffoldedBy: "tpl-record-grid"`; `next` lists the follow-up edits. It never overwrites a file: when its files exist, use them.

## Options

None.

## Creates

```
shared/
  ui/record-card/   RecordCard: heading; cardState, the facts, cardActions; 70 % opaque
  ui/fact-line/     FactLine: factIcon (decorative) and the words
```

## Requires

The colour tokens `canvas`, `border`, `primary`.

## A booking at the front desk (domain booking, skill `booking-front-desk`)

```html
<div class="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
  @for (booking of bookings(); track booking.id) {
    <acme-record-card [heading]="booking.period">
      <acme-booking-state cardState [state]="booking.state" [reason]="booking.reason" />
      <acme-fact-line><acme-icon factIcon name="home" />{{ booking.room }}</acme-fact-line>
      <acme-fact-line><acme-icon factIcon name="users" />{{ booking.guests }}</acme-fact-line>
      <acme-fact-line><acme-icon factIcon name="user" />{{ booking.guest }}</acme-fact-line>
      @if (booking.phone; as phone) {
        <acme-fact-line><acme-icon factIcon name="phone" />{{ phone }}</acme-fact-line>
      }
      <div cardActions class="contents">
        @for (action of booking.actions; track action.kind) {
          <button pButton type="button" [outlined]="action.secondary" [severity]="action.severity" (click)="run(action, booking)">{{ action.label }}</button>
        }
        @if (booking.menu.length) {
          <button pButton type="button" [text]="true" [attr.aria-label]="text.moreActions" (click)="menu.toggle($event); open(booking)">⋯</button>
        }
      </div>
    </acme-record-card>
  }
</div>
<p-menu #menu [model]="menuItems()" [popup]="true" />
```

- `booking.guest` is "Клієнт Катерина Коваль" or "Відвідувач Іван Петренко", and a visitor's phone is a fact of its own, on its own line with its own icon (`booking.phone`): the view model says which, the template never compares a kind.
- The state is the card's first line, above the period; on phones the actions are full width, one under another (the card lays them out); the cards of a row are one height (DEF-DS-05).
- `booking.actions` and `booking.menu` are computed from the state (`booking-status-display`): awaiting confirmation → Confirm, with Reject with a reason and Ask to call in the menu; waiting for a call → Confirm, with Reject with a reason in the menu; confirmed or waiting for a call while it may change → Cancel (danger) and Change; a confirmed booking is never rejected; otherwise none. Every action's text is one word (DEF-UI-14), its look one of the shared variants (DEF-DS-01) — never classes of its own.

Generated code passes build, lint, tests and Prettier as is (checked by `verify-sandbox.mjs`). Keep it that way: extend, do not delete, the generated tests.
